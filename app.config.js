module.exports = ({ config }) => process.env.PASSWORD_APP_DEMO_BUILD === '1'
  ? {
    ...config,
    name: 'Personal Password Demo',
    plugins: [...(config.plugins ?? []), './plugins/with-synthetic-demo.cjs'],
  }
  : config;
