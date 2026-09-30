# Task 24: UI and accessibility evidence

Recorded 2026-09-29. Task 24 remains incomplete.

## Verified changes

| Change | Evidence | Limit |
| --- | --- | --- |
| Account actions expose disabled and busy states, with a muted disabled color. | Commit `7d0018a`; both tests in [account-screen.test.js](../src/vault/account-screen.test.js) passed. The state test covers empty credentials, populated credentials, a busy sign-in form, and busy signed-in actions. | Component rendering, not TalkBack or device interaction. |
| Account progress indicators use the vault's existing light/dark accent colors. | Commit `a1f1353`; calculated contrast against the account screen background is 5.03:1 in light mode and 12.10:1 in dark mode. TypeScript syntax parsing passed. | No device screenshot or native indicator rendering inspected. |
| The account form uses the vault's keyboard-avoidance pattern. | Commit `c79ff3f`; TypeScript syntax parsing passed. The generated Android activity already specifies `adjustResize`; native account keyboard paths and 200% landscape geometry are recorded below. | Complete screen-inset, visual and signed-in account walkthroughs remain open. |
| The source configuration permits device orientation instead of locking portrait. | Commit `502e238`; the installed Expo CLI resolved [app.json](../app.json) with `orientation: default`. Subsequent Android prebuild produced `screenOrientation: unspecified` for `.MainActivity`; selected native portrait/landscape checks are recorded below. | Complete rotation, multi-window and every-screen landscape coverage remain open. |
| Authenticator and sync actions use a shared button with explicit 48dp minimum height/width, scalable 16sp text, disabled state and pressed feedback. | [action-button.tsx](../src/ui/action-button.tsx); the focused authenticator secret-clearing and sync inspection/explicit-choice tests both passed after adoption. | Source sizing and component behavior, not measured native touch targets or a large-font walkthrough. |
| Vault, account and device screens use the same Android-aware safe-area component as authenticator and sync screens. | Imports now use the existing `react-native-safe-area-context` component. The focused account password-masking/clearing test passed after the change. | Device system-bar insets, rotations and keyboard interactions remain unverified. |
| Authenticator, device and sync forms use keyboard avoidance and retain taps while the keyboard is open. | Three focused tests passed: delayed enrollment secrets are discarded after locking, device responses are discarded after an account change, and in-flight sync downloads/stale consent are ignored after locking. | Component regressions, not native keyboard positioning or scroll measurements. |
| Shared theme colors align screen backgrounds, account form text/borders, action buttons, placeholders and progress indicators. | [theme.ts](../src/ui/theme.ts); focused account disabled-state, authenticator setup-expiry and sync MFA-guidance tests passed. Calculated light/dark text contrast meets 4.5:1, and input-border/progress contrast meets 3:1. | Palette calculations and component behavior, not complete native theme or system-bar verification. Earlier contrast figures above describe their listed commits before this shared palette. |
| Shared authenticator and sync buttons expose a visible border on keyboard focus and clear it on blur, without changing border width. | Focus/blur state handlers in [action-button.tsx](../src/ui/action-button.tsx); the authenticator replacement regression test passed. Calculated focus-border contrast against the normal button background is 5.47:1. | Native keyboard focus movement and visible rendering remain unverified. |

The focused account tests ran before the subsequent indicator, keyboard and
orientation changes. Their passing result does not verify those later changes.

## Remaining verification

- Complete rotation and landscape coverage across every screen; selected native checks are recorded below.
- Walk through light/dark loading, empty and error states across vault, account, authenticator, device and sync screens.
- Exercise TalkBack without exposing masked secrets in announcements.
- Verify 48dp targets, 200% system font scaling, narrow screens, landscape, system bar insets and keyboard scrolling.
- Verify external keyboard navigation and visible focus across all screens.
- Check form labels and readable input typography on the account, authenticator, device and sync screens.
- Capture portfolio images only from a separately installed synthetic demo build. Keep release screen protection enabled and verify the actual release artifact.

These are remaining full-scope checks. Partial native results below cover selected
TalkBack announcements, large-font and landscape controls, keyboard navigation,
loading/error states and production screenshot protection. Together with the
[inspected synthetic visual captures](synthetic-capture-process.md), they establish
the focused walkthrough and capture-process gate. They do not establish complete
theme/state coverage or the all-screen accessibility acceptance requirement.

## Scope and constraints

The design requirements are in [password-app-design.md](password-app-design.md).
No UI dependency was installed. Production screen protection remains enabled;
portfolio captures use the separately approved synthetic demo build. Installation
and initial captures completed on 2026-09-30; see the
[synthetic capture process](synthetic-capture-process.md) for exact demo/release
hashes and visual coverage. The earlier production APK was installed under
the existing approval only in synthetic Android user 10; its SHA-256 is
`47A93E829BCC74206A1EBE60C67FAA652189A332C956FB14813608B3BB94C6E6`.
GitHub push remains pending. Local commits alone do not establish publication;
individual entries below distinguish source checks, builds and native results.

## Android build preparation

Android prebuild completed offline with `--no-install --no-clean` and preserved
the existing package versions. No tracked source file changed during generation.
`:app:assembleDebug --offline --quiet` then completed successfully using the
existing SDK and Gradle cache. A fresh, nonempty artifact was confirmed at
`android/app/build/outputs/apk/debug/app-debug.apk` by file metadata.

This is a debug build, not release evidence. Debug JavaScript requires the
development server; no installed runtime or bundled release UI was verified.
Prebuild also reported that `expo-system-ui` is absent. Android system-theme
and system-bar behavior must therefore be checked before claiming complete
light/dark support. No dependency was installed to address that warning.

## Current JavaScript bundle

At source commit `c31b982`, the installed Expo CLI successfully exported the
Android production JavaScript bundle offline. The command used
`expo export --platform android --output-dir android/app/build/task24-bundle-c31b982`
with package installation disabled through `npx --no-install`.
The export produced one Hermes bytecode bundle (about 5.7 MB), and nonempty
artifact metadata was checked without inspecting the binary.

This verifies bundle generation and module resolution for the shared theme,
safe-area, keyboard, button and label changes. It does not prove that a native
app has installed or executed them. The earlier debug APK predates several of
these JavaScript changes and requires the current development server; the
exported bundle has not been packaged into a verified release APK.

## Release packaging attempt

At source commit `4ba5af3`, `:app:assembleRelease --offline --quiet` failed in
the native C++ build. Ninja reported an object filename longer than Windows'
260-character limit in the gesture-handler code generation build.

One targeted retry mapped this same workspace temporarily to drive `V:`.
That retry failed while evaluating Android Gradle settings because a `cmd`
process exited with status 1. The temporary drive alias was removed afterward.
No dependency was installed, no source fix was applied, and no successful
current release APK was verified. The earlier JavaScript export result remains
valid; native release packaging is an outstanding gate.

A subsequent configuration-only check used `help --no-daemon --offline --quiet`
through the same temporary drive path. It failed with the same settings `cmd`
exit status 1. Starting a fresh Gradle process did not resolve the short-path
configuration failure; the temporary alias was removed again.

A Windows-only Expo configuration modifier then passed
`-DCMAKE_OBJECT_PATH_MAX=128` to CMake through Android `defaultConfig`.
Prebuild succeeded, but the release build again failed on the same overlong
gesture-handler object filename. The unsuccessful modifier, config entry and
its generated Gradle block were removed. No build fix is claimed.

This bounded attempt used the documented [CMake object-path limit](https://cmake.org/cmake/help/latest/variable/CMAKE_OBJECT_PATH_MAX.html),
[Android CMake arguments](https://developer.android.com/studio/projects/gradle-external-native-builds)
and [Expo Gradle modifier](https://docs.expo.dev/config-plugins/mods/).
These sources establish the configuration mechanism, not that it resolves
this project's native build failure.

## Successful release packaging with shorter native staging

The failed object directory itself was 179 characters long, already exceeding
the attempted 128-character limit. A Windows-only
[Expo config modifier](../plugins/with-windows-native-staging.cjs) instead sets
the app's native build staging directory to workspace `.cxx`, shortening that
directory prefix by 12 characters. The generated cache is ignored by Git.
The [Android staging-directory API](https://developer.android.com/reference/tools/gradle-api/9.0/com/android/build/api/dsl/Cmake)
supports this location outside the temporary `build` folder.

Offline prebuild succeeded without installing packages or changing package
versions. `:app:assembleRelease --offline --quiet` then completed successfully
from the original workspace path. Metro bundled 1,400 modules into the release
build, including the current UI changes. No temporary drive alias was used.

A fresh, nonempty APK was confirmed by file metadata at
`android/app/build/outputs/apk/release/app-release.apk`: 101,968,029 bytes,
last written 2026-09-29 02:41:34 UTC. The source includes the UI at `5d38f32`
plus the Windows staging change recorded alongside this evidence.

This result supersedes the earlier packaging failures. It proves release-variant
build and bundle generation, not installed runtime behavior, signing suitability,
merged-manifest protection, native accessibility, phone walkthroughs or publication.
All native acceptance checks remain open, and the `expo-system-ui` warning
still requires checking actual system-theme behavior.

## Packaged manifest and signing inspection

On 2026-09-29, Android SDK 36 `aapt` inspected the fresh release APK directly.
The package is `com.yoyodev.personalpasswordapp`, version 1.1.1 (code 2),
minimum SDK 24 and target SDK 36. The packaged manifest has `allowBackup=false`
and no `debuggable` attribute; `aapt dump badging` reports no
`application-debuggable` flag. INTERNET is present for the implemented sync
features. READ_MEDIA_IMAGES is also present; its necessity remains unverified.

The manifest references the packaged SecureStore backup and extraction rules.
Resolving their resource IDs and inspecting both compiled XML resources confirms
that `SecureStore` shared preferences are excluded from legacy backup, cloud
backup and device transfer. These rules do not establish runtime storage or
screen-capture protection.

Android SDK 36 `apksigner verify --print-certs` succeeded. The signer is
`CN=Android Debug, OU=Android, O=Unknown, L=Unknown, ST=Unknown, C=US`, with
certificate SHA-256
`fac61745dc0903786fb9ede62a962b399f7348f0bb6f899b8332667591033b9c`.
This APK is suitable only for verification under its current signing setup;
user-approved production signing remains open. No APK was installed or published
during this inspection. Native accessibility and actual screen protection still
require installed-device verification.

## Account keyboard-focus feedback

All six account-screen actions now reserve a two-pixel border and show a white
outline while focused. Disabled actions are not keyboard-focusable and do not
show the focus outline. The focused account action regression passed, checking
focus/blur feedback and availability before credentials, after credentials and
while busy. This is component-level evidence; native keyboard navigation remains
open. The release APK inspected above predates this account-screen change.

## Device-management keyboard-focus feedback

Device loading, session revocation, authenticator selection and navigation actions
now show the same reserved two-pixel focus outline. Disabled actions are not
keyboard-focusable. The focused revocation regression passed, including visible
focus/blur feedback, explicit confirmation, credential clearing and removal from
keyboard focus after the credentials are cleared. Native keyboard navigation is
still unverified, and the inspected release APK predates this change.

## Main vault keyboard-focus feedback

The main vault's shared button now exposes keyboard focus and shows a reserved
two-pixel outline for primary, secondary and danger actions. Focus colors adapt
to the light/dark button background. Calculated outline contrast is 10.70:1 for
light secondary buttons, 9.85:1 for dark secondary buttons and 5.47:1 for primary
buttons. TSX syntax parsing passed. These checks do not prove Android focus event
delivery or keyboard navigation; the inspected APK also predates this change.

## Updated release APK with keyboard-focus changes

An offline release rebuild at source commit `031410c` completed successfully on
2026-09-29, bundling 1,400 modules. The APK at the same release output path now
includes the account, device-management and main-vault focus changes above.
It is 101,970,297 bytes, last written 2026-09-29 02:55:53 UTC, with SHA-256
`8a97b4e4c515273ff2973206a34dcc5e71c8217cffe77b8b846acc62b0edada2`.
`apksigner verify --print-certs` succeeded with the same Android Debug certificate.
This replaces the earlier APK at that path; no installation or device walkthrough
was performed. Task 24's native acceptance checks remain open.

## Source readiness for large text

A scoped search of `app` and `src/ui` on 2026-09-29 found no explicit
`allowFontScaling` override, `maxFontSizeMultiplier`, `numberOfLines`, fixed
`height` or `overflow` clipping in their TS/TSX source. Existing inputs and
buttons use minimum heights rather than fixed heights. This establishes only
the absence of these source-level constraints; 200% font rendering, scrolling,
landscape layout and actual touch-target dimensions still require native checks.

## Reduced-motion button feedback

The main vault's press feedback no longer scales buttons. Press feedback retains
the border-color change without movement, including when reduced motion is
enabled. TSX syntax parsing passed. This source check does not verify device
accessibility settings or other motion in the app; the APK above predates this
change.

## Current release artifact after label and motion changes

The offline release build at `3b5f720` passed on 2026-09-29, including all source
changes recorded above. The current `app-release.apk` is 101,970,437 bytes, last
written 2026-09-29 03:00:02 UTC, with SHA-256
`1093c93998fd1c4656acae0677c0496bad128aa665dc1cb469add35ace798399`.
This supersedes the earlier artifact identities at the same output path.
No installation or native walkthrough was performed. Task 24's device gates
remain unchecked; installation approval requested under AGENTS.md is pending.

## Approved emulator installation and runtime window protection

After the user's installation approval, the exact current APK identified above
was installed successfully on `emulator-5554` in a newly created
`Task24Verification` profile (Android user 10). No app data from user 0 was opened.
The app's resolved launcher is `com.yoyodev.personalpasswordapp/.MainActivity`.
`am start --user 10 -W` reported `Status: ok`, a cold launch and completion.

The active app window belongs to user 10 and reports the Android `SECURE` flag,
`adjust=resize`, a visible view and an unobscured window. This verifies runtime
screen-protection activation for this launch; it does not yet prove screenshot
blocking, protected recents, later lifecycle states or the native accessibility
walkthrough. Task 24's acceptance boxes remain open. Installation approval is
now satisfied for this release APK and separate verification profile.

## Native first-run labels and 200% text geometry

On the installed release in Android user 10, UI Automator reported the
`Create your vault` heading, the no-recovery warning, persistent master/confirm
password labels and editable password fields with matching accessibility labels.
Account and Create vault expose `android.widget.Button` with their action labels.

With this profile's `font_scale` changed from 1.0 to 2.0, the app scroll viewport
was `[63,126][1017,2211]`. Both password fields and the Create vault button
remained within it. At the reported 420dpi density (2.625px/dp), Account and
Create vault were 168px / 64dp high; each password input was 169px / 64.38dp high.
The hierarchy reported the full warning and field labels. Original text scale
1.0 was restored afterward. No vault or account credentials were entered.

This verifies native labels and first-run target geometry at the tested setting.
It does not establish TalkBack speech/focus order, absence of visual clipping,
landscape behavior, keyboard visibility or other screens' 200% layouts.

## First-run landscape scrolling and keyboard activation

With user 10 at 200% text and landscape rotation, the app's scroll viewport was
`[63,126][2337,954]` on the 2400x1080 display. Native scrolling brought the master
password field into view, then the confirmation field and Create vault button.
At the bottom position, confirmation bounds were `[625,436][1775,605]` and
Create vault bounds were `[625,647][1775,815]`; both were within the viewport.
Their heights remain 169px and 168px, respectively, at 420dpi.

Tapping the observed confirmation field produced `focused=true`.
Android reported `mInputShown=true` and `mIsInputViewShown=true`, with
`mFullscreenMode=true` and `mExtractViewHidden=false`. This keyboard uses the
platform's full-screen landscape editor. The app hierarchy alone therefore does
not prove visibility or masking inside that editor, nor does it prove that the
whole form remains visible while the keyboard is open. No credentials were typed.

The keyboard was dismissed and original user-10 settings restored: text scale
1.0, accelerometer rotation 1 and user rotation 0. This verifies first-run
landscape reachability and keyboard activation, not a complete keyboard or
landscape walkthrough across all screens.

## Native synthetic vault creation, masking and states

In user 10, a 20-character synthetic master password was entered into the real
release form. Both native password fields reported `password=true`; their
hierarchies contained masked bullets rather than the synthetic plaintext.
A native Tab key event moved focus from Master password to Confirm password.
The matching confirmation was entered only after that focus was observed.

Submitting the observed Create vault button produced an accessible `Working`
state, followed by `Your vault` and `0 records · All changes saved`. The empty
vault also reported `No credential passwords to analyze.` and
`No matching records.` The unlocked app window still reported `SECURE`.
This verifies the installed creation flow, masking, one keyboard focus transition,
loading/empty states and protection activation on the unlocked screen. No real
user or account credentials were used; the synthetic vault remains in the
separate verification profile for subsequent walkthroughs.

This is not yet persistence/unlock, screenshot-blocking, TalkBack speech,
full keyboard navigation or a complete walkthrough of other screens.

## Cold restart, wrong-password error and successful retry

The user-10 app was force-stopped and cold-launched. After startup settled,
the native screen reported `Vault locked`, the persistent Master password label
and an Unlock button, demonstrating that the created vault survived the process
restart rather than returning to first-run creation.

An intentionally wrong synthetic password was submitted with native Tab focus
on Unlock and Enter activation. The app remained locked, showed
`Unable to unlock vault` and cleared the input back to its placeholder.
Retrying with the correct synthetic password reopened `Your vault` with
`0 records · All changes saved`. Unlock's observed bounds were
`[118,1429][962,1557]` in the error state: 128px / 48.76dp high at 420dpi.

This verifies one persisted-vault restart/unlock path, recoverable error feedback
and native keyboard button activation. The vault contains no records, so it does
not prove record-payload persistence, the full Android lifecycle matrix,
TalkBack announcements or visible keyboard focus styling.

## Corrected native switch target dimensions

The installed main-vault hierarchy exposed favorites-filter and secure-note
switches at 122x71px (46.48x27.05dp at 420dpi), despite their rows having a 48dp
minimum height. All three switches now have an explicit 48dp minimum width and
height on the control itself. TSX parsing and the offline release build passed.
The same approved user-10 installation was updated without clearing its vault;
the existing synthetic password successfully reopened that vault.

Native measurements in the updated APK were:

| Control | Bounds | Size at 420dpi |
| --- | --- | --- |
| Favorites filter | `[902,895][1028,1021]` | 48x48dp |
| Create secure note | `[846,2071][972,2197]` | 48x48dp |
| Favorite record, after scrolling | `[846,1239][972,1365]` | 48x48dp |

The current APK SHA-256 is
`822ddcd240fb7d2c478c7d43d9a81a67f66329e9ca30ea86db05113dc3a4141a`,
superseding the earlier release artifact identity. The editor was switched to
secure-note mode for measurement; no record was saved. TalkBack is already
installed in the verification profile, but its walkthrough has not yet run.
These measured controls do not close the all-screen target/accessibility gate.

## Native secure-note save and record-payload persistence

The secure-note editor exposed persistent Title, Notes, Folder and Tags labels,
with native input labels `title`, `Note body`, `Folder` and `Tags`. Native Tab
moved focus from title to note body. Synthetic title `Task24SyntheticNote` and
body `SyntheticNoteBodyForTask24` were entered and verified in the native form.
Add secure note created a masked record preview; Save changes was then activated
and the native Saved state confirmed before force-stopping the app.

After a cold restart and successful unlock, the title remained present and the
record body initially appeared as `Body: ••••••••`. Reveal produced the exact
original synthetic body. A later native capture found the preview masked again;
no manual Hide press was sent because it was already masked. This extends the
previous empty-vault persistence evidence to a saved record payload and verifies
the native add/save/reveal flow and subsequent masking. It does not establish
manual Hide activation, backup recovery,
multi-screen accessibility or the complete Android lifecycle matrix.

One coordinate-based unlock attempt after dismissing the keyboard did not
activate Unlock; the input remained focused with the expected 20 masked
characters. A single retry using observed Tab focus and Enter activation worked.
The cause of the missed touch was not established; keyboard-time touch behavior
remains an open walkthrough item. The synthetic note remains in user 10 for
subsequent tests, with its preview masked. No real account data was used.

## Installed TalkBack service activation

Android user 10 already has TalkBack 15.0.0.639625893 (version code 60138361)
on API 35. Its resolved service is
`com.google.android.marvin.talkback/.TalkBackService`. Original settings were
`accessibility_enabled=0` and no `enabled_accessibility_services` value.

Enabling that existing service produced a bound user-10 service with declared
spoken, haptic and audible feedback. Its native dump reported `en_US` in the
Speech Controller and mapped Swipe right to NEXT. The optional notification
prompt was declined, and the app was brought to the foreground while TalkBack
remained bound. A right-swipe gesture was sent, but no resulting spoken label
or accessibility-focus order was captured. This verifies service availability
and activation, not the required TalkBack walkthrough.

The original settings were restored in a cleanup block and read back as 0/null.
The final native app hierarchy showed Vault locked. This observation does not
identify the exact lock trigger or prove background-lock timing. No user-0
accessibility settings were changed, and no additional software was installed.

## Signed-out Sync at 200% fonts

On 2026-09-30, the installed production APK with SHA-256
`7762C11773565097FA708A731FED7D7E293E14C48D2056446A27249072F79096`
was checked in synthetic Android user 10 through the normal vault Sync action.
The system font scale was read back as `2.0`. Changing font scale initially
returned the app to its locked screen; the synthetic vault was unlocked again
before navigating to the final Sync check.

The signed-out portrait screen exposed its heading, explanation, sign-in message,
`Open account` and `Back to vault`. Both buttons were 173 pixels high, about
65.9dp at the emulator's 420dpi density, with their text bounds contained inside
the button bounds. In landscape, the Back button was initially partly below the
visible scroll area. Native Tab focus moved first to Open account, then to Back
to vault and scrolled the latter fully into view: `[63,844][2337,1017]`, with its
label at `[985,880][1414,980]`. Enter activated Back to vault; native inspection
then found `Your vault` and no Sync heading.

The original font scale `1.0`, user rotation `0` and accelerometer rotation `1`
were restored and read back. No account sign-in, network sync or record change
was performed. This covers the signed-out Sync state and measured geometry,
not visual rendering, TalkBack speech, authenticated Sync states, or complete
inset and accessibility coverage on every screen. Authenticator and device
screens require a signed-in account and remain outside this check.

### Authenticated-screen fixture handoff

On 2026-09-30, the signed-in Supabase dashboard for project
`xszvmjziukcjsjatasst` exposed Authentication > Users > Create a new user.
The email and password fields were empty, Auto confirm user was checked, and
the form stated that no confirmation email would be sent. No user was created
and no credentials were entered by the agent. The browser-control policy
requires the user to enter and submit new authentication credentials; the
prepared form was left open for that handoff. Native authenticated Sync,
authenticator and device-screen checks remain pending fixture creation and
successful native sign-in. This dashboard observation is not evidence that
those app screens or account flows pass.

## Native keyboard access to the note Update action

On 2026-09-30, in synthetic Android user 10 on the API 35 emulator, native Tab
moved from Reveal to Edit and Enter opened the existing note editor. Subsequent
Tab presses focused Delete, Update secure note and Cancel edit. The Update
button scrolled fully into view at `[108,2146][972,2274]`, a height of 128 pixels
(about 48.8dp at 420dpi). Update was not activated. Enter on Cancel edit closed
the editor: Edit secure note and Cancel edit were absent, Add login was present,
and Save changes was absent. No record or Android preference was changed.

This verifies keyboard reachability of Update and a clean cancellation. The
observed forward path skipped title, Note body, Folder and Tags, although all
four native inputs were enabled and reported focusable in the Update-state
hierarchy. Full keyboard access to the editor fields therefore remains
unproved and needs investigation; this check does not close that requirement.

### Directional entry and field-to-field navigation

A follow-up on 2026-09-30 reproduced Shift+Tab from Update secure note going
directly to Delete. From Delete, the native Down key focused the title input.
Tab then focused Note body; the title was still `Task24SyntheticNote`. Further
Tab presses focused Folder, Tags, Favorite record, Saved, Enable password
autofill and Change master password. Update secure note and Cancel edit were
skipped on this path. No input text was entered and no update or save action
was activated.

The four text fields are therefore keyboard-reachable through directional entry,
but their Tab order relative to switches and buttons remains inconsistent.
The matching React Native
[0.86.3 TextInput implementation](https://github.com/facebook/react-native/blob/v0.86.3/packages/react-native/Libraries/Components/TextInput/TextInput.js)
defaults focusable to true; a missing explicit focusable prop is not established
as the cause. No speculative source change was made. Backgrounding through
Android Settings and returning to the app ended the check with Vault locked,
the editor absent and the synthetic body absent from the native hierarchy.
No Android preference was changed. At this point, root cause and a verified
correction were still open; this evidence did not establish complete
external-keyboard navigation.

### Preserved editor hierarchy fixes forward Tab order

Native activity inspection showed the editor panel and its inputs, switch and
buttons all at the same hierarchy depth: the panel occupied the full editor
rectangle, while its controls were siblings rather than native descendants.
Android's [focus sorter](https://github.com/aosp-mirror/platform_frameworks_base/blob/master/core/java/android/view/FocusFinder.java)
groups overlapping child rectangles into rows and sorts those rows horizontally.
This made flattening a plausible cause of the observed ordering. The editor
panel now has `collapsable={false}`, preserving its native hierarchy as described
in the [React Native View documentation](https://reactnative.dev/docs/view#collapsable).

On 2026-09-30, the offline production build exited successfully. The resulting
APK had SHA-256
`DF6ABA95374AF4ED8916A84DE6A02D0EB67513A691B29DCE4CE636B4B692DE72`
and updated the existing app only in synthetic Android user 10. After unlocking,
native keyboard navigation opened Edit. Forward Tab then focused Delete, title,
Note body, Favorite record, Folder, Tags, Update secure note and Cancel edit in
that order, scrolling each editor control fully into view. Enter on Cancel
closed the editor; Edit secure note and Save changes were absent. No input text,
record or Android preference was changed.

This verifies the correction for the reproduced forward note-editor path on
the API 35 emulator. Other forms, themes, large fonts and physical phones remain
outside this regression check.

The reverse regression was checked separately in the same updated app. An
initial setup key burst reached Tags rather than the intended Cancel control;
the check was retargeted from freshly observed Update secure note. Shift+Tab
then focused Tags, Folder, Favorite record, Note body, title and Delete in that
order. Each focus was inspected after the key event, and the four inputs were
fully within the viewport. This corrects the earlier Update-to-Delete skip;
Cancel-to-Update was not included in this reverse check. No text was entered
and no update or save action was activated. The app was backgrounded through
Android Settings to end the check without changing preferences.

## Backup keyboard access at 200% landscape fonts

On 2026-09-30, the corrected production APK documented below was checked in
synthetic Android user 10 with font scale read back as `2.0`. The native hierarchy
reported rotation `1`, root bounds `[0,0][2400,1080]` and scroll viewport
`[0,63][2400,1017]`. Initial swipes over the password fields stopped before the
backup panel; scrolling from the outer form margin reached the backup input.

The empty Backup master password field reported masking and measured 169px high.
Tab reached Choose backup, which scrolled fully into the viewport at
`[468,849][1932,1017]`. Shift+Tab returned to the backup password field, then
Export backup. Both actions measured 168px high, exceeding 48dp at the emulator's
2.625px/dp density. All observed focused controls were inside the scroll viewport.
Native captures are retained locally as
`.codex/task24-ui/task24-backup-large-{initial,forward,reverse-password,reverse-export}.xml`.

No backup password was entered, no backup action was activated, and no vault
record was changed. Font scale, rotation and automatic rotation were restored
and read back as `1.0`, `0` and `1`; the app was backgrounded through Android
Settings. This verifies the focused large-font landscape keyboard path and
measured targets, not visual styling, TalkBack, file selection, export or restore.
The broad Task 24 acceptance boxes remain open.

## Backup form keyboard-order regression

On 2026-09-30, the original backup panel in synthetic Android user 10 skipped
Choose backup when Tab was pressed from the empty Backup master password field,
moving focus to Lock vault. The backup panel now has `collapsable={false}` to
preserve its native hierarchy, matching the verified editor and password-change
panel corrections. The offline release build exited successfully. Its APK had
SHA-256 `47A93E829BCC74206A1EBE60C67FAA652189A332C956FB14813608B3BB94C6E6`
and was successfully installed only in the existing synthetic Android user 10.

In the updated app, the empty Backup master password field reported
`password="true"`. Tab reached Choose backup; Shift+Tab returned to Backup master
password, and another Shift+Tab reached Export backup. All three focused controls
were fully inside the portrait viewport. Native hierarchy captures are retained
locally as `.codex/task24-ui/task24-backup-fork-{initial,forward,reverse-password,reverse-export}.xml`.
No backup password was entered, no backup action was activated, and no vault
record was changed. The app was backgrounded through Android Settings afterward.
This verifies the reproduced keyboard-order correction in normal portrait mode;
large fonts, TalkBack, file selection, export and restore remain outside this
focused regression. No broad Task 24 checklist item is closed by this check.

## Empty record form native validation state

On 2026-09-30, the production app in synthetic Android user 10 was unlocked
with its existing synthetic vault. The original `Task24SyntheticNote` was visible
and no Unsaved indicator was present. Without entering record data, Add login was
activated once from the empty form. Native feedback showed `invalid title` at
`[108,1214][974,1265]`, fully within the portrait viewport. The vault still showed
Saved and no Unsaved indicator. After scrolling back, the original note remained
visible and the title input still showed its empty-field `title` placeholder.

Scoped source inspection confirmed `createEntry` validates the input before
`addEntry` changes the payload, dirty flag or revision. The form catches the
validation error and renders the existing alert component. No record was added,
updated, deleted or saved during this check. The app was backgrounded through
Android Settings afterward. Native captures are retained locally as
`.codex/task24-ui/task24-record-error-{before,ready,result,preserved}.xml`.

This verifies the observed empty-form rejection, visible error and preserved
saved state, not other invalid fields, theme styling, TalkBack announcement,
successful record submission or complete error-state coverage. The broad Task 24
state-coverage gate remains open.

## Signed-out Account offline loading and error states

On 2026-09-30, the production app in synthetic Android user 10 was checked
without signing in or unlocking the vault. Original emulator Wi-Fi and mobile
data settings both read `1`. Both were temporarily disabled; native connectivity
reported `Active default network: none` before submission and during the request.
Disposable input `task24-offline-error@example.invalid` and
`OfflineUiSynthetic9` enabled Sign in. The account password input reported
masking. Create account was not activated.

After activating Sign in offline, a native capture observed `Updating account`.
A later capture observed the generic error `Unable to sign in. Check your account
email and password.` at `[63,1312][1017,1418]`, fully within the portrait viewport.
The password field then showed its empty-field placeholder and remained masked;
Sign in and Create account were disabled, and the loading indicator was absent.
The error is rendered by the existing Account source with `accessibilityRole="alert"`;
this check does not establish its TalkBack announcement.

Back to vault returned to the observed locked vault before connectivity was
restored. Wi-Fi and mobile data settings both read back as `1`, and the app was
backgrounded through Android Settings. No account was created or successfully
authenticated, and no vault record was changed. Native captures are retained as
`.codex/task24-ui/task24-account-offline-{form,ready,result,error,cleanup}.xml`.
This verifies the observed offline loading/error transition, password clearing
and disabled actions, not server authentication, theme styling, other error
causes or speech completion. The broad Task 24 state-coverage gate remains open.

## Backup TalkBack diagnostic setup remains unverified

On 2026-09-30, a focused backup TalkBack check was attempted in synthetic Android
user 10. Initial batched preference navigation did not reach the intended page;
fresh native captures after each transition reached Developer settings and
confirmed the original log output level `ERROR`. The verbose logging confirmation
had been cancelled before synthetic vault credential entry. Verbose logging was
never enabled, and the TalkBack service was never activated during this attempt.

Returning from TalkBack preferences to the vault showed `Vault locked`, captured
locally in `.codex/task24-ui/task24-backup-talkback-handoff-locked.xml`. Opening
the diagnostic settings after unlocking therefore prevents this setup from
testing unlocked backup controls without another credential entry after enabling
logging. No such credential entry was performed. No backup action was activated
and no vault record was changed.

Final accessibility settings read back as enabled `0`, enabled services `null`
and touch exploration `0`; the last observed TalkBack log level was `ERROR`.
The app was backgrounded through Android Settings. This is a diagnostic setup
limitation, not evidence of a backup accessibility defect or successful speech.
Backup announcements, completion callbacks and TalkBack navigation remain open.

## Focused snapshot API suite

On 2026-09-30, `npm test -- --runTestsByPath src/vault/snapshot-api.test.ts
--runInBand --verbose` passed with exit code `0`: 1 suite and 4 tests. Coverage
includes denying sync before MFA, denying revoked sessions before ciphertext
read/upload, opaque-byte and revision round trips through two synthetic clients,
and malformed framing/metadata rejection before returning a snapshot.

This is controlled snapshot API evidence for Tasks 19 and 23. It does not prove
native two-client Android behavior, live provider interaction, physical-device
network handling, conflict UI or a complete sync walkthrough.

## Focused account-devices suite

On 2026-09-30, `npm test -- --runTestsByPath src/vault/account-devices.test.ts
--runInBand --verbose` passed with exit code `0`: 1 suite and 4 tests. Coverage
includes listing only server-provided device metadata without an owner parameter,
cancelling requests after account change, generic MFA/revocation denial
handling, and rejection of duplicate sessions, ambiguous current devices and
invalid activity metadata.

This is controlled account-device boundary evidence for Tasks 21, 22 and 24. It
does not prove native device layout, live provider behavior, physical-device
storage or a complete signed-in walkthrough.

## Focused security-dashboard suite

On 2026-09-30, `npm test -- --runTestsByPath src/vault/security-dashboard.test.js
--runInBand --verbose` passed with exit code `0`: 1 suite and 2 tests. Coverage
includes exact risk counts, edit routing, warning refresh, removal of dashboard
data on lock and loading/empty states that do not imply unchecked passwords are
safe.

This is controlled security-dashboard state evidence for Tasks 10 and 24. It
does not prove native rendering, live breach-service behavior, physical-device
privacy or complete accessibility.

## Focused autofill exposure suite

On 2026-09-30, `npm test -- --runTestsByPath src/vault/autofill.test.ts
--runInBand --verbose` passed with exit code `0`: 1 suite and 4 tests. Coverage
includes excluding secure notes and empty credential passwords, exporting only
required login fields, preserving empty usernames for password-only logins and
avoiding false email-field detection for arbitrary text inputs.

This is deterministic autofill exposure evidence for Tasks 10 and 24. It does
not prove native autofill service behavior, physical-device privacy, keyboard
rendering or complete accessibility.

## Focused pwned-password range suite

On 2026-09-30, `npm test -- --runTestsByPath src/vault/pwned-passwords.test.ts
--runInBand --verbose` passed with exit code `0`: 1 suite and 3 tests. Coverage
includes sending only a five-character hash prefix with padding, local suffix
comparison, padded zero-count misses, malformed/failed responses, no requests
for empty or cancelled checks and timeout handling.

This is deterministic k-anonymity client evidence for Task 10. It does not
prove live service availability, native privacy rendering, physical-device
network behavior or complete security-dashboard accessibility.

## Focused password-strength suite

On 2026-09-30, `npm test -- --runTestsByPath src/vault/password-strength.test.ts
--runInBand --verbose` passed with exit code `0`: 1 suite and 2 tests. Coverage
includes common, repeated and keyboard-password recognition with actionable
feedback, analysis of only non-empty credential passwords and no results after
the vault locks.

This is deterministic local strength-analysis evidence for Tasks 10 and 24. It
does not prove native dashboard rendering, physical-device privacy, live breach
service behavior or complete accessibility coverage.

## Focused password-generator suite

On 2026-09-30, `npm test -- --runTestsByPath src/vault/password-generator.test.ts
--runInBand --verbose` passed with exit code `0`: 1 suite and 4 tests. Coverage
includes default and selected character groups, invalid length/empty-group
rejection, retries when a required group is missing and rejection of biased
random-byte mappings.

This is deterministic local password-generation evidence for Tasks 2 and 24.
It does not prove native generator UI, physical-device randomness, entropy
source health or complete accessibility coverage.

## Focused password-analysis suite

On 2026-09-30, `npm test -- --runTestsByPath src/vault/password-analysis.test.ts
--runInBand --verbose` passed with exit code `0`: 1 suite and 3 tests. Coverage
includes exact non-empty password-reuse grouping, separate affected-credential
counts, exclusion of notes, comparison without normalization, edit/delete
updates and no analysis data outside an unlocked session.

This is deterministic local password-analysis evidence for Tasks 10 and 24. It
does not prove native dashboard rendering, live breach checks, physical-device
privacy or complete accessibility coverage.

## Focused breach-check suite

On 2026-09-30, `npm test -- --runTestsByPath src/vault/breach-checks.test.js
--runInBand --verbose` passed with exit code `0`: 1 suite and 2 tests. Coverage
includes explicit confirmation before a breach check, masked results with edit
navigation, and rejection of stale responses after password edits or vault
locking.

This is controlled password-risk UI evidence for Tasks 10 and 24. It does not
prove live breach-service behavior, native rendering, physical-device privacy,
or a complete security-dashboard walkthrough.

## Focused account-operation serialization suite

On 2026-09-30, `npm test -- --runTestsByPath src/vault/account-operation.test.ts
--runInBand --verbose` passed with exit code `0`: 1 suite and 1 test. It verifies
MFA completion and sign-out serialization so a late response cannot restore
credentials after the account has signed out.

This is controlled account-operation evidence for Tasks 21, 22 and 24. It does
not prove native timing, live provider behavior, physical-device storage or a
complete signed-in walkthrough.

## Focused session-context suite

On 2026-09-30, `npm test -- --runTestsByPath src/vault/session-context.test.js
--runInBand --verbose` passed with exit code `0`: 1 suite and 3 tests. Coverage
includes idle-expiry reset on keyboard focus, reset while typing followed by
locking after inactivity, and retention of a selected encrypted backup through
concealment and a failed restore.

This is controlled React Native session-context evidence for Tasks 5, 10 and
24. It does not prove native process death, physical-device timers, file-picker
behavior, bridge interoperability or a complete Android walkthrough.

## Focused account-client storage suite

On 2026-09-30, `npm test -- --runTestsByPath src/vault/account-client.test.ts
--runInBand --verbose` passed with exit code `0`: 1 suite and 2 tests. Coverage
includes platform secure-storage use without a plaintext fallback and clearing
every session credential even when one deletion fails.

This is controlled account-storage evidence for Tasks 21 and 24. It does not
prove native secure-storage behavior on a physical device, live provider
authentication, account recovery or Android UI walkthroughs.

## Focused persisted-schema suite

On 2026-09-30, `npm test -- --runTestsByPath src/vault/schema.test.ts
--runInBand --verbose` passed with exit code `0`: 1 suite and 4 tests. Coverage
includes v1 empty-vault compatibility, duplicate-key rejection before schema
validation, excessive nesting and oversized-field rejection, and invalid
settings/timestamp rejection.

This is deterministic persisted-payload evidence for Tasks 2 and 10. It does
not prove native storage behavior, physical-device recovery, bridge
interoperability, live sync or complete UI validation.

## Focused record-validation suite

On 2026-09-30, `npm test -- --runTestsByPath src/vault/records.test.ts
--runInBand --verbose` passed with exit code `0`: 1 suite and 7 tests. Coverage
includes bounded secure notes, local search, label normalization and assignment
editing, old-record empty-label compatibility, malformed encrypted-label
rejection, secret-text preservation, stable ordering, deletion and invalid-input
rejection.

This is deterministic record-integrity evidence for Tasks 2 and 10. It does not
prove native editor rendering, physical-device behavior, backup file selection,
live sync or complete UI accessibility.

## Focused legacy-envelope suite

On 2026-09-30, `npm test -- --runTestsByPath src/vault/envelope.test.ts
--runInBand --verbose` passed with exit code `0`: 1 suite and 4 tests. Coverage
includes fixed v1 header round trips, changed magic-byte rejection, invalid
iteration/ciphertext bounds and rejection of truncated or trailing envelopes.

This is deterministic backward-compatible envelope evidence for Task 2. It does
not prove native bridge interoperability, physical-device performance, live
sync or production signing.

## Focused v2 envelope suite

On 2026-09-30, `npm test -- --runTestsByPath src/vault/envelope-v2.test.ts
--runInBand --verbose` passed with exit code `0`: 1 suite and 3 tests. Coverage
includes exact fixed-header and length round trips, malformed-data rejection
before key derivation and distinct exact AAD byte-range binding for key-wrap and
payload authentication.

This is deterministic envelope-format evidence for Task 2. It does not prove
native bridge interoperability, physical-device performance, live sync or
production signing.

## Focused file-store recovery suite

On 2026-09-30, `npm test -- --runTestsByPath src/vault/file-store.test.ts
--runInBand --verbose` passed with exit code `0`: 1 suite and 3 tests. Coverage
includes serialized commits, refusal to replace an existing file during create,
continued use after a failed commit and recovery of the serialized previous
generation.

This is deterministic storage-layer evidence for Tasks 2, 5 and 10. It does not
prove Android AtomicFile behavior, physical storage failures, process death,
backup file-picker interaction or a real-device restore walkthrough.

## Focused lifecycle-lock suite

On 2026-09-30, `npm test -- --runTestsByPath src/vault/lifecycle.test.ts
--runInBand --verbose` passed with exit code `0`: 1 suite and 4 tests. Coverage
includes concealment during transient inactive state, locking on background and
idle expiry, touch-based idle reset and reveal denial after expiry following a
configuration pause.

This is deterministic lifecycle evidence for Tasks 5 and 24. It does not prove
native process death, screen-off behavior, stale callbacks across Android
activities, multi-window behavior, physical-device timing or complete UI
screen-lock coverage.

## Focused screen-protection suite

On 2026-09-30, `npm test -- --runTestsByPath src/ui/screen-protection.test.js
--runInBand --verbose` passed with exit code `0`: 1 suite and 3 tests. Coverage
checks screen-capture protection for the actual vault package, the separately
identified native demo package and the older native module.

This is source-level protection evidence for Tasks 24 and 25. It does not prove
installed Android window flags, recent-apps preview behavior on an OEM device,
recording-transition behavior, demo installation approval or physical-device
screen protection.

## Focused account API contract suite

On 2026-09-30, `npm test -- --runTestsByPath src/vault/account-api.test.ts
--runInBand --verbose` passed with exit code `0`: 1 suite and 1 test. It verifies
the production Supabase client request contract and native credential storage
across restart and sign-out boundaries.

This is controlled API-boundary evidence for Task 21. It does not prove a live
provider sign-in, native account UI, MFA, physical-device storage or a
successful authenticated Android walkthrough.

## Focused account-screen suite

On 2026-09-30, `npm test -- --runTestsByPath src/vault/account-screen.test.js
--runInBand --verbose` passed with exit code `0`: 1 suite and 2 tests. Coverage
includes a separate masked account password, clearing it when sign-in starts,
disabled actions for incomplete credentials, busy-state exposure and the
transition to enabled authentication actions.

This is controlled account-screen evidence for Tasks 21 and 24. It does not
prove native typography, insets, TalkBack, live provider sign-in, MFA or a
physical-device walkthrough.

## Focused device-management screen suite

On 2026-09-30, `npm test -- --runTestsByPath src/vault/devices-screen.test.js
--runInBand --verbose` passed with exit code `0`: 1 suite and 5 tests. Coverage
includes discarding stale responses after account change, locking and clearing
credentials on detected revocation, explicit selected-session confirmation,
password/code clearing before sign-out, cancellation after account change and
current-device revocation state clearing.

This is controlled device-screen evidence for Tasks 21, 22 and 24. It does not
prove native layout, TalkBack, live provider interaction, physical-device
behavior or a complete signed-in walkthrough.

## Focused authenticator-screen suite

On 2026-09-30, `npm test -- --runTestsByPath src/vault/mfa-screen.test.js
--runInBand --verbose` passed with exit code `0`: 1 suite and 5 tests. Coverage
includes explicit removal confirmation, safe factor replacement, clearing of
password/code/setup secret, five-minute confirmation expiry and disposal of a
delayed enrollment secret when the vault locks.

This is controlled authenticator-screen evidence for Tasks 21 and 24. It does
not prove native layout, TalkBack announcements, physical authenticator use,
live provider MFA or a complete signed-in walkthrough.

## Focused sync-screen suite

On 2026-09-30, `npm test -- --runTestsByPath src/vault/sync-screen.test.js
--runInBand --verbose` passed with exit code `0`: 1 suite and 7 tests. Coverage
includes MFA guidance after sync denial, vault lock/sign-out on server revocation,
inspection and explicit consent before remote replacement, offline retry without
local-byte changes, concurrent-version preservation, failed remote
authentication, and cancellation of in-flight download/consent after locking.

This is controlled sync-screen evidence for Tasks 19 and 23. It does not prove
native sync UI, live two-client Android behavior, physical-device network
handling, MFA provider interaction or the complete conflict walkthrough.

## Focused device-revocation suite

On 2026-09-30, `npm test -- --runTestsByPath src/vault/device-revocation.test.ts
--runInBand --verbose` passed with exit code `0`: 1 suite and 6 tests. Coverage
includes rejecting failed password/MFA confirmation without session mutation,
selected-session and scope requests after reauthentication, preservation of the
newly authenticated session during other-session revocation, expired
reauthentication rejection, current-device lock and credential clearing, and
credential clearing when local SDK sign-out fails after confirmed revocation.

This is controlled device-session policy evidence for Tasks 21 and 22. It does
not prove native device screens, live provider interaction, physical-device
behavior, or a real two-client Android vault walkthrough.

## Focused MFA security suite

On 2026-09-30, `npm test -- --runTestsByPath src/vault/account-mfa.test.ts
--runInBand --verbose` passed with exit code `0`: 1 suite and 9 tests. Coverage
includes AAL1 removal denial, safe factor replacement, preservation during
reauthentication expiry, interrupted enrollment cleanup, fresh primary
authentication, server AAL2 verification and rejection of failed, expired or
rate-limited MFA challenges.

This is controlled MFA policy evidence for Task 21. It does not prove native
authenticator/device screens, physical authenticators, real provider MFA
interaction, account recovery or Android vault-unlock behavior.

## Focused account-session suite

On 2026-09-30, `npm test -- --runTestsByPath src/vault/account-context.test.js
--runInBand` passed with exit code `0`: 1 suite and 4 tests. Coverage includes
credential-only account requests that never unlock the vault, restart validation
of a saved account, expired-session clearing, confirmation handling, generic
error redaction and preservation of vault keys during account operations.

This is controlled account-context evidence for session isolation and recovery.
It does not prove a successful native sign-in, MFA walkthrough, device screen,
real provider credentials or physical-device behavior.

## Focused v2 crypto suite

On 2026-09-30, `npm test -- --runTestsByPath src/vault/crypto-v2.test.ts
--runInBand` passed with exit code `0`: 1 suite and 14 tests. Coverage includes
real Argon2id/AES-GCM opening, secure-note and label round trips, exact
non-ASCII password bytes, authenticated-byte mutation rejection at multiple
offsets, malformed/oversized header rejection before KDF work, fresh payload
nonces and same-key password rewrapping.

This is deterministic v2 envelope evidence for the crypto and migration gates.
It does not prove Android Argon2/native AES bridge interoperability, physical
device performance, production signing or the full live sync walkthrough.

## Focused clipboard expiry suite

On 2026-09-30, `npm test -- --runTestsByPath src/vault/clipboard.test.ts
--runInBand` passed with exit code `0`: 1 suite and 3 tests. The controller
tests cover timed clearing, cancellation of an older expiry when content is
hidden or replaced, and retrying an expired copy after foreground return.

This is deterministic controller evidence for the clipboard security behavior.
It does not prove Android API 29/API 33 preview rendering, newer-clip handling
by the platform clipboard, background paste behavior, process death or a
physical-device walkthrough. Those Task 12 and release gates remain open.

## Focused vault-session recovery suite

On 2026-09-30, `npm test -- --runTestsByPath src/vault/session.test.ts
--runInBand` passed with exit code `0`: 1 suite and 32 tests. The suite covers
authenticated two-session sync, preservation on changed or unauthenticated
remote data, lock/abort races, wrong-password and corrupt-vault rejection,
save/readback failures, dirty-state preservation, password-change rekey and
readback failures, lock during rekey, authenticated backup restore and preview,
failed backup authentication/replacement, and copy-only export behavior.

This is strong deterministic session-layer evidence for Tasks 5, 10 and 19,
but it is not native Android UI or physical-device evidence. It does not prove
the complete lifecycle matrix, native bridge interoperability, real two-client
Android walkthrough, external file-picker restore or production signing.

## Current TypeScript and configuration checks

On 2026-09-30, `npm run typecheck --silent` completed with exit code `0`, and
`node scripts/verify-config.mjs` completed with `Expo security config okay`.
Together these checks cover current TypeScript consistency and the repository
configuration verifier. They do not replace native runtime, physical-device,
production-signing, signed-in or backup/restore verification.

## Current configuration verifier

On 2026-09-30, `node scripts/verify-config.mjs` completed successfully with
`Expo security config okay`. This verifies the repository's configured Android
package, orientation and screen-protection settings covered by that script. It
does not replace merged-manifest inspection, native screen-protection checks,
physical-device testing, production signing or the remaining Task 25 release
walkthrough.

## Tracked-source secret and signing-key scan

On 2026-09-30, a tracked-file scan searched source and configuration for service
role keys, `sb_secret` values, private-key PEM blocks, signing-key filenames and
private credential files. No release key or private-key file is tracked. The only
token-shaped matches were explicitly synthetic test fixtures and variable names
in controlled verification scripts; no live provider credential was found in the
tracked source. The repository ignore rules cover the supported signing-key
extensions.

This is a repository-hygiene check, not proof that runtime logs, untracked local
files or external systems contain no secrets. It confirms the current tree does
not publish a signing key or service-role credential. Production signing and
external credential-handling gates remain separate and open.

## Release signing configuration audit

The current `android/app/build.gradle` assigns the release build type to
`signingConfigs.debug` and contains only the standard `debug.keystore` values.
The build explicitly warns that a production keystore must be generated. The
repository ignore rules exclude `.jks`, `.p8`, `.p12`, `.key` and mobile
provisioning files, and a tracked-file search found no release key artifact.
README and the Task 25 checklist likewise state that release signing remains
required. This is consistent with the current APK's `CN=Android Debug` signer.

The audit confirms no signing secret is committed and clearly identifies the
remaining action: configure a user-approved production keystore outside the
repository, then rebuild and verify provenance. It does not authorize or create
that key, and Task 25's approved-signing gate remains open.

## Current release artifact manifest and signing check

For the rebuilt APK above, `apksigner verify --verbose` reported v2 signature
verification `true`, one signer, and v1/v3/v4/SourceStamp verification `false`.
`aapt dump badging` reported package
`com.yoyodev.personalpasswordapp`, version `1.1.1`/code `2`, compile/target API
36, and permissions limited to the documented network, vibration, media-image,
screen-capture-detection, biometric and app-private receiver entries. It did not
report an `application-debuggable` flag. The manifest source continues to declare
`android:allowBackup="false"` and the secure backup rule resources.

This confirms the current artifact's expected identity, v2 signing and backup
metadata. It does not establish approved production signing: the single signer
is the existing Android debug certificate. It also does not prove OEM backup
behavior, screen-capture protection on a physical device or publication. Those
Task 25 and release gates remain open.

## Current release artifact rebuild

On 2026-09-30, the current source rebuilt the release APK with the cached
Android/Gradle toolchain in offline mode. The build exited successfully and
produced `android/app/build/outputs/apk/release/app-release.apk`, 101,971,541
bytes, with SHA-256
`47A93E829BCC74206A1EBE60C67FAA652189A332C956FB14813608B3BB94C6E6`.
This matches the artifact installed in synthetic Android user 10 for the latest
native checks. The build did not download dependencies or install another APK.
It verifies current-source release assembly and artifact identity only; it does
not prove approved production signing, reproducibility across a clean machine,
physical-device behavior or publication. The APK remains Android debug-signed,
and the Task 25 signing and release gates remain open.

## Native multi-window entry remains unverified

On 2026-09-30, the API 35 emulator reported `true` for both
`am supports-multiwindow` and `am supports-split-screen-multi-window`. Launching
the production activity with `--windowingMode 3` did not establish split-screen:
the native hierarchy retained root bounds `[0,0][1080,2400]`, and activity-stack
output reported fullscreen window configuration. The vault remained locked.

The synthetic user-10 `user_setup_complete` setting was temporarily changed
from `0` to `1` to try the native recent-apps entry. An overview capture contained
a task card and icon, but activating the observed icon returned to the locked
app without exposing a split-screen menu. One corrected attempt with separate
transition and settled captures likewise did not expose a split-screen control.
The setting was restored and read back as `0`; the app was backgrounded through
Android Settings. No vault credential, record or backup action was entered or
changed during this attempt.

Local native captures are retained as
`.codex/task24-ui/task24-multiwindow-{launch,recents,menu,recents-reentry,recents-settled}.xml`.
This records an unsuccessful test-entry setup, not an app multi-window failure
or a passing resize check. A working native split-screen entry is still needed
before layout, focus, locking and state continuity can be measured. Task 5
multi-window and the broader Task 24 layout gates remain open.

## Native master-password confirmation failure and recovery

On 2026-09-30, the production app in synthetic Android user 10 was checked
against its existing synthetic vault. The current master password, a proposed
new password and an intentionally different confirmation were entered into the
password-change form. Native inputs reported masking; character counts were
20, 19 and 25 respectively, confirming different new/confirmation values before
submission. TalkBack and verbose diagnostics remained disabled.

Activating Change master password once displayed `master passwords do not match`
at `[52,352][1027,403]`, inside the portrait viewport. All three form inputs then
reported zero characters and remained masked. Saved was still visible. Scoped
source inspection confirmed confirmation validation precedes opening the current
envelope, rewrapping and replacing persisted vault bytes.

After backgrounding and reopening, the locked vault was observed. The original
master password successfully unlocked it again; `Task24SyntheticNote` remained
visible and no Unsaved indicator was present. The app was backgrounded through
Android Settings afterward. No master-password replacement, record mutation,
save or backup action completed. Captures are retained locally as
`.codex/task24-ui/task24-master-mismatch-{current-filled,new-filled,confirm-filled,submit-ready,result,recovery-locked,recovered}.xml`.

This verifies one native pre-write password-change rejection, field clearing and
recovery with the original password. It contributes to Task 10 failure-recovery
and Task 24 error-state evidence; it does not verify wrong-current-password,
storage/commit failure recovery, successful rewrapping, external backup restore,
all themes or TalkBack. Those broader acceptance gates remain open.

## Master-password keyboard access at 200% landscape fonts

On 2026-09-30, the corrected production APK with SHA-256
`47A93E829BCC74206A1EBE60C67FAA652189A332C956FB14813608B3BB94C6E6`
was checked in synthetic Android user 10. Font scale was read back as `2.0`;
the native hierarchy reported rotation `1`, root bounds `[0,0][2400,1080]`
and scroll viewport `[0,63][2400,1017]`. The initial bounded setup scroll stopped
in the record editor; additional margin scrolling reached the password panel.

Tab from Current master password reached New master password, Confirm new master
password and Change master password. Shift+Tab returned through Confirm, New and
Current master password in order. Every observed input was empty and reported
`password="true"`. Focused inputs measured 169–170px high and the action measured
169px, exceeding 48dp at 2.625px/dp. Each focused control scrolled inside the
viewport. Native captures are retained locally as
`.codex/task24-ui/task24-master-large-{initial,new,confirm,action,reverse-confirm,reverse-new,reverse-current}.xml`.

No password-change action was activated, no form password was entered, and no
vault record was changed. Font scale, rotation and automatic rotation were
restored and read back as `1.0`, `0` and `1`; the app was backgrounded through
Android Settings. This verifies the focused large-font landscape keyboard path
and measured targets, not visual styling, TalkBack or password-change execution.
The broad Task 24 acceptance boxes remain open.

## Master-password form keyboard-order regression

On 2026-09-30, the production app in synthetic Android user 10 was checked at
normal portrait settings. The first unlock tap during keyboard dismissal did
not open the vault; activating the settled Unlock control did. The empty Current
master password field was located by scrolling and focused without entering text.
Tab reached New master password, Confirm new master password and Export backup.
The Change master password action was skipped after confirmation. All three
password inputs reported masking. No password-change or backup action was
activated, and no form text was entered.

The password-change panel now has `collapsable={false}`, applying the native
hierarchy correction already verified for the record editor. The offline build
exited successfully. The resulting APK had SHA-256
`C5EBAB5B47BB0B47DE7CD3D17DBC403DE8E2094D7CB776078EE1093F85F68469`
and updated the existing app only in synthetic Android user 10.

In the updated app, Tab from the empty Current master password field reached
New master password, Confirm new master password and Change master password
in order. The password inputs remained masked, and all observed controls were
fully inside the viewport. The action was not activated. The app was backgrounded
through Android Settings, and no display preference was changed. This verifies
the reproduced forward-order correction in normal portrait mode; reverse order,
large fonts, TalkBack and the password-change operation itself remain outside
this focused regression.

## Add login keyboard access at 200% landscape fonts

On 2026-09-30, the existing synthetic vault in Android user 10 was unlocked
without changing its records. Font scale was read back as `2.0`; the native
hierarchy reported landscape rotation `1` and root bounds `[0,0][2400,1080]`.
Native Tab navigation reached the Add login form without activating Edit,
Delete, Reveal or the Create a secure note switch.

Within the form, focus followed title, username, password, Generate password,
url, notes, Favorite record, Folder, Tags and Add login in order. The password
input reported `password="true"`. All focused form controls scrolled fully
inside the viewport. Text inputs were 169–170 pixels high, except multiline
notes at 231 pixels; the Generate and Add actions were 169 pixels high, and
Favorite was 126 pixels high. These meet the 48dp minimum at 420dpi.

No form text was entered and no generation, Add or Save action was activated.
Original font scale `1.0`, rotation `0` and accelerometer rotation `1` were
restored and read back, then the app was backgrounded through Android Settings.
This covers forward keyboard reachability, password masking and measured
geometry for the empty Add login state. It does not prove submission, reverse
order at large fonts, rendered text/focus borders, TalkBack or all form states.

## Empty Account email TalkBack announcement

On 2026-09-30, the installed TalkBack 15.0 service was temporarily enabled in
synthetic Android user 10. Its original diagnostic level was visibly ERROR;
VERBOSE was selected through Developer settings and the diagnostic confirmation.
No email, password or other credential was entered while logging was enabled.
Inspection before enabling the service established that the Account email field
was empty. Speech diagnostics were restricted to TalkBack process `7402`.

Startup first reported that TTS was not ready. After initialization, keyboard
focus reached the locked vault's Account button and Enter opened Account. At
11:23:59.034, TalkBack submitted `Editing. Account email. Edit box` as utterance
`talkback_8`. The speak call returned `0`; its completion callback returned true
at 11:24:02.124. The email label was not duplicated in this announcement, so no
source change was made.

TalkBack was then disabled, its logging level was restored to ERROR through the
observed settings controls, and native readback confirmed accessibility enabled
`0`, enabled services `null` and touch exploration `0`. User 0 was not changed.
The emulator has audio disabled: this verifies the speech request and successful
engine callback for the empty email field, not human listening, password-field
speech, gesture order or complete screen-reader coverage.

## Empty Account keyboard order at 200% landscape fonts

On 2026-09-30, reopening Account in synthetic Android user 10 showed both
inputs empty after the previous local synthetic form test. Sign in and Create
account were disabled. Changing font scale reset navigation to the locked vault;
Account was reopened after that transition. Rotation was applied after font
reconfiguration settled. Font scale was read back as `2.0`, and the native
hierarchy then reported rotation `1` with root bounds `[0,0][2400,1080]`.

Tab focused Account email, Account password and Back to vault in order, skipping
both disabled authentication actions. At Back, Sign in and Create account were
visible and reported `enabled="false"`; their native accessibility nodes still
reported focusable, but actual keyboard traversal skipped them. Shift+Tab
returned to Account password and Account email. Each focused input was 169 pixels
high and fully in view; Back was 174 pixels high. These exceed 48dp at 420dpi.

Keyboard activation of Back returned to Vault locked. No form values were
entered and no authentication action was submitted. Original font scale `1.0`,
rotation `0` and accelerometer rotation `1` were restored and read back. This
checks the empty form's disabled-action traversal and field scrolling at 200%
landscape fonts, including removal of the prior form values on reopening. It
does not prove enabled large-font action order, visual focus rendering, TalkBack,
busy/error/authenticated states or physical-phone behavior.

## Signed-out Account keyboard order

On 2026-09-30, the production app in synthetic Android user 10 was checked at
the restored normal portrait settings. Enter on the locked vault's focused
Account button opened the signed-out form, with Account email focused. Both
authentication buttons were initially disabled. A disposable reserved-domain
email was entered locally; Tab moved to Account password. Entering a synthetic
password enabled Sign in and Create account. The native password input reported
`password="true"`.

From Account password, Tab focused Sign in to account, Create account and Back
to vault in order. Shift+Tab returned through Create account, Sign in to account,
Account password and Account email. All observed controls were inside the
portrait viewport. Neither authentication action was activated: no sign-in,
account creation or confirmation email was requested. Keyboard navigation then
focused Back to vault, and Enter returned to Vault locked with no Account email
input in the native hierarchy.

This verifies the signed-out form's enabled forward/reverse keyboard order,
native password masking and keyboard exit. It does not establish disabled-button
traversal, busy/error/authenticated states, 200% landscape focus order, visible
focus-border rendering or complete TalkBack coverage.

## Corrected editor at 200% fonts in landscape

On 2026-09-30, the updated production APK with SHA-256
`DF6ABA95374AF4ED8916A84DE6A02D0EB67513A691B29DCE4CE636B4B692DE72`
was checked in synthetic Android user 10. Original display values were read as
font scale `1.0`, user rotation `0` and accelerometer rotation `1`. The check used
font scale `2.0`, rotation `1` and accelerometer rotation `0`, all read back
before restoration. The native hierarchy also reported landscape rotation.

The first unlock tap during keyboard dismissal did not open the vault. A settled
inspection found the existing 20-character synthetic input and the Unlock label
at `[429,1648][649,1743]`; tapping the observed control then unlocked the vault.
In landscape, Tab reached Account, Sync encrypted vault, Search records,
Favorites, Reveal and Edit. Enter activated Edit. Its heading was outside the
initial viewport; subsequent focused inputs contained the unchanged synthetic
title and body, establishing that the existing note editor had opened.

Further Tab presses reached Delete, title, Note body, Favorite record, Folder,
Tags, Update secure note and Cancel edit in order. Each focused editor control
was fully inside the viewport. The title, Folder and Tags inputs were 169–170
pixels high; Note body was 231 pixels high; Favorite was 126 pixels high; Update
and Cancel were 169 and 168 pixels high respectively. At 420dpi these controls
meet the 48dp target size. Enter was sent on Cancel; the following viewport
had Folder focused and no visible Cancel action. No update or save action was
activated and no text was entered.

The original display values `1.0`, `0`, `1` were restored and read back, then the
app was backgrounded through Android Settings. This covers native focus order,
keyboard scrolling and measured target geometry for this landscape note-editor
state. It does not establish visual text rendering, TalkBack, reverse traversal
at large fonts, every inset or all other screens and states.

## Native keyboard Reveal and Hide

On 2026-09-30, the existing synthetic note in Android user 10 was checked in
the production app on the API 35 emulator, with process ID `10067`. After
unlocking the synthetic vault, native Tab navigation reached Favorites and then
Reveal. Enter revealed the note; inspection 3.3 seconds later found the synthetic
body, the Hide action and keyboard focus retained on that action, whose content
description had changed to `Hide`.

Enter activated Hide 3.4 seconds after reveal. Inspection at 6.6 seconds found
the masked body and Reveal action, with the synthetic plaintext absent from
the native UI hierarchy. This was before the 15-second automatic reveal timeout,
so it verifies manual keyboard masking rather than timeout masking. No record
or Android preference was changed. This focused check does not establish all
keyboard paths, TalkBack behavior, every theme or physical-phone behavior.

## Master-password TalkBack announcement

On 2026-09-30, the locked vault's visible master-password label and explicit
accessibility label were retained, while the identical input placeholder was
removed. Previously, native TalkBack announced `Editing. Master password.
Master password. Edit box`. The production APK with SHA-256
`7762C11773565097FA708A731FED7D7E293E14C48D2056446A27249072F79096`
was installed in synthetic Android user 10. With native keyboard focus on the
empty field, TalkBack announced `Editing. Master password. Edit box` and the
speech engine reported a successful completion callback. No password was entered
while diagnostic logging was enabled. The one-file TypeScript/JSX parse passed;
the updated APK's package metadata was inspected and it launched natively.

The prior build process handle was unavailable after an app usage interruption,
so its Gradle exit code was not observed. TalkBack's original log level `ERROR`
and user-10 accessibility values `0`, `null`, `0` were restored and read back.
This focused announcement check does not establish full TalkBack coverage.

## Native recent-apps preview protection

On 2026-09-29, the same production APK was checked in synthetic Android user 10.
Its original `user_setup_complete` value was `0`; it was temporarily set to `1`
to enable the installed launcher navigation. The native hierarchy confirmed the
synthetic note body was revealed immediately before entering recent apps with
the standard Android app-switch key.

The captured overview showed a black vault card and visible system overview
controls, without the note body or vault interface. A fresh hierarchy identified
the native launcher `overview_panel`. Android's snapshot metadata for production
task 1000015 named `com.yoyodev.personalpasswordapp/.MainActivity` and reported
`mIsRealSnapshot=false`. The local image is
`.codex/task24-ui/production-recents.png`, SHA-256
`FB39DF252EB59C594E2750FF898C2D7869B9209F9D6F696113E99BA87E23452F`.

The first Back action left the launcher overview visible, so that observation
was not treated as an app return. After explicitly foregrounding the existing
app task, the hierarchy showed `Vault locked`, no `Your vault`, and no synthetic
body text. The process remained PID 20782. Native readback confirmed that
`user_setup_complete` was restored to `0`; user 0 was not changed.

This verifies the observed preview and return behavior on the API-35 emulator.
It does not establish every overview gesture, device implementation, startup
transition or recording mode. The broader Task 24 and release gates remain open.

## Confirmed revealed-note screenshot blocking

The revealed-note case was verified on 2026-09-29 with the same production APK
and synthetic Android user 10. The earlier predicate incorrectly expected the
whole native text node to equal the note body. The rendered node includes a
`Body:` prefix, and the app automatically hides a revealed record after 15
seconds, so the later observation did not establish the initial state.

With the corrected immediate check, the native hierarchy contained the exact
synthetic body within its text node and exposed the `Hide` control. The normal
Android screenshot was captured 3.6 seconds after the Reveal tap. Its SHA-256,
`10BBF7BBD37511E3F1DEA6942335DB149312AB76A970BE9CA73F600D6B3100EC`,
matches the already visually verified black production captures. The process
remained PID 20782. The local artifact is
`.codex/task24-ui/production-revealed-confirmed.png`.

This adds confirmed plaintext-reveal coverage to the earlier locked and masked
capture checks. Recent-apps preview coverage is recorded above. The remaining
startup-transition, recording, physical-phone and complete Task 24 requirements
are still open.

## Production screenshot blocking with a rendering control

On 2026-09-29, production APK SHA-256
`99055B386218FA624CF3A70738A76AD89CC3A901B66C5E37114EA8E0022F34CD`
was checked in synthetic Android user 10 with the normal Android `screencap -p`
command. Native hierarchy inspection confirmed the locked vault screen before
capture. Its app window had `SECURE` set. The resulting 1080×2400 image showed
black app content and the system Back icon, with no vault text or controls.

The same capture command rendered the unchanged, non-secure TalkBack settings
screen normally. This provides a rendering control rather than relying solely
on a black production image. TalkBack and touch exploration remained disabled.

After unlocking, native inspection confirmed `Your vault`, the saved synthetic
note, the same app process PID 20782 and the `SECURE` window flag. The unlocked
capture also hid the app content. Both production images had SHA-256
`10BBF7BBD37511E3F1DEA6942335DB149312AB76A970BE9CA73F600D6B3100EC`.
The settings control image had SHA-256
`F19B01171E1FDEAA76A435E31D59B1C2AD83BC5D6DC479D70F370FDA308B65EE`.
Local scratch artifacts are `.codex/task24-ui/production-secure.png`,
`production-unlocked-secure.png` and `normal-capture-control.png`.

A Reveal tap did not produce a confirmed plaintext-body observation. A fresh
check still found `Reveal` and no synthetic body text, so the unlocked screenshot
is recorded as a masked-record check. The corrected revealed-state check is
recorded above. This earlier attempt did not verify startup transitions, screen recording, recents
previews, other Android versions or physical phones. Production protection was
not disabled or modified. The wider Task 24 and release gates remain open.

## Native TalkBack speech diagnostics on the locked vault

On 2026-09-29, the installed production APK with SHA-256
`99055B386218FA624CF3A70738A76AD89CC3A901B66C5E37114EA8E0022F34CD`
was checked with the installed TalkBack service in synthetic Android user 10.
The native accessibility service was bound, and diagnostics were restricted to
its process, PID 19562. No password or account credential was entered while
verbose logging was enabled.

Startup initially reported that TTS was not ready. Subsequent runtime messages
recorded speech requests and successful completion callbacks for
`Vault locked. Heading`, `Account. Button`, and
`Editing. Master password. Master password. Edit box`. Native keyboard focus
movement produced the control requests. The master-password announcement
contains a repeated label; this is the exact observed output.

`Unlock. Button` was also submitted successfully to the speech engine, but its
completion callback returned false. The reason was not established. This does
not prove successful completion of that announcement. The emulator has audio
disabled, so these diagnostics establish speech-engine requests and reported
callbacks, not a human listening check, complete gesture navigation, or coverage
of unlocked records, error states and every account screen.

TalkBack was disabled after the check. Native readback confirmed the original
user-10 settings: accessibility enabled `0`, enabled services `null`, touch
exploration `0`, and TalkBack log level `ERROR`. User 0 was not changed. The
Task 24 accessibility gate remains open.

## Native typing activity and inactivity verification

On 2026-09-29, production APK SHA-256
`99055B386218FA624CF3A70738A76AD89CC3A901B66C5E37114EA8E0022F34CD`
was installed as the approved app update in synthetic Android user 10. The vault
was unlocked and the search field received one native keyboard character every
40 seconds through 280.9 seconds, without any subsequent focus change.

At 329.3 seconds after initial focus, the vault remained open beyond its original
five-minute deadline. The native hierarchy confirmed that the search field was
still focused and contained all seven typed characters. No further input was
sent. At the final observation, 312.8 seconds after the last character, the vault
was locked. This records the observed state, not the precise native lock time.
The existing focused regression verifies the exact five-minute threshold.

The app process remained PID 20782 throughout both observations. Saved records
were unchanged. This verifies the corrected same-field typing behavior in the
native search field; it does not establish complete keyboard navigation or
accessibility coverage on every screen. Task 24 remains open.

## Typing activity correction

The vault, account, authenticator, device and sync text fields now report native
text changes to the existing session idle controller through a shared input
component. The component forwards the original text-change callback and input
properties; it does not store entered text in the activity context.

A focused provider regression passed with one text change every 40 seconds in
the same field, continuing past the original five-minute deadline. It also
verified that the vault still locks after five minutes without further activity.
The first test attempt selected the composite component's original callback;
the test was corrected to invoke the rendered native input's callback.

The production release build passed. Its APK SHA-256 is
`99055B386218FA624CF3A70738A76AD89CC3A901B66C5E37114EA8E0022F34CD`.
The native timing check for this corrected APK is recorded above.
The keyboard and accessibility gate remains open.

## Native typing does not reset the idle timer

On 2026-09-29, the installed production APK with SHA-256
`F211D92E7498D1033DAD6ED8C5E668A4A31AB0098DA21170F3A50AB6CF872390`
was checked in synthetic Android user 10. The search field received one native
keyboard character every 40 seconds, through 280.7 seconds, without changing
focus. A read-only native hierarchy during the check confirmed that the search
field remained focused and contained four entered characters.

At 327.8 seconds after initial focus, the vault was locked despite the latest
typing event being only about 47 seconds earlier. The app process remained PID
18810. This demonstrates that the existing focus activity handler does not
reset the idle timer for continued typing within one field. No saved record was
changed. Typing activity remains a required correction; this check does not
close the keyboard or accessibility gate.

## Native keyboard Edit and Cancel completion

On the installed protected production APK identified below, the synthetic vault
was unlocked normally. Seven native Tab events reached Edit, whose focus and
label were confirmed before Enter. Three more Tab events then reached Cancel
edit, again confirmed before Enter. The resulting native hierarchy showed
`Add login`, no Cancel edit action and no Vault locked screen.

No record text was changed, and no update, delete or global save action was
activated. This completes the previously interrupted keyboard Edit/Cancel
interaction. It does not establish logical focus order, visible focus-ring
pixels, same-field typing activity or TalkBack behavior; those remain open.

## Timed native keyboard-focus idle verification

The installed production APK SHA-256
`F211D92E7498D1033DAD6ED8C5E668A4A31AB0098DA21170F3A50AB6CF872390`
opened the synthetic vault in user 10. The timed run started at
`2026-09-29T09:26:52.9621518Z`, with process 18810 remaining alive throughout.
At 241.6 seconds, two native Tab events established Account keyboard focus while
the vault remained open. At 323.3 seconds from the initial open snapshot, beyond
the original five-minute idle deadline, `Your vault` was still present.

No further keyboard or touch input was sent. At 323.1 seconds after the focus
events, the native hierarchy showed `Vault locked`. A separate read-only window
inspection during the unlocked interval confirmed SECURE remained enabled.
No record, profile setting or timeout value was changed.

This verifies native keyboard focus extends the observed idle interval and
inactivity still locks the vault. It does not measure the exact lock instant,
verify same-field typing activity, establish logical focus order, or complete
keyboard cancellation and TalkBack checks.

## Keyboard focus and idle activity correction

The session wrapper previously recorded touch activity but had no focus handler.
It now records bubbled focus activity through the same lifecycle controller.
React Native 0.86.3 registers Android focus events with bubbled `onFocus` and
captured `onFocusCapture`, as shown in its
[BaseViewManager source](https://raw.githubusercontent.com/facebook/react-native/v0.86.3/packages/react-native/ReactAndroid/src/main/java/com/facebook/react/uimanager/BaseViewManager.java).

A focused provider regression test failed before the correction because the
focus handler was absent. After the correction it passed: focus at 299 seconds
prevented a lock at the original five-minute deadline; five inactive minutes
after that focus still caused exactly one lock. This uses the actual lifecycle
controller with a fake clock and session dependency. It does not prove Android
event delivery, same-field typing activity or the cause of the prior native lock.

The production offline release build passed, and its packaged identity was
verified before updating the existing user-10 installation. APK SHA-256:
`F211D92E7498D1033DAD6ED8C5E668A4A31AB0098DA21170F3A50AB6CF872390`.
Native timed keyboard verification remains open.

## Native vault keyboard navigation

On the protected production APK identified below, native Tab events reached
Account, Sync encrypted vault, Search records, Favorites, Reveal and Edit. Edit
had native keyboard focus before Enter opened the existing note's editor. Further
Tabs reached Delete, Update secure note, Cancel edit, Title, Note body, Folder,
Tags, Favorite record, Saved, Enable password autofill, Change master password
and Current master password. No delete, update, autofill or password-change
action was activated, and no text was changed. This is the observed focus order;
it does not establish a satisfactory logical order or a visible focus ring.

Nine supported Shift+Tab chords were then sent to reverse the sequence. The
result was a locked vault with Account focused, so Cancel edit was not activated.
Artifact timestamps show 71 seconds between the final forward-focus snapshot and
the reverse snapshot, and 289 seconds from the initial walkthrough snapshot.
The source default idle setting is five minutes, but the timer's actual deadline
and lock cause were not captured. A targeted check of keyboard activity and idle
locking is still needed. Keyboard cancellation and the broader keyboard gate are
not complete. The app remains locked; no saved record was modified.

## Native background process-death check

On the protected production APK SHA-256
`FFAC9BF1BCE8AAF0DC75068B726F5110D7C1CD2FA6B3489341ABD2548A7A588B`, user 10
opened the existing synthetic saved note. The first keyboard activation/snapshot
did not establish an open vault before Home. One targeted interaction retry used
fresh native Unlock bounds and confirmed `Your vault`, the saved status and note.

With the profile setup flag temporarily 1, the launcher hierarchy was confirmed
before `am kill --user 10 com.yoyodev.personalpasswordapp`. Process 17347 then
disappeared from Android's process listing. Relaunch created PID 17814 and showed
`Vault locked`, no note and a cleared master-password input. A normal unlock in
that new process recovered the existing note, `All changes saved` and its masked
body. No record was modified. The original profile setup flag was restored to 0
and read back.

This verifies background process death, locked startup and committed-note
persistence for this run. It does not verify interruption during a commit, stale
callbacks across process death, previous-file recovery or the full Task 5 gate.

## Native saved-note controls at 200% text

Changing user-10 text scale from 1.0 to 2.0 left the vault locked. A normal unlock
opened the existing synthetic vault. A native swipe reached its saved secure note
and masked body in the portrait viewport `[0,63][1080,2274]`. Reveal, Edit and
Delete bounds were `[108,767][415,935]`, `[437,767][654,935]` and
`[674,767][972,935]`; each button was 64dp high at 420dpi, with its label bounds
inside the button. All three were fully within the viewport.

Rotating that scrolled view to landscape retained the note and masked body in
`[0,63][2400,1017]`. The corresponding action bounds were
`[468,498][775,666]`, `[797,498][1014,666]` and `[1034,498][1332,666]`, again fully
within the viewport with contained labels. No reveal/edit/delete was triggered.
This establishes native geometry and scroll reachability at 200%, not pixel-level
visual clipping or spoken labels.

Text scale returned to 1.0 and user rotation to 0. Automatic rotation initially
read back 0 after cleanup; one targeted restoration read back its original 1.
The app process remained PID 15562. Keyboard, TalkBack and other screen-specific
walkthroughs remain open.

## Native landscape record-control reachability

With the synthetic vault open at text scale 1.0, successive native swipes through
the landscape viewport `[0,63][2400,1017]` reached the saved secure note, its
masked body and Reveal, Edit and Delete controls. The three button bounds were
`[468,569][682,696]`, `[704,569][868,696]` and `[888,569][1097,696]` respectively.
At 420dpi each was 48.38dp high; the narrowest was 62.48dp wide. All three were
fully within the viewport. No record was edited or deleted.

The app remained PID 15562. As in the preceding rotation check, automatic rotation
initially read back 0 after cleanup; one targeted restoration read back the
original `accelerometer_rotation=1`, `user_rotation=0`. This closes the prior
snapshot's note/control reachability gap at normal text size. It does not prove
200% record controls, visual clipping, keyboard use or TalkBack speech.

## Native unlocked-vault rotation check

User 10 opened the synthetic saved vault in portrait on the release APK identified
below. Forced landscape produced a 2400x1080 hierarchy while the same password
app process remained PID 15562. `Your vault` remained visible; Account and Sync
encrypted vault were within the record/editor viewport `[0,63][2400,1017]`.
The note was below the captured landscape region, so its landscape reachability
was not established by this snapshot.

After returning to portrait, `Your vault` and the saved synthetic note remained
visible, with no `Vault locked` screen. Initial cleanup read back automatic
rotation as 0 despite requesting 1; one targeted restoration then read back the
original settings: `accelerometer_rotation=1`, `user_rotation=0`. This verifies
unlocked-state continuity for this portrait/landscape/portrait run, not activity
recreation, transition concealment pixels or the remaining lifecycle matrix.

## Native screen-off lifecycle check

In user 10 on the release APK identified below, the existing synthetic vault was
open and its saved note was visible before Android KEYCODE_SLEEP. Power state
changed from Dozing to Asleep while the password app remained PID 15562. Waking
showed the Android System UI lock screen, reporting `Unlocked`. A swipe did not
dismiss it; Android's `wm dismiss-keyguard` testing command then dismissed that
already-unlocked keyguard. Returning to the same app process showed `Vault
locked`, no saved note in the hierarchy, and a cleared master-password input.

This proves the observed screen-off/wake lock in the emulator's current
swipe-only lock configuration. It does not verify PIN/biometric authentication,
concealment pixels, or the remaining Task 5 lifecycle matrix.

## Native Home lifecycle check

On the release APK identified below, user 10 opened the existing synthetic vault
and displayed its saved note. Home initially left the app foregrounded: the
profile's `user_setup_complete` flag was 0. Temporarily setting that flag to 1
enabled Home. After a transient null hierarchy, a fresh observation confirmed
`com.google.android.apps.nexuslauncher` in both the resumed activity and hierarchy.
The password app process remained PID 15562. Returning to that same process
showed `Vault locked`, with the synthetic note absent from the hierarchy.

The original user-10 setup flag was restored to 0 and read back. This establishes
the observed Home/background return lock for this emulator run. Rotation,
multi-window, screen lock, stale callbacks and lock-during-save remain open; the
full Task 5 Android lifecycle gate is not complete.

## Native account action label correction

The previous installed release exposed Create account as `busy` without its action
name during a synthetic invalid sign-in, and retained that description after the
error. An explicit `Create account` accessibility label was added. Both focused
account-screen tests passed, and the offline release build and user-10 update
succeeded. The updated APK SHA-256 is
`C6BFA66A84055E539F2C2952E810E61B74020C7E8729E0DD0DBCB5E01C1B3772`.

In the updated native app, Create account was named correctly while idle and
after one reserved invalid-domain sign-in returned `Unable to sign in. Check your
account email and password.` The password cleared to its placeholder, retained
`password=true`, and both authentication actions were disabled. This response
completed before the hierarchy snapshot, so the updated transient busy label was
not captured. TalkBack speech and signed-in account screens remain unverified.

## Native account form at 200% text

At user-10 text scale 2.0, the account form reported the complete separate-password
and no-vault-recovery notice, persistent email/password labels and a native
password field with `password=true`. Its controls were within the scroll
viewport `[0,63][1080,2274]`. Email and password inputs were 169px / 64.38dp high;
Sign in and Create account were 173px / 65.90dp high, and Back to vault was
174px / 66.29dp high at 420dpi.

Both authentication actions reported `enabled=false` with empty fields. A native
Tab event from the password field focused Back to vault, skipping both disabled
actions. No credential values were entered and no sign-in or signup operation
was triggered. Original text scale 1.0 was restored in a cleanup block and read
back successfully.

The first Account tap followed immediately by the font-setting change left the
app on Vault locked. One retry after the setting settled opened Account. The
cause of that transition was not established. This verifies the observed form
geometry, labels, disabled state and keyboard skip; visual clipping, TalkBack
speech, busy/error states and signed-in account screens remain open.

## Native API 29 clipboard copy and foreground expiry

On 2026-09-30, disposable AVD `ChecklistApi29_20260930` used the already-installed
`system-images;android-29;google_apis;x86_64` image. Android reported API 29 and
the AVD name before installation. The production release APK SHA-256
`47A93E829BCC74206A1EBE60C67FAA652189A332C956FB14813608B3BB94C6E6`
installed successfully and rendered Create your vault. A synthetic vault and
login were created and saved through the actual app.

Reveal displayed the expected synthetic password. Copy followed by native Paste
into the empty, unsaved draft Title field produced that exact synthetic password.
After a further 21-second wait, the draft text was deleted and Paste attempted
again. The field displayed its Title placeholder and contained no synthetic
password. This establishes foreground clipboard copy/paste and observed expiry
on API 29. The draft was not added or saved. Backgrounding through Settings and
returning showed Vault locked and neither the fixture title nor password in the
accessibility hierarchy.

This run does not establish newer-clip preservation, external-app/background
paste, process-death behavior, or clipboard preview rendering on API 29. The
Task 6 acceptance gate remains open. Captures are retained locally as
`.codex/task24-ui/task29-{create,vault,editor,dirty,copy,reveal,pasted,expired,cleanup}.xml`.
The disposable emulator remains available for the remaining clipboard checks;
the existing API 35 verification profile was not changed during this run.

## Native API 29 background, replacement clip and process death

The same disposable API 29 emulator and production APK as the preceding check
were used on 2026-09-30. Copy was activated for the saved synthetic login, then
only the password app was force-stopped. `pidof` returned no app process. After
opening external Android Settings search and waiting a further 21 seconds, Paste
produced the exact synthetic password while the app process remained absent.
This confirms the documented process-death limit: the app's clipboard-expiry
timer cannot clear its copied item after termination. Restarting the app showed
Vault locked.

A control in Settings search verified native selection/Copy/Paste for harmless
replacement text `NewerApi29Clip`. After another normal vault unlock, Reveal and
Copy were activated for the saved login. The existing Settings search task was
focused; Paste into its cleared field matched the synthetic password, verifying
external paste while the vault app was backgrounded. That search text was then
replaced by the harmless control text, selected and copied before the normal
expiry window elapsed. The combined copy/background-paste/replacement command
completed in 9.53 seconds.

After a further 21 seconds, returning to the vault showed Vault locked. Returning
to Settings, clearing the search field and pasting produced `NewerApi29Clip`,
confirming the newer clipboard item survived both elapsed expiry and app return.
No saved record was changed. The final clipboard contained the harmless control
text. Captures are `.codex/task24-ui/task29-{death-pasted,newer-locked,
newer-control,background-pasted,newer-resumed,newer-preserved}.xml`.

These observations add API 29 background paste, replacement preservation and
termination behavior to the prior foreground-expiry result. They do not verify
clipboard preview rendering, ordinary OS process eviction or a physical device.

## API 35 secondary-profile clipboard preview remains unverified

On 2026-09-30, synthetic user 11 (`Task6ClipboardPreview`) was created on the
existing API 35 emulator and enabled the already-installed production APK. Its
setup-complete flag was 1. Android's system displayed `Process system isn't
responding`; choosing Wait did not produce a usable capture. The stalled capture
process ended without a file. An Android reboot completed, startup reported 1,
and users 10 and 11 remained present. No app failure was established by the
system dialog. The API 29 emulator was shut down to free resources.

After recovery, user 11 created and saved a synthetic login through the app.
Reveal exposed its expected synthetic password in the native hierarchy and the
Copy control was present. A screenshot taken after activating Copy was entirely
black, with production screen protection still enabled; no System UI clipboard
overlay was found in the subsequent hierarchy. This is not proof of preview
redaction.

A harmless draft control copied and pasted successfully, but its protected
capture was also black. A distinct external control `OutsideClipboardControl35`
was then selected and copied using native Ctrl+A/Ctrl+C in unprotected Settings
search. Clearing the field and pasting matched that distinct control exactly,
proving the clipboard changed. Its unprotected screenshot showed Settings and
the keyboard, with no system clipboard-preview overlay visible. Consequently
this secondary-profile run did not establish a working visual preview control
against which the app's sensitive clip could be compared. It does not prove
sensitive-preview behavior or establish a clipboard defect in the app.

The test profile was stopped, user 10 restored and its original setup-complete
value 0 read back. No user-10 vault record or production screen-protection code
was changed. Captures include `.codex/task24-ui/task35-system-anr.png`,
`task35-sensitive-preview.{png,xml}`, `task35-preview-control-pasted.xml`,
`task35-distinct-external-preview.png` and `task35-distinct-control-pasted.xml`.
A future visual preview check needs an environment with an observed plain-clip
preview; this secondary-profile attempt should not simply be repeated.

## First usable vault flow and locked accessibility audit

The API 29 runs above recorded first-run vault creation, touch entry of a
synthetic login, Add login, explicit Save changes, Reveal and Copy. Following
force-stop, restart showed Vault locked; normal unlock reopened the saved
fixture, whose password matched when copied into external Settings. The earlier
2026-09-27 API 35 touch-driven add/save/lock/unlock/search walkthrough is recorded
under Task 5b. Together these record the local end-to-end vault flow required by
Checkpoint B, with each run retaining its artifact and device scope.

On 2026-09-30, the retained native locked capture
`.codex/task24-ui/task29-cleanup.xml` was audited across all attributes of every
node. Vault locked was present. There were zero occurrences of the synthetic
master password, saved login password or fixture title in any node attribute.
The only EditText was Master password, with password masking enabled and zero
characters. This adds explicit locked-accessibility evidence to the recorded
walkthrough. The result covers the vault's native UI and accessibility hierarchy;
clipboard termination limits and managed-memory retention are documented
separately. Physical-device release validation remains open.

## Native local external backup round trip

On 2026-09-30, the protected release app in synthetic Android user 10 exported
the existing saved vault through Android's document picker to local Downloads
as `personal-password-backup.ppvault`. The picker subsequently listed the file
at 630 bytes. Direct shell access to that profile's Downloads was denied; the
file's presence and size were observed through the document provider instead.
Export returned to `Vault locked`.

After normal unlock, Choose backup opened the local Downloads picker and the
exported file was selected. The app returned locked and required another normal
unlock. Authenticating the selected backup displayed the destructive confirmation
with one record, its saved date and the recovery-file notice. Confirming Restore
returned the app to `Vault locked`. Unlocking with the backup's master password
then showed `1 records · All changes saved` and `Task24SyntheticNote`; Reveal
matched `Body: SyntheticNoteBodyForTask24` exactly. Backgrounding through Android
Settings and returning showed `Vault locked`, with no synthetic record text in
the accessibility hierarchy.

This establishes the local document-provider export, authenticated selection,
confirmation and successful restore path on this emulator. The backup contained
the same saved record as the active vault; this run did not clear app data,
inject provider/write failures, inspect backup bytes or verify a cloud provider.
Earlier Task 10 clean-install and failure-path evidence retains its own scope.
Local captures are `.codex/task24-ui/task24-{export-picker,export-result,restore-picker,
selected,restore-confirm,restored,restored-unlock,restored-body,backup-cleanup}.xml`.

## Persistent vault organization labels

Folder, tags and label-renaming fields now retain visible labels while populated,
using the existing theme-aware label styles. The existing screen-reader labels
and field handlers are unchanged. TSX syntax parsing passed; 200% font layout and
native screen-reader behavior remain open. The inspected APK predates this
change.
