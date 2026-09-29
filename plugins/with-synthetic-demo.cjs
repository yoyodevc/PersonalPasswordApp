const { withAppBuildGradle } = require('expo/config-plugins');

module.exports = (config) => withAppBuildGradle(config, (mod) => {
  if (mod.modResults.language !== 'groovy') throw new Error('Synthetic demo requires Groovy build configuration');
  const original = "applicationId 'com.yoyodev.personalpasswordapp'";
  const demo = "applicationId 'com.yoyodev.personalpasswordapp.demo'";
  if (mod.modResults.contents.includes(demo)) return mod;
  if (!mod.modResults.contents.includes(original)) throw new Error('Unexpected application ID in synthetic demo build');
  mod.modResults.contents = mod.modResults.contents.replace(original, demo);
  return mod;
});
