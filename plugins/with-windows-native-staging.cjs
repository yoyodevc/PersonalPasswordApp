const { withAppBuildGradle } = require('expo/config-plugins');

module.exports = config => {
  if (process.platform !== 'win32') return config;
  return withAppBuildGradle(config, mod => {
    if (mod.modResults.language !== 'groovy') throw new Error('Windows native staging requires a Groovy Android build file');
    const staging = 'buildStagingDirectory rootProject.file("../.cxx")';
    const contents = mod.modResults.contents;
    if (contents.includes(staging)) return mod;
    if (contents.includes('buildStagingDirectory')) throw new Error('A native build staging directory is already configured');
    const marker = '\nandroid {';
    if (!contents.includes(marker)) throw new Error('Android build configuration block is missing');
    mod.modResults.contents = contents.replace(marker, `${marker}\n    externalNativeBuild {\n        cmake {\n            ${staging}\n        }\n    }`);
    return mod;
  });
};
