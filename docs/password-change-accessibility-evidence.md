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

## Password-change operation at 200% fonts

On 2026-10-01 the installed demo APK hash was independently read back and matched `BFBB89BBAFCDD9666CAE424454DF04EB8372287EEC953D44A6AD23DF43380898`. In dark mode at font scale 2.0, the existing empty synthetic vault was unlocked and the three masked fields populated through native keyboard traversal. Submitting a valid current password and matching new-password pair completed. After Home locking and returning, the new password unlocked the vault; native inspection found `Your vault`. This proves the operation and subsequent unlock, beyond the earlier focus-only check.

A preceding wrong-current-password attempt cleared all three inputs. Its error message was not captured, so complete error presentation and wrong-password rejection are not counted as verified. No record-preservation claim follows from this empty-vault test. Production data was not modified. The demo now uses the changed synthetic master password; it was locked afterward. Font scale 1.0 and light mode were restored, and the production app was confirmed locked.
