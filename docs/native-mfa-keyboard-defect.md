# MFA keyboard visibility defect at 200% fonts

## Reproduction and evidence

On API 35 `emulator-5558`, set font scale to 2.0, open the guarded synthetic fixture's Verified authenticator route, scroll until the account-password field is visible, then focus it. Android reports `mInputShown=true`, but the keyboard covers the focused field.

The actual MFA route component was tested with synthetic account and factor inputs. The baseline fixture APK is `D7C3C39B6B676601C28B5E99B5DFC405A989039A385AE79D471CBD3234D1C668`. Its focused field was reported at `[63,1759][1017,1929]`; the [inspected capture](visual-evidence/accessibility-mfa-password-keyboard-200-before.png) shows it covered by the alphabetic keyboard. This blocks the full 200% keyboard acceptance claim for the tested route.

## One attempted correction

Changing Android's MFA `KeyboardAvoidingView` behavior from undefined to height was tested in a rebuilt isolated fixture, APK `A0A4B4EB4BD2E9B5717529C31F890B5B0E6D612A55E0750699E3480727A93E59`. Its offline x86_64 build succeeded in 3m55s.

The correction did not resolve automatic focus visibility:

- The password remained covered; its focused native bounds were inverted at `[63,1538][1017,1517]`. [Capture](visual-evidence/accessibility-mfa-password-keyboard-200-attempt.png).
- The focused authenticator-code field was partially covered by the numeric keyboard, with clipped bounds `[63,1539][1017,1633]`. [Capture](visual-evidence/accessibility-mfa-code-keyboard-200-attempt.png).

[Recorded focused-field observations](native-mfa-keyboard-attempt-results.json) retain the native focus flags, bounds and `mInputShown=true` values. UIAutomator omitted the keyboard window, and the filtered window dump returned no matching IME inset frame. The JSON's empty inset arrays are missing measurements, not evidence that the keyboard was absent. The inspected screenshots establish the visible failure.

The unsuccessful source change was reverted. At that point no production source fix was retained and no keyboard pass was claimed. The user subsequently approved overriding the correction limit.

## Cleanup and scope

No credential text was entered or MFA operation performed. TalkBack stayed disabled and its logging stayed at ERROR. The original demo APK was restored; font scale returned to 1.0 and production was confirmed locked. The isolated source/configuration and preserved clean APK were restored; the latter retained SHA-256 `6FF119C8912821B20178A4A002834B54B8C9A868B721DAC246D073356F42D345`. A Windows file lock during cleanup cleared after build exit, and one baseline prebuild retry succeeded.

The fixture uses a simplified root and controlled account services. This directly demonstrates the route's keyboard behavior in that artifact; production-root and physical-device behavior still need separate verification. All-screen accessibility remains open.

## Focused correction verified after override

The MFA screen now records each input's content position, scrolls the focused Android input into view, and repeats that positioning when the keyboard changes the ScrollView layout. Android also uses height adjustment. This uses the documented [ScrollView scrolling API](https://reactnative.dev/docs/scrollview#scrollto) and [native layout callback](https://reactnative.dev/docs/view#onlayout).

TypeScript checking passed. The isolated offline x86_64 build succeeded in 3m50s; corrected fixture APK SHA-256 is `2C21C3C19DA65E1B13C6FA3E88EF653BFC2D43C8349F1713ECB7662DBF6E5608`. The disconnected emulator was restarted using its existing API 35 AVD, and boot/package readiness was confirmed before testing.

Both formerly failing verified-MFA fields were focused at 200% fonts with Android reporting `mInputShown=true`:

| Field | Corrected bounds | Inspected capture |
| --- | --- | --- |
| Account password | `[63,260][1017,430]` | [Above alphabetic keyboard](visual-evidence/accessibility-mfa-password-keyboard-200-fixed.png) |
| Authenticator code | `[63,739][1017,908]` | [Above numeric keyboard](visual-evidence/accessibility-mfa-code-keyboard-200-fixed.png) |

Both fields and their labels are fully visible above the keyboard in these captures. [Native observations](native-mfa-keyboard-fixed-results.json) retain bounds, focus and input-method state. No credential text was entered and no factor was changed. This resolves the recorded two-field portrait defect in the tested native route; setup/re-enrollment fields, landscape keyboard paths, TalkBack, the authenticated production root and physical devices retain their separate verification requirements. The production APK now includes this source change; its signed update and local-vault regression passed on API 35. See [release update evidence](release-signing.md#production-update-on-2026-10-02). Authenticated production MFA keyboard behavior remains unverified.

## Setup-field follow-up on 2026-10-02

The same corrected fixture APK was checked on API 35 at 200% fonts in portrait.
The setup password field was focused at bounds [63,755][1017,924] and fully
visible above the alphabetic keyboard, including its label.
[Password capture](visual-evidence/accessibility-mfa-setup-password-keyboard-200.png).

A synthetic fixture password advanced the controlled setup flow. The empty
verification-code field was focused at [63,170][1017,339], fully visible above
the numeric keyboard; Android reported mInputShown=true.
[Code capture](visual-evidence/accessibility-mfa-setup-code-keyboard-200.png).
Its persistent label was above the visible scroll area in this capture, so this
does not establish complete label visibility. No code was entered or verified.

This adds setup-field keyboard evidence to the earlier management-field checks.
Account services were synthetic; no real account or factor changed. Landscape,
TalkBack, complete label visibility and authenticated production paths remain
open. The original demo APK and font scale 1 were restored, and production was
confirmed locked.

## Label scroll correction

The focused Android scroll target now uses the persistent label's native layout
position instead of the input's position for all four MFA fields. This addresses
the setup-code capture above, where scrolling to the input hid its label.
TypeScript checking passed. A refreshed native fixture and production APK have
not yet verified this correction; the accessibility gate remains open.

## Native verification of label correction

Source 6216de2 built successfully offline for the x86_64 synthetic fixture in
3m40s. APK SHA-256:
4FD1FE6EDB1D701F494F72DA70B469106C22F821AD9F95831ABA248A941A0738.

At 200% font scale on API 35, all four focused MFA inputs and their persistent
labels were visually inspected and fully visible above the portrait keyboard:
[setup password](visual-evidence/accessibility-mfa-setup-password-label-200.png),
[setup code](visual-evidence/accessibility-mfa-setup-code-label-200.png),
[management password](visual-evidence/accessibility-mfa-manage-password-label-200.png)
and [management code](visual-evidence/accessibility-mfa-manage-code-label-200.png).
[Management observations](native-mfa-label-results.json) retain native bounds,
focus flags and keyboard state. Setup observations were captured before a
navigation script stopped at an offscreen management control; after scrolling,
the two remaining management captures completed. No code was entered or verified.

The first activity launch used the previous fixture's activity name and failed;
the APK's declared demo.MainActivity was then launched successfully. Landscape
rotation with the code field focused opened Android's fullscreen IME editor.
Its screenshot hides the app label despite the underlying app hierarchy retaining
label/input bounds. [Landscape limitation](visual-evidence/accessibility-mfa-manage-code-label-200-landscape.png).
This is not a landscape pass; disabling fullscreen input extraction and native
verification remain necessary.

Portrait label visibility is resolved in this artifact. Real authentication,
production-root behavior, all-screen accessibility and physical devices remain
outside this synthetic fixture. The original demo, font scale and rotation
settings were restored; production was confirmed locked. The isolated checkout's
original clean APK hash was also verified unchanged. Production still contains
the earlier input-position fix, not this label-position correction.

## Landscape keyboard correction and verification

MFA inputs now disable Android fullscreen input extraction. Landscape uses a
4dp content gap and scrolls the label directly to the visible content top.
Portrait retains its existing spacing and scroll offset. Type checking passed.

Disabling fullscreen extraction alone built successfully, but inspected captures
still showed clipped inputs at 200% fonts. The targeted spacing correction then
built successfully offline in 3m39s. Final fixture APK SHA-256:
DE8099F0944F24B753C67F6A8FB9C05923D6D6871AB8782D0ABFBFCD766D0D58.

All four focused fields and their labels were fully visible in the final API 35
landscape captures, including the complete input borders and placeholder text:
[setup password](visual-evidence/accessibility-mfa-setup-password-landscape-200-fixed.png),
[setup code](visual-evidence/accessibility-mfa-setup-code-landscape-200-fixed.png),
[management password](visual-evidence/accessibility-mfa-manage-password-landscape-200-fixed.png)
and [management code](visual-evidence/accessibility-mfa-manage-code-landscape-200-fixed.png).
[Native observations](native-mfa-landscape-fixed-results.json) retain focus,
keyboard state and bounds. Labels occupied y=63–163; complete inputs occupied
y=173–343. No authenticator code was entered or verified.

The attempted immediate return-to-portrait capture still showed landscape,
so it is not counted as a portrait regression check. The previously verified
portrait evidence retains its earlier artifact scope. Current-source portrait
verification and production packaging remain pending.

This resolves the recorded fullscreen-editor and clipped-field landscape defects
in the synthetic fixture. It does not close all-screen accessibility, real MFA,
production insets or physical-device gates. Normal font and rotation settings
and the original demo were restored; production was confirmed locked. The
isolated clean APK hash remained unchanged.

## Current-source portrait regression

The final landscape-corrected fixture (APK DE8099F0944F24B753C67F6A8FB9C05923D6D6871AB8782D0ABFBFCD766D0D58)
was explicitly launched in portrait at font scale 2. All four focused inputs,
their complete borders and their persistent labels were visually inspected above
the keyboard:
[setup password](visual-evidence/accessibility-mfa-setup-password-current-portrait-200.png),
[setup code](visual-evidence/accessibility-mfa-setup-code-current-portrait-200.png),
[management password](visual-evidence/accessibility-mfa-manage-password-current-portrait-200.png)
and [management code](visual-evidence/accessibility-mfa-manage-code-current-portrait-200.png).
[Native observations](native-mfa-current-portrait-results.json) retain exact
bounds, focus flags and mInputShown=true for every capture. No code was entered
or verified. This completes the pending current-source portrait regression.

## Signed production packaging

The signed production APK now contains the label-position and landscape
corrections. Its dedicated signature, manifest, all four architectures, API 35
update with existing data, unlocked screen protection and Home relocking passed.
See [exact release artifact and scope](release-signing.md#complete-mfa-keyboard-update).
The original demo and emulator settings were restored after portrait testing.
Authenticated production MFA remains unverified; this release check used the
existing local synthetic vault.
