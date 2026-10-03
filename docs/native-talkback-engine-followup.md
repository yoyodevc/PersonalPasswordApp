# TalkBack engine follow-up — 2026-10-03

The API 35 emulator ran the guarded synthetic fixture APK
`DE8099F0944F24B753C67F6A8FB9C05923D6D6871AB8782D0ABFBFCD766D0D58`.
The synthetic Account route was verified before TalkBack activation. TalkBack
bound successfully and touch exploration became enabled. Diagnostic verbosity
was not changed and no credential text was entered.

Initial speech requests reported that TTS was not initialized. Later native logs
recorded English/US synthesis requests and AudioTrack delivery of audio frames.
[Filtered pipeline observations](native-talkback-engine-followup-log.txt).
This contradicts a persistent speech-engine initialization failure; it does not
establish the exact spoken words or audible output from the headless emulator.

Activation and inspection did not retain the expected foreground route. One
capture showed the fixture menu; a later native window check identified locked
production. Those observations were not counted as synthetic Account acceptance.
An explicit fixture launch followed by Tab/Enter reached the synthetic Account
again. Native foreground identity and the synthetic email were verified.
[The inspected capture](visual-evidence/accessibility-talkback-account-heading.png)
shows TalkBack's green focus rectangle on the Account heading.

Injected swipes and a keyboard shortcut did not establish focus advancement.
Complete focus order, action activation and spoken announcements remain open.
Android's [UiAutomation documentation](https://developer.android.com/reference/android/app/UiAutomation#FLAG_DONT_SUPPRESS_ACCESSIBILITY_SERVICES)
states that accessibility services are suppressed by default, with an explicit
flag available to preserve them. Interference from hierarchy inspection is a
plausible explanation, not a demonstrated cause for the installed dump command.
The next check should preserve TalkBack during inspection rather than repeat
the same mixed inspection/gesture sequence.

Cleanup restored enabled services to null, accessibility to 0 and touch
exploration to 0. The original demo APK was restored and production was verified
locked. This resolves the assumed persistent engine blocker, not the all-screen
accessibility checklist requirement.

## Service-preserving instrumentation attempt

A focused synthetic-only native check was added in
scripts/TalkBackFocusInstrumentation.java. It uses
FLAG_DONT_SUPPRESS_ACCESSIBILITY_SERVICES and is designed to verify four
programmatic focus actions while retaining the TalkBack process. It intentionally
does not represent natural reading order or exact announcements.

The source compiled and was packaged using the installed Android SDK and the
existing synthetic debug identity, with no dependency installation. Compilation
required qualifying the Activity result constants. The first native run failed
its synthetic foreground-root guard. One targeted correction launched the demo
activity and navigated the synthetic menu inside instrumentation; the second run
still failed that guard before attempting any focus action.
[Exact native result](native-talkback-preserved-focus-result.txt).

No focus pass, retained-service pass or all-screen acceptance is claimed from
these runs. The root returned under service-preserving automation must be
diagnosed before this method is used again; it may differ from the foreground
application window. Fixed startup waits also do not prove UI readiness.
The existing screenshot and speech-engine evidence above retain their own scope.

Cleanup restored services=null, accessibility=0 and touch exploration=0.
The original demo APK was restored, the temporary instrumentation app removed,
and production was confirmed locked. No production source or account state
was changed.

## Service-preserving inspection resolved

The native check now enables interactive-window retrieval and selects the window
whose root package is the guarded synthetic demo. It waits up to ten seconds
for the fixture menu or synthetic Account content instead of assuming the first
app window already contains React Native controls.

The first window-aware run reached the synthetic window but failed its Account
content guard. [Initial result](native-talkback-window-focus-result.txt).
One targeted content-readiness correction then passed:
[Final native result](native-talkback-ready-focus-result.txt).

All four Account controls accepted ACTION_ACCESSIBILITY_FOCUS and were confirmed
as the focused node: Account authenticator, Account devices, Sign out and lock
vault, and Back to vault. TalkBack's process identifier remained unchanged during
inspection and its service was still bound at the end. No control was clicked
other than the guarded synthetic menu navigation; no account mutation occurred.

This resolves the prior inspection/foreground guard limitation for this API 35
fixture and establishes programmatic focusability of those four controls while
TalkBack is active. The controls were selected explicitly in a test-defined order;
natural TalkBack traversal, exact announcements, audible intelligibility and
all-screen accessibility are not established. The result must not close those
broader acceptance requirements.

The check used existing Android SDK tools and the synthetic-debug identity.
Afterward services=null, accessibility=0 and touch exploration=0 were restored.
The original demo was reinstalled, the temporary check app removed, and
production was confirmed locked. No production application source changed.

## Emulator keyboard navigation check

### Swipe attempt on 2026-10-03

### Scheme-corrected fixture follow-up

Current source `687a339` was exported into an isolated short-path checkout with the existing native accessibility provider/menu and synthetic hook wrappers. The demo config used package `com.yoyodev.personalpasswordapp.demo`, scheme `personal-password-app-demo` and matching MainActivity. Regeneration succeeded. Compilation passed, initial packaging lacked signing credentials, and one credential correction completed packaging. The temporary fixture was then signed with the existing demo test certificate to preserve update/instrumentation compatibility. SDK inspection confirmed the demo package, scheme and observer activity. Fixture APK SHA-256: `9473BBCAD0C4AF47E013EA4D013DF950783F80402E3254903EBF58EF555D5682`.

The existing observer reached `navigation=ready` with TalkBack active. Three injected rightward swipes produced an empty focused description followed by `Vault record list and editor`, then `FAIL: Natural navigation did not reach: Account devices`. This differs from the earlier immediate missing-scheme crash, but does not prove natural traversal. The input sequence changed the displayed route instead of establishing the requested focus sequence. No further injected-swipe retry was performed. TalkBack retained PID 7516. This fixture supplies controlled synthetic behavior, not authenticated account acceptance or production-root accessibility coverage.

The observer was removed, the original demo restored, and the original disabled accessibility/touch-exploration settings restored. Production was confirmed locked. The broader accessibility gate remains open; another identical injected-swipe attempt is not justified by this result.

Source correction: production `app.json` also lacked a custom scheme. Added `personal-password-app`, matching the existing slug, as required by [Expo Router configuration](https://docs.expo.dev/router/installation/#modify-project-configuration). Expo's resolved config confirmed that scheme and the unchanged Android package. This source check does not establish a rebuilt artifact or passing native navigation; regeneration, APK build and the guarded navigation retry remain required.

The existing observer APK `35F08F2323671D23B24FCB5564F5F4E517B9BA4EDE5E20EF6EC6802DDA66A86F` reported `navigation=ready` with the guarded compact fixture `DE8099F0944F24B753C67F6A8FB9C05923D6D6871AB8782D0ABFBFCD766D0D58`. Three rightward input swipes were issued. It observed an empty focused-control description, then reported `shortMsg=Process crashed.` AndroidRuntime identified the demo package and the JavaScript error `Cannot make a deep link into a standalone app with no custom scheme defined`. TalkBack retained PID 7516. This does not establish natural traversal or a production navigation defect; the synthetic fixture crashed during the attempt.

One retry substituted the older accessibility fixture `D7C3C39B6B676601C28B5E99B5DFC405A989039A385AE79D471CBD3234D1C668`. The observer failed before navigation because its expected `com.yoyodev.personalpasswordapp.demo.MainActivity` was unavailable in that artifact. That retry is incompatible fixture evidence, not a traversal result. No further swipe retry was performed. The immediate prerequisite is a fixture with compatible launch metadata and a defined deep-link scheme before interpreting gesture behavior.

The temporary observer was removed, the original demo restored, and accessibility services, accessibility enablement and touch exploration restored to their original disabled values. Production was confirmed locked. The broader accessibility gate remains open.

The observer now accepts `-e naturalNavigation true`. It assigns initial focus
to Account authenticator, then watches for Account devices, Sign out and lock
vault, and Back to vault in order for up to 30 seconds. It does not assign focus
to those subsequent controls. The synthetic account guard remains required.

The emulator console authentication mismatch occurred inside the sandbox;
the same console connection succeeded outside it without changing or disabling
console authentication. Emulator Alt+Right key press/release events were issued
while the observer was active. Focus did not reach Account devices before the
timeout. [Exact native result](native-talkback-natural-navigation-result.txt).
This does not establish whether the configured TalkBack keymap handled the
events, and does not prove a defect in the app's reading order.

The observer compiled with the installed SDK. The original demo was restored,
the temporary observer package removed, accessibility services restored to null,
and accessibility/touch exploration restored to 0. Production was confirmed
locked. Natural traversal and the broader accessibility gate remain unverified.

## Hardware-keyboard retry

TalkBack's visible Keyboard shortcuts settings showed Default keymap and
Navigate to next item = Alt + Arrow Right. The AVD configuration had
`hw.keyboard=no`. Its original configuration was preserved outside the repository
in the temporary `ppa-talkback-keyboard-20261003` directory, hardware keyboard
support was enabled, and the same AVD was restarted without loading snapshots.
Hardware keyboard support remains enabled on this test AVD.

The final observer source was packaged with the existing SDK. Twelve Alt+Right
sequences were issued through the emulator console, with separate modifier and
arrow presses followed by key releases. No console rejection was reported.
The observer again timed out before focus reached Account devices.
[Exact native result](native-talkback-hardware-keyboard-result.txt).
This rules out an incorrect configured shortcut as the explanation; it does
not establish that TalkBack received these input events or prove an app defect.
Repeating this event method does not provide acceptance evidence.

The original demo was reinstalled and the observer uninstalled. Accessibility
services, accessibility and touch exploration were restored to null, 0 and 0.
Production was confirmed locked. The accessibility checklist remains open.
