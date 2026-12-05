import React, { useState, useEffect } from 'react';
import { View, Text, ScrollView, ActivityIndicator, TouchableOpacity, Alert, Modal } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { BanknotesIcon, CalendarDaysIcon, CreditCardIcon, WalletIcon } from 'react-native-heroicons/outline';
import { collection, query, where, onSnapshot, orderBy, doc, getDoc, addDoc, serverTimestamp, updateDoc, increment } from 'firebase/firestore';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { db, auth } from '../../../src/lib/firebase';

export default function ProviderEarnings() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [walletBalance, setWalletBalance] = useState(0);
  const [debtAmount, setDebtAmount] = useState(0);
  
  // Withdrawal State
  const [showWithdrawModal, setShowWithdrawModal] = useState(false);
  const [withdrawPhone, setWithdrawPhone] = useState('');

  // Handle Debt Payment Return
  useEffect(() => {
    if (params.paymentStatus === 'success') {
        handlePayDebtSuccess();
    }
  }, [params.paymentStatus]);

  useEffect(() => {
    if (!auth.currentUser) return;

    // Listen to Orders
    const q = query(
      collection(db, 'orders'),
      where('providerId', '==', auth.currentUser.uid),
      where('status', '==', 'Completed'),
      orderBy('createdAt', 'desc')
    );

    const unsubscribeOrders = onSnapshot(q, (snapshot) => {
      setOrders(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    });

    // Listen to Provider Profile (Wallet/Debt)
    const unsubscribeProfile = onSnapshot(doc(db, 'providers', auth.currentUser.uid), (doc) => {
        if (doc.exists()) {
            const data = doc.data();
            setWalletBalance(data.walletBalance || 0);
            setDebtAmount(data.debtAmount || 0);
        }
        setLoading(false);
    });

    return () => {
        unsubscribeOrders();
        unsubscribeProfile();
    };
  }, []);

  const handlePayDebtSuccess = async () => {
        try {
            if (!auth.currentUser) return;
            // Reset debt
            await updateDoc(doc(db, 'providers', auth.currentUser.uid), {
                debtAmount: 0 
            });
            Alert.alert('نجاح', 'تم سداد المديونية بنجاح');
        } catch (error) {
            console.error(error);
        }
  };

  const initiateDebtPayment = () => {
       // Redirect to Dedicated Payment Page
       const paymentUrl = `https://accept.paymob.com/api/acceptance/iframes/123456?payment_token=dummy_token`; 
       router.push({
           pathname: '/payment',
           params: { 
               url: paymentUrl,
               returnUrl: '/(provider)/earnings' 
           }
       });
  };

  const handleWithdrawRequest = async () => {
        // Implement logic to create withdrawal request
        if (!auth.currentUser) return;
        if (walletBalance < 50) {
            Alert.alert('تنبيه', 'الحد الأدنى للسحب 50 ج.م');
            return;
        }

        try {
             await addDoc(collection(db, 'withdrawals'), {
                 providerId: auth.currentUser.uid,
                 amount: walletBalance,
                 method: 'vodafone_cash', // dummy
                 status: 'pending',
                 createdAt: serverTimestamp()
             });
             
             // Optionally freeze balance or just wait for admin
             Alert.alert('تم الطلب', 'تم إرسال طلب السحب للمراجعة');
             setShowWithdrawModal(false);
        } catch (error) {
            console.error(error);
            Alert.alert('خطأ', 'فشل إرسال الطلب');
        }
  };

  // Calculations
  const totalBalance = orders.reduce((sum, order) => sum + (Number(order.price) || 0), 0);
  
  // Today's Earnings
  const today = new Date();
  const todayStart = new Date(today.setHours(0, 0, 0, 0));
  const todayEarnings = orders
    .filter(o => o.createdAt?.toDate && o.createdAt.toDate() >= todayStart)
    .reduce((sum, o) => sum + (Number(o.price) || 0), 0);

  // Weekly Earnings (Last 7 days)
  const weekStart = new Date(new Date().setDate(new Date().getDate() - 7));
  const weeklyEarnings = orders
    .filter(o => o.createdAt?.toDate && o.createdAt.toDate() >= weekStart)
    .reduce((sum, o) => sum + (Number(o.price) || 0), 0);
  
  // Chart Data (Simple aggregation by day for last 7 days)
  const chartData = [6, 5, 4, 3, 2, 1, 0].map(daysAgo => {
    const d = new Date();
    d.setDate(d.getDate() - daysAgo);
    d.setHours(0,0,0,0);
    const dayName = d.toLocaleDateString('ar-EG', { weekday: 'short' });
    
    // Sum for this specific day
    const daySum = orders.filter(o => {
      if (!o.createdAt?.toDate) return false;
      const oDate = o.createdAt.toDate();
      oDate.setHours(0,0,0,0);
      return oDate.getTime() === d.getTime();
    }).reduce((sum, o) => sum + (Number(o.price) || 0), 0);

    return { day: dayName, amount: daySum };
  });

  const maxChartValue = Math.max(...chartData.map(d => d.amount), 100); // Avoid div by zero

  if (loading) {
    return (
      <View className="flex-1 justify-center items-center bg-gray-50">
        <ActivityIndicator size="large" color="#0d9488" />
      </View>
    );
  }

  return (
    <View className="flex-1 bg-gray-50 pt-12">
      <StatusBar style="dark" />
      <ScrollView className="px-6" showsVerticalScrollIndicator={false}>
        <Text className="text-right text-2xl font-bold text-gray-800 mb-6">المحفظة والأرباح</Text>

        {/* Wallet & Debt Cards */}
        <View className="flex-row gap-4 mb-6">
             {/* Debt Card */}
             <View className="flex-1 bg-red-50 p-4 rounded-2xl border border-red-100 items-end">
                <Text className="text-red-800 font-bold mb-1">المديونية</Text>
                <Text className="text-2xl font-bold text-red-600">{debtAmount.toFixed(0)}</Text>
                <Text className="text-xs text-red-400 mb-3">مستحقة للدفع</Text>
                {debtAmount > 0 && (
                    <TouchableOpacity 
                        className="bg-red-600 py-2 px-4 rounded-lg w-full items-center"
                        onPress={initiateDebtPayment}
                    >
                        <Text className="text-white text-xs font-bold">تسديد الآن</Text>
                    </TouchableOpacity>
                )}
             </View>

             {/* Wallet Card */}
             <View className="flex-1 bg-teal-600 p-4 rounded-2xl items-end shadow-lg shadow-teal-200">
                <Text className="text-teal-100 font-bold mb-1">الرصيد القابل للسحب</Text>
                <Text className="text-3xl font-bold text-white">{walletBalance.toFixed(0)}</Text>
                <Text className="text-xs text-teal-200 mb-3">جنية مصري</Text>
                <TouchableOpacity 
                    className="bg-white/20 py-2 px-4 rounded-lg w-full items-center"
                    onPress={handleWithdrawRequest}
                >
                    <Text className="text-white text-xs font-bold">طلب سحب</Text>
                </TouchableOpacity>
             </View>
        </View>

        {/* Stats Grid */}
        <View className="flex-row gap-4 mb-8">
           <View className="flex-1 bg-white p-4 rounded-2xl shadow-sm border border-gray-100 items-end">
              <BanknotesIcon color="#0d9488" size={24} />
              <Text className="text-gray-400 text-xs mt-2">شغل اليوم</Text>
              <Text className="text-gray-800 font-bold text-xl">{todayEarnings}</Text>
           </View>
           <View className="flex-1 bg-white p-4 rounded-2xl shadow-sm border border-gray-100 items-end">
              <CalendarDaysIcon color="#0d9488" size={24} />
              <Text className="text-gray-400 text-xs mt-2">شغل الأسبوع</Text>
              <Text className="text-gray-800 font-bold text-xl">{weeklyEarnings}</Text>
           </View>
        </View>

        {/* Weekly Chart */}
        <View className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 mb-6">
          <View className="flex-row justify-between items-center mb-6">
            <Text className="text-gray-400 text-xs">آخر 7 أيام</Text>
            <Text className="text-gray-800 font-bold text-lg">تحليل الأداء</Text>
          </View>
          
          <View className="flex-row-between items-end h-40 pb-2 border-b border-gray-100 flex-row justify-between">
             {chartData.map((d, i) => (
               <Bar 
                 key={i} 
                 day={d.day} 
                 styleHeight={(d.amount / maxChartValue) * 100}
                 active={d.amount > 0} 
               />
             ))}
          </View>
        </View>

        {/* Transactions History */}
        <Text className="text-right text-gray-800 font-bold text-lg mb-4">آخر العمليات</Text>
        <View className="space-y-4 pb-10">
           {orders.length === 0 ? (
             <Text className="text-center text-gray-400 py-4">لا توجد عمليات مكتملة حتى الآن</Text>
           ) : (
             orders.slice(0, 5).map(order => (
               <Transaction 
                 key={order.id}
                 date={order.completedAt?.toDate ? new Date(order.completedAt.toDate()).toLocaleDateString('ar-EG') : 'اليوم'}
                 amount={order.price} 
                 title={order.serviceName || 'خدمة'} 
               />
             ))
           )}
        </View>

      </ScrollView>
    </View>
  );
}

function Bar({ day, styleHeight, active }: any) {
  return (
    <View className="items-center gap-2">
      <View 
        className={`w-8 rounded-t-lg ${active ? 'bg-teal-500' : 'bg-teal-100'}`} 
        style={{ height: `${Math.max(styleHeight, 5)}%` }}
      />
      <Text className={`text-xs ${active ? 'font-bold text-teal-600' : 'text-gray-400'}`}>{day}</Text>
    </View>
  );
}

function Transaction({ date, amount, title }: any) {
  return (
    <View className="bg-white p-4 rounded-xl flex-row-reverse justify-between items-center border border-gray-50">
       <View className="items-end">
         <Text className="font-bold text-gray-800">{title}</Text>
         <Text className="text-xs text-gray-400">{date}</Text>
       </View>
       <Text className="font-bold text-teal-600">+{amount} ج.م</Text>
    </View>
  );
}
