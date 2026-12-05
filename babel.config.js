module.exports = function (api) {
  api.cache(true);
  return {
    presets: ['babel-preset-expo'],
    plugins: [
      // تأكد إن مفيش كلمة "plugins" متكررة هنا
      'nativewind/babel',
    ],
  };
};