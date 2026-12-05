try {
  require('xlsx');
  console.log('XLSX module found!');
  process.exit(0);
} catch (e) {
  console.error('XLSX module NOT found');
  process.exit(1);
}
