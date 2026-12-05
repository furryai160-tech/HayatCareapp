import React, { useState } from 'react';
import { View, Text, StyleSheet, TextInput, TouchableOpacity, ScrollView, Alert, ActivityIndicator } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { auth, db } from '../../src/lib/firebase';
import { collection, addDoc } from 'firebase/firestore';

type WithdrawalMethod = 'bank_transfer' | 'mobile_wallet' | 'card';

export default function WithdrawScreen() {
  const router = useRouter();
  // User fetched in action
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState<WithdrawalMethod>('mobile_wallet');
  const [loading, setLoading] = useState(false);
  
  // Account details based on method
  const [bankName, setBankName] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [walletNumber, setWalletNumber] = useState('');
  const [iban, setIban] = useState('');

  const MIN_WITHDRAWAL = 100;

  const handleWithdraw = async () => {
    const withdrawalAmount = parseFloat(amount);

    if (!withdrawalAmount || withdrawalAmount < MIN_WITHDRAWAL) {
      Alert.alert('خطأ', `الحد الأدنى للسحب هو ${MIN_WITHDRAWAL} جنيه`);
      return;
    }

    // Validate account details based on method
    interface AccountDetails {
      bankName?: string;
      accountNumber?: string;
      iban?: string;
      walletNumber?: string;
    }
    
    let accountDetails: AccountDetails = {};
    
    if (method === 'bank_transfer') {
      if (!bankName || !accountNumber) {
        Alert.alert('خطأ', 'يرجى إدخال بيانات الحساب البنكي');
        return;
      }
      accountDetails = { bankName, accountNumber, iban };
    } else if (method === 'mobile_wallet') {
      if (!walletNumber) {
        Alert.alert('خطأ', 'يرجى إدخال رقم المحفظة الإلكترونية');
        return;
      }
      accountDetails = { walletNumber };
    }

    setLoading(true);

    try {
      const user = auth.currentUser;
      if (!user) throw new Error('User not authenticated');

      await addDoc(collection(db, 'withdrawals'), {
        provider_id: user.uid,
        amount: withdrawalAmount,
        method,
        account_details: accountDetails,
        status: 'pending',
        created_at: new Date().toISOString()
      });

      Alert.alert(
        'تم بنجاح',
        'تم إرسال طلب السحب بنجاح. سيتم مراجعته من قبل الإدارة.',
        [{ text: 'حسناً', onPress: () => router.back() }]
      );
    } catch (error: unknown) {
      console.error('Withdrawal error:', error);
      const errorMessage = error instanceof Error ? error.message : 'حدث خطأ أثناء إرسال الطلب';
      Alert.alert('خطأ', errorMessage);
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={24} color="#111827" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>سحب الأموال</Text>
        <View style={{ width: 24 }} />
      </View>

      {/* Amount Input */}
      <View style={styles.section}>
        <Text style={styles.label}>المبلغ المطلوب سحبه</Text>
        <View style={styles.amountInput}>
          <TextInput
            style={styles.input}
            value={amount}
            onChangeText={setAmount}
            keyboardType="numeric"
            placeholder="0.00"
            placeholderTextColor="#9ca3af"
          />
          <Text style={styles.currency}>EGP</Text>
        </View>
        <Text style={styles.hint}>الحد الأدنى: {MIN_WITHDRAWAL} جنيه</Text>
      </View>

      {/* Withdrawal Method */}
      <View style={styles.section}>
        <Text style={styles.label}>طريقة السحب</Text>
        
        <TouchableOpacity
          style={[styles.methodCard, method === 'mobile_wallet' && styles.methodCardActive]}
          onPress={() => setMethod('mobile_wallet')}
        >
          <View style={styles.methodIcon}>
            <Ionicons name="phone-portrait-outline" size={24} color={method === 'mobile_wallet' ? '#10b981' : '#6b7280'} />
          </View>
          <View style={styles.methodInfo}>
            <Text style={styles.methodTitle}>محفظة إلكترونية</Text>
            <Text style={styles.methodDescription}>فودافون كاش، اتصالات كاش، إلخ</Text>
          </View>
          {method === 'mobile_wallet' && (
            <Ionicons name="checkmark-circle" size={24} color="#10b981" />
          )}
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.methodCard, method === 'bank_transfer' && styles.methodCardActive]}
          onPress={() => setMethod('bank_transfer')}
        >
          <View style={styles.methodIcon}>
            <Ionicons name="business-outline" size={24} color={method === 'bank_transfer' ? '#10b981' : '#6b7280'} />
          </View>
          <View style={styles.methodInfo}>
            <Text style={styles.methodTitle}>تحويل بنكي</Text>
            <Text style={styles.methodDescription}>إلى حسابك البنكي</Text>
          </View>
          {method === 'bank_transfer' && (
            <Ionicons name="checkmark-circle" size={24} color="#10b981" />
          )}
        </TouchableOpacity>
      </View>

      {/* Account Details */}
      <View style={styles.section}>
        <Text style={styles.label}>بيانات الحساب</Text>
        
        {method === 'mobile_wallet' && (
          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>رقم المحفظة</Text>
            <TextInput
              style={styles.textInput}
              value={walletNumber}
              onChangeText={setWalletNumber}
              keyboardType="phone-pad"
              placeholder="01xxxxxxxxx"
              placeholderTextColor="#9ca3af"
            />
          </View>
        )}

        {method === 'bank_transfer' && (
          <>
            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>اسم البنك</Text>
              <TextInput
                style={styles.textInput}
                value={bankName}
                onChangeText={setBankName}
                placeholder="مثال: البنك الأهلي المصري"
                placeholderTextColor="#9ca3af"
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>رقم الحساب</Text>
              <TextInput
                style={styles.textInput}
                value={accountNumber}
                onChangeText={setAccountNumber}
                keyboardType="numeric"
                placeholder="رقم الحساب البنكي"
                placeholderTextColor="#9ca3af"
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>IBAN (اختياري)</Text>
              <TextInput
                style={styles.textInput}
                value={iban}
                onChangeText={setIban}
                placeholder="EG00 0000 0000 0000 0000 0000 0000"
                placeholderTextColor="#9ca3af"
              />
            </View>
          </>
        )}
      </View>

      {/* Submit Button */}
      <TouchableOpacity 
        style={[styles.submitButton, loading && styles.submitButtonDisabled]}
        onPress={handleWithdraw}
        disabled={loading}
      >
        {loading ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <>
            <Ionicons name="checkmark-circle-outline" size={20} color="#fff" />
            <Text style={styles.submitButtonText}>تأكيد طلب السحب</Text>
          </>
        )}
      </TouchableOpacity>

      <View style={styles.infoBox}>
        <Ionicons name="information-circle-outline" size={20} color="#3b82f6" />
        <Text style={styles.infoText}>
          سيتم مراجعة طلبك خلال 24-48 ساعة. سيتم إشعارك عند الموافقة أو الرفض.
        </Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f9fafb',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#111827',
  },
  section: {
    backgroundColor: '#fff',
    margin: 16,
    padding: 16,
    borderRadius: 12,
  },
  label: {
    fontSize: 16,
    fontWeight: '600',
    color: '#111827',
    marginBottom: 12,
  },
  amountInput: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#10b981',
    borderRadius: 12,
    paddingHorizontal: 16,
    backgroundColor: '#f0fdf4',
  },
  input: {
    flex: 1,
    fontSize: 32,
    fontWeight: 'bold',
    color: '#111827',
    paddingVertical: 16,
  },
  currency: {
    fontSize: 18,
    fontWeight: '600',
    color: '#6b7280',
  },
  hint: {
    fontSize: 12,
    color: '#6b7280',
    marginTop: 8,
  },
  methodCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderWidth: 2,
    borderColor: '#e5e7eb',
    borderRadius: 12,
    marginBottom: 12,
  },
  methodCardActive: {
    borderColor: '#10b981',
    backgroundColor: '#f0fdf4',
  },
  methodIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#f3f4f6',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  methodInfo: {
    flex: 1,
  },
  methodTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#111827',
    marginBottom: 4,
  },
  methodDescription: {
    fontSize: 12,
    color: '#6b7280',
  },
  inputGroup: {
    marginBottom: 16,
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: '500',
    color: '#374151',
    marginBottom: 8,
  },
  textInput: {
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    color: '#111827',
  },
  submitButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#10b981',
    margin: 16,
    padding: 16,
    borderRadius: 12,
    gap: 8,
  },
  submitButtonDisabled: {
    opacity: 0.6,
  },
  submitButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  infoBox: {
    flexDirection: 'row',
    backgroundColor: '#eff6ff',
    margin: 16,
    marginTop: 0,
    padding: 16,
    borderRadius: 12,
    gap: 12,
  },
  infoText: {
    flex: 1,
    fontSize: 12,
    color: '#1e40af',
    lineHeight: 18,
  },
});
