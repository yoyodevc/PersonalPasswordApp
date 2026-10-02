# Signed-release lifecycle evidence

## Scope

On 2026-10-01, the connected API 35 emulator
`ChecklistSignedApi35_20260930` (`emulator-5558`) was checked using the installed
production APK. The installed `base.apk` SHA-256 matched
`4E88D97D5846977CFE8E2C85B6572B9ED089B8C0042ACDAF5786399CE9A814C4`.
These results apply to that artifact, not the later clean-source rebuild.
Only the existing synthetic vault and record were used. Password-bearing native
hierarchies stayed in temporary storage and were not committed.

## Rotation

Normal unlock showed `Your vault`, `All changes saved` and the existing record.
Disabling automatic rotation and selecting landscape changed the native root
bounds from 1080×2400 to 2400×1080. The vault remained unlocked and showed
`All changes saved`. The record was not present in the visible landscape
hierarchy; this check does not prove its landscape layout or visibility.

Returning to portrait restored 1080×2400 bounds, with the unlocked vault, saved
status and record present. The original settings were restored:
`accelerometer_rotation=1`, `user_rotation=0`.
These settled-state observations do not prove concealment of every transition
frame, every field's layout or multi-window behavior.

## Process death and recovery

The unlocked app was force-stopped. `pidof` confirmed its process was absent.
Relaunch showed `Vault locked`, one empty master-password input and no synthetic
record in the hierarchy. Normal unlock recovered the saved record. After
scrolling and invoking Reveal, native inspection confirmed the exact expected
synthetic secret; the verification output reported only a boolean result.

Home followed by app return showed the locked vault with both the synthetic
record and secret absent from its hierarchy. This establishes explicit
force-stop/relaunch recovery and final background locking on the tested
emulator. It does not simulate an operating-system low-memory kill, interrupted
save or stale asynchronous callback. Multi-window remains unverified and its
previous inconclusive attempt was not repeated. Physical-device behavior and
the full lifecycle checklist remain open.

## Deterministic native session probe

On the same API 35 emulator, `scripts/native-lifecycle-probe.tsx` ran the
production `VaultSession`, v2 crypto functions, `VaultFileStore` and Android
storage module. It used a separately installed `.demo` package and synthetic
data. Its native package guard rejects the production package before accessing
storage. Production routing and source files were not changed.

The test component was copied into the isolated clean-source build and selected
as its temporary root layout. A temporary Gradle initialization script set the
application ID to `com.yoyodev.personalpasswordapp.demo`, selected debug signing
for this release build and forced a fresh JavaScript bundle. The initial setup
referenced the bundle task before registration; one targeted correction used
`tasks.configureEach`. The corrected offline release build passed. The original
root layout and clean-build APK were restored afterward.

- Probe APK SHA-256: `1F22FE092F02F18DEE201C9BB61432F54E493DBC5255DE9CB681416AC0D23C9D`.
- Valid v2 signature; debug certificate SHA-256:
  `FAC61745DC0903786FB9EDE62A962B399F7348F0BB6F899B8332667591033B9C`.
- Strict TypeScript check passed for the probe.
- Native UI showed `Native lifecycle probe PASS: 4 cases`; the same app process
  emitted the [captured result](native-lifecycle-probe-results.json).

| Held boundary | Observed result |
| --- | --- |
| Real encryption completed, before commit | Lock cancelled the save and a queued save; no native write occurred and the unsaved record was absent after normal unlock. |
| Real native commit requested, JavaScript completion held | Lock happened after dispatch. After native completion, releasing the callback cancelled the save and queued save without reopening. Normal unlock recovered the committed record and expected secret. |
| Real native readback completed, return held | Lock cancelled both saves without reopening; normal unlock recovered the committed record and expected secret. |
| Real v2 unlock completed, return held | Lock cancelled the stale unlock result and the vault remained locked. |

All three save cases verified that the copied save-key buffer was zeroed after
cancellation. The unlock case verified that the returned key buffer was zeroed.
These observations cover those specific JavaScript buffers, not all copies in
native/runtime memory. The probe uses the real crypto/storage operations with
test-controlled pauses; it does not prove where the native disk write was in
progress at the instant of lock or exercise an Android lifecycle callback at
that exact boundary. Previous production Home/rotation checks retain their
separate scope. Other asynchronous operation types, operating-system kills,
multi-window and physical devices remain unverified.

The test app was stopped after result capture. The production app was returned
to the foreground and its locked screen confirmed. The clean-built APK still
hashed to `6FF119C8912821B20178A4A002834B54B8C9A868B721DAC246D073356F42D345`;
the canonical production APK and its vault were not replaced.

## Native backup and password-change cancellation on 2026-10-02

The isolated probe exercised four additional cases on API 35: backup preview,
backup restore, synced-snapshot restore and master-password rewrapping. Each
used real native crypto and storage. Its successful native crypto result was
held before returning to the production session, the session was explicitly
locked, and the held callback was released. The operation rejected with
`operation cancelled`, remained locked and cleared its returned or copied
JavaScript key buffer. Normal unlock with the original master password then
recovered byte-identical committed ciphertext. All four cases passed in process
5241, and the native hierarchy independently reported `PASS: 4 cases`.

- Probe APK SHA-256: `FE8D15A007400B3548C9F3B117D2B4DE77B40E5E007A007CD291F52A96F2E834`.
- [Captured four-case result](native-lifecycle-auth-results.json).
- The probe selected only the four new cases; the six previously passing cases
  were not rerun. It reused the existing synthetic vault without clearing data.
- Session, session-runtime and file-store sources matched the current project
  under Git's line-ending normalization. Raw hashes differed due to line endings.
- The first build failed to locate the installed SDK. One retry with its path
  supplied passed. The clean checkout's original configuration and APK were
  restored, with original APK hash `6FF119C8912821B20178A4A002834B54B8C9A868B721DAC246D073356F42D345`.
- The original synthetic demo APK was reinstalled, preserving data; production
  was returned to the foreground and its locked screen was confirmed.

These cases use an explicit session lock, not an Android Home event. Key
clearing is measured on JavaScript buffers, not every native/runtime copy.
They establish additional stale-callback boundaries but do not establish every
asynchronous boundary, actual multi-window behavior or physical-phone behavior.
The lifecycle checklist item remains open.

## Home while a save is pending

The probe was extended to six cases. The two added cases subscribed to real
Android `AppState` events and passed them to the production `LifecycleLock`.
The controller's lock callback used the same `VaultSession` being saved, and
its conceal callback was observed as a boolean. This checks the controller and
session together; it does not render the production provider's conceal cover.

For `home-encrypt`, real encryption completed and its result was held before
commit. For `home-commit`, the real native commit completed and its JavaScript
return remained held. In each case the host waited for the ready marker, sent
Android Home, observed cancellation, and returned the same app to the foreground.
The save was still pending when the background event concealed and locked the
session. Both the save and a previously queued save were cancelled, their
callback completion did not reopen the vault, and the copied save key was
zeroed. Foreground return removed concealment while keeping the session locked.
Normal unlock recovered no unsaved record in the pre-commit case and the exact
saved synthetic secret in the committed case.

The initial controller command queried the app PID before startup completed,
so the waiting test timed out. A corrected startup wait reached the Home event
and exposed a probe ordering error: an initial active notification had satisfied
the later foreground wait. The probe was corrected to require active after an
observed background event. Neither failed attempt is counted as a passing run.
The corrected source passed strict TypeScript checking and the offline build.

- Passing probe APK SHA-256: `22A885143203742081D1E132417A2F30518534C59C9F4E3222E8F5FC85A06217`.
- Isolated `.demo` package; its APK signature verified before installation.
- App process 8894 reported both ready/cancelled pairs and six passing cases;
  the native result screen independently showed `PASS: 6 cases`.
- [Captured six-case result](native-lifecycle-home-results.json).

This adds actual Home/background event coverage at the two held save boundaries.
It does not establish the exact progress of a disk write at the lock instant,
all asynchronous operation types, multi-window or physical-device behavior.
The probe was stopped and the unchanged production app's locked screen was
confirmed. The preserved clean-build APK hash remained unchanged.

## Multi-window entry limitation

The earlier windowing-mode/Recents attempts remain unverified. On 2026-10-01,
the existing API 35 emulator's `cmd activity supports-split-screen-multi-window`
reported `true`. The platform task report still placed the production activity
in full-screen mode with `mLastReportedMultiWindowMode=false`.

New evidence justified one different, documented entry path:
[Android's multi-window guide](https://developer.android.com/develop/ui/views/layout/support-multi-window-mode)
describes an adjacent-activity launch as best effort. The
[Intent reference](https://developer.android.com/reference/kotlin/android/content/Intent)
requires NEW_TASK with LAUNCH_ADJACENT, and MULTIPLE_TASK to create a new instance
of an existing activity.

From the foreground locked vault, launching Settings with flags `0x10001000`
brought the existing Settings task forward in full-screen mode. One targeted
correction used `0x18001000`; it created a new Settings task, but both that task
and the vault remained full screen with the reported multi-window flag false.
The vault was not simultaneously visible. This was a failed entry attempt,
not evidence of app behavior in split-screen or of an app compatibility defect.
The cause of the entry limitation was not established.

The new Settings task was exited and the production locked screen confirmed.
No device multi-window configuration or app source was changed. No further
shell/Recents attempt is justified without evidence that the test environment
can actually enter multi-window mode. Resizing, focus changes, saved-record
recovery and screen protection in that mode remain unverified.
