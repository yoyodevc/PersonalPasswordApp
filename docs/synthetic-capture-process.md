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

## Large-font orientation observations

With font scale 2.0 and Android user rotation one, the
[first-run screen](visual-evidence/demo-first-run-landscape.png) was landscape:
the warning and Account control were readable, while the form required scrolling.
Opening Account then settled to portrait; the
[account capture](visual-evidence/demo-account-large-portrait.png) therefore
does not prove landscape account coverage. Its persistent password label was
fully readable, but the duplicate long placeholder was clipped inside the input.
The source placeholder was shortened to `Account password`, retaining the full
persistent label and masked input. TSX syntax parsing passed. A refreshed demo
subsequently verified the correction as recorded below.
Font scale, user rotation and automatic
rotation were restored to 1.0, zero and one respectively.

## Placeholder correction verified in refreshed demo

Offline release assembly completed with the installed Gradle runtime and an
explicit Android SDK path. A temporary Gradle initialization script selected the
separate `.demo` application ID and debug signing for this synthetic artifact.
No production source configuration was rewritten. The original signed release
APK was preserved and restored; its SHA-256 remained
`2A00826FFBE1D01F551A7F3CE887D4EC743F031D34974ECCB1DA723AD14DEC2B`.

The refreshed demo installed successfully over the old demo. Its package remains
`com.yoyodev.personalpasswordapp.demo`, version 1.1.1/code 2, and SHA-256 is
`AD763BE74E6AAC01177AF156F9427422A22A6F90896170C32CF062B9347C4951`.
Its launcher label is `Personal Password`, unlike the older named demo; identify
this test installation by its package. It is not a production release artifact.

The [corrected 200% account capture](visual-evidence/demo-account-placeholder-fixed.png)
shows the complete `Account password` placeholder on one line. The full persistent
label still distinguishes it from the vault master password. No clipping of that
placeholder remains in this portrait capture. Font scale was restored to 1.0 and
the demo was backgrounded afterward. The actual production APK predates this
source correction; broader release and accessibility coverage remains open.

## Empty and populated vault visuals

The refreshed demo created a synthetic-only vault through its normal creation
form. The [empty vault](visual-evidence/demo-empty-vault.png) shows zero records,
saved status, the password-analysis empty message, folders/tags explanation and
no matching records, with readable controls in portrait light mode.

A synthetic login named `DemoPortal` was added. The
[unsaved capture](visual-evidence/demo-unsaved-vault.png) correctly distinguishes
pending changes. After the visible Save changes action was pressed, the native
hierarchy confirmed `All changes saved`; the
[saved capture](visual-evidence/demo-saved-vault.png) records that status.
The [record capture](visual-evidence/demo-masked-record.png) shows the title,
empty-username message, masked password and separated Reveal/Edit/Delete controls.
No breach-check consent was submitted. These are demo visual observations, not
authenticated sync or physical-device proof. The demo was backgrounded afterward.

## Populated dark-theme observations

Normal unlock reopened the saved synthetic login. The
[dark masked record](visual-evidence/demo-masked-record-dark.png) shows readable
record text, a masked password and distinct Reveal/Edit/Delete controls. The
[dark revealed record](visual-evidence/demo-revealed-record-dark.png) shows only
the explicitly synthetic password, with distinct Hide/Copy/Edit/Delete actions.

Before the attempted Edit action, the record remasked and its action positions
changed; stale captured bounds opened Delete instead. The
[delete confirmation](visual-evidence/demo-delete-confirmation-dark.png) was
readable with Cancel/Delete actions. Back did not dismiss the dialog; its explicit
Cancel action dismissed it. No deletion
was confirmed. This does not establish the edit-screen visual check. Night mode
was restored to `no`; the subsequent hierarchy confirmed a locked vault and no
delete dialog.

## Dark edit form visual check

Starting from the masked record, Edit opened the
[edit panel](visual-evidence/demo-edit-panel-dark.png). Its title and username
labels were readable and the password input remained masked. Scrolling exposed
the [remaining fields](visual-evidence/demo-editor-fields-dark.png), including
generator, strength explanation, website, notes, favorite, folder and tags.
The [actions view](visual-evidence/demo-editor-actions-dark.png) showed separate
Update login and Cancel edit controls. No overlapping labels or controls were
observed in these portrait dark captures. Cancel edit was activated without
changing the saved login. Night mode was restored and the demo backgrounded.
This closes the previously pending edit visual observation for this demo artifact;
full large-font, keyboard and screen-reader coverage remains separate.
