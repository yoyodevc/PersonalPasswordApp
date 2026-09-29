module.exports = ({ config }) => process.env.PASSWORD_APP_DEMO_BUILD === '1'
  ? {
    ...config,
    name: 'Personal Password Demo',
    android: { ...config.android, package: 'com.yoyodev.personalpasswordapp.demo' },
  }
  : config;
