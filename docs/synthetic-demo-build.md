# Synthetic Android demo build

This separate package is for visual verification and portfolio screenshots using
fictional data only. Never import a real vault, sign into a real account, or use
real credentials in it.

The default configuration remains `com.yoyodev.personalpasswordapp`.
`PASSWORD_APP_DEMO_BUILD=1` selects `com.yoyodev.personalpasswordapp.demo`, named
Personal Password Demo. Android checks its actual native package name before the
root layout omits screen-capture protection. The actual vault package and older
native modules retain protection. There is no in-app security-disable switch.

The demo plugin changes only Gradle's application ID. Expo's base Android package
and the Java namespace stay `com.yoyodev.personalpasswordapp`, so generated
BuildConfig references remain valid. Android distinguishes namespace from the
installed application ID; `Context.getPackageName()` returns the latter, as
documented in [Android app module configuration](https://developer.android.com/build/configure-app-module).

## Build with installed Android tools

In PowerShell at the project root:

```powershell
$env:PASSWORD_APP_DEMO_BUILD='1'
$env:CI='1'
$env:EXPO_OFFLINE='1'
npx --no-install expo prebuild --platform android --no-install --no-clean --skip-dependency-update expo,react,react-native
```

From `android`, run the normal offline release build with that same environment:

```powershell
$env:NODE_ENV='production'
.\gradlew.bat :app:assembleRelease --offline --quiet
```

Copy the resulting APK to a distinct demo filename before rebuilding the actual
vault. Verify its packaged application ID with Android's `aapt dump badging`.
Install the demo only after approval, in the separate synthetic verification
profile. Create a fresh fictional vault and records in its independent app
storage. Verify capture is permitted there before taking screenshots.

Remove `PASSWORD_APP_DEMO_BUILD` and repeat prebuild before building the actual
vault APK. Verify the actual package ID and its native SECURE window flag; never
deliver the demo APK as the password manager release.

The hook protects a mounted screen as described in the
[Expo ScreenCapture documentation](https://docs.expo.dev/versions/latest/sdk/screen-capture/).
Dynamic configuration follows
[Expo app configuration](https://docs.expo.dev/workflow/configuration/).

## Current verification

The focused layout tests passed for the real package, the separate demo package,
and a missing native demo-check method. The build-configuration check passed for
the unchanged default configuration and the distinct demo ID/name.

The first offline demo build failed because the generated React Native entry
point still referenced `com.yoyodev.personalpasswordapp.BuildConfig` after the
native package changed. The narrow Java compile task confirmed both stale
references. One attempted root `:clean` also failed; its cause was not established
from the retained output. Demo build retries stopped, and prebuild successfully
restored the production package. No demo APK was installed in that attempt.

The restored production offline release build passed. Its APK SHA-256 is
`FFAC9BF1BCE8AAF0DC75068B726F5110D7C1CD2FA6B3489341ABD2548A7A588B`.
Packaged identity remained `com.yoyodev.personalpasswordapp`, version 1.1.1/code 2,
named Personal Password. Updating the approved user-10 installation succeeded.
The first launch-time window observation did not yet report SECURE. After the
native hierarchy confirmed the rendered Vault locked screen, a fresh window
observation reported SECURE for that app's user-10 MainActivity, PID 17347.
This proves the observed rendered-screen flag, not startup pixels or screenshot
blocking output.

## Corrected demo artifact

The subsequent correction retains the base Java namespace and changes only the
demo application ID through the config plugin. Its configuration check and
offline release build passed. The prepared APK is
`.codex/task24-ui/personal-password-demo.apk`, SHA-256
`F61490FCA01B9A3DF63219297153C6DD433E5100DC80E256155588B8D0EB8FB7`.
Android packaged identity is `com.yoyodev.personalpasswordapp.demo`, named Personal
Password Demo, with activity `com.yoyodev.personalpasswordapp.MainActivity`.
FileSystemFileProvider and AndroidX startup provider authorities use the distinct
demo application ID, permitting separate installation beside the actual app.

Default production prebuild was restored successfully. The saved, verified
production APK above was restored to the usual release output path after its
SHA-256 matched. No demo installation has occurred; approval is required by
AGENTS.md. Runtime demo capture and visual walkthroughs remain unverified.
