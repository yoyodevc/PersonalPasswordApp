# Signed linking correction on 2026-10-03

Source commit `a5913ce` adds the explicit `personal-password-app` scheme required by [Expo Router's setup](https://docs.expo.dev/router/installation/#modify-project-configuration). The earlier guarded demo swipe attempt crashed with a missing-scheme error, and production configuration also lacked a scheme.

The existing isolated checkout was updated with the current app config, vault/MFA screens and release-signing plugin after preserving its source. Android regeneration and offline release assembly succeeded with the existing dedicated private key. The source backups were restored afterward. No dependencies were installed.

SDK signature verification passed v2 and confirmed certificate SHA-256 `8F81A5384DCB171461E2DAC29E2A29C0A1ADBEA6B7DD5D1C3467E71AEA0BAB74`. SDK manifest extraction confirmed package `com.yoyodev.personalpasswordapp`, scheme `personal-password-app` and `allowBackup=false`.

The APK SHA-256 is `B6290DE872060E35359A488453236237024D7B8820FE126B24D488817FEA80E6`. A signed update installed successfully on API 35 emulator-5558. From a confirmed locked vault, `personal-password-app:///account` rendered Account, Sign in and Back to vault. The production process remained running. Activating Back to vault returned to a confirmed Vault locked screen with the same process. This verifies that route and return path on the rebuilt production artifact; it does not establish authenticated Account behavior or natural TalkBack traversal.

An attempted timestamp-based log filter failed because of shell quoting and is excluded from the evidence. The acceptance observations are the rendered Account hierarchy, live production process and subsequent locked-vault hierarchy.

After verification, the canonical APK was updated. Its predecessor, SHA-256 `C8DDE62C05AC5FB3240CF9FEAB952B3C3FE203CC76F59CDF78304809F4C7D754`, remains preserved outside the repository in the temporary `ppa-linking-build-20261003` folder. No application data was reset. Production finished locked.

The machine-readable observations are in [release-linking-20261003.json](release-linking-20261003.json). The broader accessibility, independent build, signing recovery and physical-device gates remain open.
