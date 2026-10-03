const { withAppBuildGradle } = require('expo/config-plugins');

module.exports = config => withAppBuildGradle(config, mod => {
  if (mod.modResults.language !== 'groovy') throw new Error('Release signing requires a Groovy Android build file');
  let contents = mod.modResults.contents;
  const dependencyInfo = '    dependenciesInfo {\n        includeInApk = false\n    }\n';
  if (!contents.includes(dependencyInfo)) {
    if (!contents.includes('android {') || /\bdependenciesInfo\s*\{/.test(contents)) {
      throw new Error('Reproducible APK requires an unmodified Android dependency information block');
    }
    contents = contents.replace('android {', `android {\n${dependencyInfo}`);
  }
  if (!contents.includes('PPA_RELEASE_STORE_FILE')) {
    const marker = '    signingConfigs {';
    if (!contents.includes(marker)) throw new Error('Android signing configuration block is missing');
    contents = contents.replace(marker, `${marker}
        release {
            storeFile file(System.getenv('PPA_RELEASE_STORE_FILE') ?: "\${System.properties['user.home']}/.android/PersonalPasswordAppSigning/release.jks")
            storePassword System.getenv('PPA_RELEASE_STORE_PASSWORD') ?: ''
            keyAlias System.getenv('PPA_RELEASE_KEY_ALIAS') ?: 'personal-password-app'
            keyPassword System.getenv('PPA_RELEASE_KEY_PASSWORD') ?: ''
        }`);
  }
  const release = /(\bbuildTypes\s*\{[\s\S]*?\brelease\s*\{[\s\S]*?\bsigningConfig\s+)signingConfigs\.(?:debug|release)\b/;
  if (!release.test(contents)) throw new Error('Android release signing selection is missing');
  mod.modResults.contents = contents.replace(release, '$1signingConfigs.release');
  return mod;
});
