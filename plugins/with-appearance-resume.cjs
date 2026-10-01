const { withMainActivity } = require('expo/config-plugins');

module.exports = config => withMainActivity(config, mod => {
  const source = mod.modResults.contents;
  if (source.includes('appearance.emitAppearanceChanged')) return mod;
  if (mod.modResults.language !== 'kt' || source.includes('override fun onResume(') || !/\n}\s*$/.test(source)) {
    throw new Error('Appearance refresh requires a Kotlin MainActivity without an existing onResume override');
  }
  mod.modResults.contents = source.replace(/\n}\s*$/, `
  override fun onResume() {
    super.onResume()
    reactDelegate?.currentReactContext
      ?.getNativeModule(com.facebook.react.modules.appearance.AppearanceModule::class.java)
      ?.let { appearance -> appearance.emitAppearanceChanged(appearance.getColorScheme()) }
  }
}
`);
  return mod;
});
