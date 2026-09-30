# Synthetic screenshot process

On 2026-09-30 the separate `Personal Password Demo` APK was installed on the
synthetic API 35 AVD `ChecklistReverseApi35_20260930`.

- Demo package: `com.yoyodev.personalpasswordapp.demo`.
- Demo APK SHA-256: `F61490FCA01B9A3DF63219297153C6DD433E5100DC80E256155588B8D0EB8FB7`.
- Actual vault package: `com.yoyodev.personalpasswordapp`.
- Actual signed APK SHA-256: `2A00826FFBE1D01F551A7F3CE887D4EC743F031D34974ECCB1DA723AD14DEC2B`.

The existing `PASSWORD_APP_DEMO_BUILD=1` configuration sets the separate demo
name and package through `plugins/with-synthetic-demo.cjs`. The native
`isSyntheticDemo` check recognizes only that exact package. RootLayout omits
capture prevention only for that package; the actual vault retains it. There is
no user-facing security-disable control.

Use the separately installed demo with synthetic data only. Never enter real
account credentials or import a real vault into it. Capture through Android's
screenshot facility, pull the image locally, inspect it, and record the exact
demo artifact and screen state. These images demonstrate the demo artifact's
appearance, not an untested newer release's appearance.

## Initial verification

The [first-run demo capture](visual-evidence/demo-first-run.png) visibly shows
the creation warning, Account control, labeled password inputs and Create vault
button. On this portrait screen, labels and controls are readable and do not
overlap the system bars. This is a focused first-run visual observation, not
complete accessibility, large-font or theme coverage.

Returning to the actual signed vault produced a fully black
[production capture control](visual-evidence/production-capture-control.png).
Its contemporaneous accessibility hierarchy identified the actual vault package
and locked screen. Together with the visible demo control, this establishes
capture separation for those screens and artifacts. Startup, recording,
unlocked/revealed states and every supported device retain separate checks.

## First-run dark theme and large-font visual checks

The same demo artifact followed Android night mode. Its
[dark first-run screen](visual-evidence/demo-dark.png) visibly changed the
background, panel, input and text colors. Labels, warning and actions remained
readable without overlap in the captured portrait layout.

With Android font scale set to 2.0, the
[large-font dark screen](visual-evidence/demo-large.png) kept both password
labels and inputs, the recovery warning, Account and Create vault visible.
The warning wrapped across three lines; controls remained separate from the
system bars. This is visual evidence for this screen, not a contrast measurement
or a full TalkBack/keyboard/landscape test. Font scale was restored to 1.0,
night mode to `no`, and the demo was backgrounded afterward.

## Account empty, loading and offline-error visuals

The [empty account screen](visual-evidence/demo-account.png) shows readable
account/vault separation text, persistent email/password labels, disabled
sign-in/create actions and Back to vault in portrait light mode.

Wi-Fi and mobile data were disabled only on the synthetic emulator. A nonexistent
synthetic email and password were entered and Sign in was activated. The
[loading capture](visual-evidence/demo-offline-loading.png) shows a progress
indicator, disabled account actions and a cleared password field. The
[error capture](visual-evidence/demo-offline-error.png) shows the generic
sign-in failure message without overlap; Back to vault remains visible.
The result hierarchy contains no synthetic password and its masked input shows
the placeholder. This verifies the captured failure state's clearing and layout,
not successful account authentication, email delivery or MFA.

Wi-Fi and mobile data were both restored to their prior enabled state, and the
demo was backgrounded. No real account credentials were used.
