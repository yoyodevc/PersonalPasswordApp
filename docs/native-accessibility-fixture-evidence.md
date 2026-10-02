# Native accessibility fixture observations — 2026-10-02

## Scope

The API 35 emulator rendered the current Account, MFA, Devices, Sync and Vault route components from commit `5c3d201` with deterministic synthetic account, session and network adapters. The isolated `.demo` build used `native-accessibility-fixture.tsx` and `native-accessibility-services.ts`; its provider refuses to run without the native synthetic-demo flag. Production routes and services were not changed.

These are native layout observations, not authenticated backend, encryption, MFA authorization, device revocation or sync acceptance. Several fixture mutation callbacks intentionally do nothing. The simplified fixture root also differs from the production root, so its status-bar appearance and insets do not establish production inset acceptance.

## Artifact

- Test APK SHA-256: `D7C3C39B6B676601C28B5E99B5DFC405A989039A385AE79D471CBD3234D1C668`.
- Certificate SHA-256: `FAC61745DC0903786FB9EDE62A962B399F7348F0BB6F899B8332667591033B9C` (Android debug certificate).
- Isolated offline x86_64 release build succeeded in 3m44s. The fixture source passed TypeScript checking before that build.
- Emulator: `emulator-5558`, API 35; portrait 1080×2400, landscape 2400×1080, density 420 dpi (2.625 pixels per dp).

## Observations

All eight initial scenarios rendered without a JavaScript exception: signed-in Account, signed-out Account, MFA before enrollment, verified MFA, initial Devices, initial Sync, empty Vault and populated Vault. The MFA setup menu label selects the pre-enrollment screen; enrollment itself was not exercised.

[Initial portrait observations](native-accessibility-portrait-results.json) retain labels, native control bounds and calculated dimensions at font scale 1.0. Only positive, fully visible bounds can support target-size conclusions. The verified-MFA replacement control and empty-Vault title input had inverted bounds below the viewport; these are clipped observations, not measured target-size failures. Lower sections and all controls have not yet been traversed.

Devices was then loaded through the synthetic adapter. It displayed a current phone, a second phone, last-activity information, sign-out actions and reauthentication inputs. Sync inspection displayed remote revision 2, the remote master-password input, inspection and version-choice actions, and the conflict-preservation explanation. [Loaded-state text observations](native-accessibility-loaded-results.json) establish rendering only; no revocation, remote restore or upload was performed.

Signed-in Account at font scale 2.0 was visually inspected in portrait and landscape. Text wrapped without horizontal truncation. All four actions were visible in portrait and became fully visible after scrolling in landscape:

- [Portrait](visual-evidence/accessibility-account-200-portrait.png)
- [Landscape, initial position](visual-evidence/accessibility-account-200-landscape.png)
- [Landscape, scrolled](visual-evidence/accessibility-account-200-landscape-scrolled.png)

After display changes, navigation returned to a locked Vault instead of the fixture menu. One reset of the synthetic app process restored the menu, after which the populated Devices and Sync observations succeeded. This does not establish configuration-change continuity of the fixture session.

## Restoration and remaining work

The original demo APK was preserved and reinstalled without clearing data: SHA-256 `65DC887BF520A53840B87A8F3A8CF4612D270C9217436B46F7426E33FF8BF9AA`.

The isolated checkout's original source/configuration was restored. Its cleanup prebuild initially encountered a Windows `EBUSY` file lock; one retry after the build process exited succeeded. The preserved clean APK was restored with SHA-256 `6FF119C8912821B20178A4A002834B54B8C9A868B721DAC246D073356F42D345`.

Emulator settings were restored and read back: font scale 1.0, automatic rotation 1, user rotation 0, touch exploration 0, enabled accessibility services null, accessibility enabled 0. TalkBack remained disabled throughout. Production was brought to the foreground and its locked state was checked separately.

The all-screen accessibility gate remains open. Remaining evidence includes TalkBack traversal/announcements, fully visible target measurements throughout scrolled and interactive states, 200% portrait/landscape beyond signed-in Account, keyboard paths and production-root inset checks.

## TalkBack readiness attempt

TalkBack 15.0.0.639625893 was activated on user 0 with the guarded fixture installed. Its original diagnostic level was observed as ERROR, then temporarily changed to VERBOSE through the developer preferences. [Filtered native diagnostics](native-talkback-readiness.txt) reported `Bad TextToSpeech instance detected. Re-creating.`, selected `com.google.android.tts`, and repeatedly reported `TTS is not ready. Attempted to speak before TTS was initialized.` An optional notification permission dialog remained foregrounded during the attempted navigation. These observations do not identify the engine's initialization failure or establish app announcements, focus order or completed speech.

The first cleanup command was rejected by automatic approval review because it omitted explicit restoration of ERROR logging. A complete cleanup then succeeded: ERROR was selected and verified in the native preferences; enabled services read back null, accessibility enabled 0 and touch exploration 0. The original demo was reinstalled and production was confirmed locked. No credentials were entered during diagnostic logging. Further TalkBack acceptance requires a ready speech engine and an unobstructed fixture screen; this attempt is not a pass.

Readiness follow-up: the native TTS settings identified Google's installed speech engine and English (US) voices I–VIII without starting an installation. Pressing the system's Play control produced a native `Synthesis request for locale eng-USA and name en-US-language` log. This proves request submission, not completed or audible speech, and means the earlier startup errors alone cannot establish a persistent engine failure. A synthetic Account retry first failed because its helper excluded the menu button's valid top-of-screen coordinates. After one coordinate correction, the Account precondition still failed after TalkBack activation, so no traversal or speech-completion claim was made. The precise foreground obstruction was not retained before cleanup and remains unidentified. Both runs restored and verified ERROR logging, reinstalled the original demo and returned to production; final accessibility values were null/0/0 and production was locked.
