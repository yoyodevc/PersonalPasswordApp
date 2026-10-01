# Android password-change keyboard correction

Verified on 2026-10-01, API 35 emulator, 1080 × 2400, 420 dpi.

The unlocked vault now uses Android `KeyboardAvoidingView` height adjustment. Before the correction, keyboard focus moved to Confirm new master password and Change master password below the keyboard at 200% fonts. The labeled vault ScrollView now ends at the keyboard boundary (1517 px).

Native Tab traversal through Current, New, Confirm and Change passed in the synthetic demo in both light and dark themes at 200% fonts. All focused controls were fully inside the actual vault viewport; all three password inputs remained masked. No password change was submitted.

- [Dark 200% measurements](password-change-dark-focus-results.json)
- [Light 200% measurements](password-change-light-focus-results.json)
- [Signed release, normal-font measurements](password-change-release-focus-results.json)

Corrected demo APK SHA-256: `BFBB89BBAFCDD9666CAE424454DF04EB8372287EEC953D44A6AD23DF43380898`. Synthetic screenshots were visually inspected; production capture protection was retained.

Corrected production APK SHA-256: `F74289914E2BA8B8F972D6CF3C29034667AFBDB9D3A58DCF3DE02E181E9B621B`. Package `com.yoyodev.personalpasswordapp`, version 1.1.1/code 2. Signature verification passed with the existing dedicated certificate `8F81A5384DCB171461E2DAC29E2A29C0A1ADBEA6B7DD5D1C3467E71AEA0BAB74`. It installed as an update, unlocked the existing synthetic vault and preserved its saved record. Normal-font native focus traversal passed for all four controls. Home locking was invoked afterward.

This covers this keyboard defect and regression only. Earlier recording and lifecycle evidence retains its original APK scope. All-screen TalkBack/theme/state coverage, physical-device checks and release acceptance remain open.
