# Password App — Android implementation checklist

Source of truth: [design](../docs/password-app-design.md). Complete one task per authorized change, run its focused check, record results, and stop. Proposed file names are not existing-code claims. S means about 1–2 files; M about 3–5; split larger tasks before coding.

## Phase 0 — reconcile the specification

### 0. Resolve the revised design before implementation — S

Dependencies: none. Likely files: existing design document, plan, and relevant implementation entry point after searching. No implementation in this task.

- [x] Map existing implementation and installed crypto/auth capabilities without broad reading; update the previous design to agree with tasks/plan.md, preserving unchanged Android safeguards.
- [x] Specify the exact versioned Argon2id/key-wrapping envelope, benchmark procedure, bounds, legacy migration, and account-auth choice. Chosen later stack: Supabase Auth/Postgres/Edge Function. Installation approval is required for Argon2Kt 1.6.0, then later Supabase and secure-store packages.
- [x] Verify: requirements trace to Tasks 1–25; PBKDF2 is legacy-read-only after migration and network remains absent until Task 16. Next task paths: `package.json`, `app.json`, `app/_layout.tsx`; focused checks: existing Jest command plus Android debug launch/merged-manifest inspection.

## Phase 1 — foundation and risk proof

### 1. Build the minimal Expo shell — M

Dependencies: none. Likely files: package/app configuration, Expo Router layout/index, theme, test configuration.

- [x] Use installed compatible tooling; ask before package/SDK installation; one strict-TypeScript Expo app with Expo Router and development-build configuration.
- [x] Show a first-run/locked shell; declare only the network permission required by authenticated sync; enable release screen protection and private backup exclusions.
- [x] Verify: focused debug build, launch on available emulator/phone, inspect merged manifest; record device/toolchain.

Evidence 2026-09-21: Expo 57 / React Native 0.86; Node 24.16.0; npm 11.13.0. Debug and release builds passed. The release build used a temporary short-path junction to avoid Windows' 260-character native object limit. Release APK installed on Pixel 6 Pro API 35 and rendered `Create your vault` with the no-recovery notice. Current release manifest has `allowBackup=false` and the INTERNET permission required by authenticated sync; `app/_layout.tsx` activates `usePreventScreenCapture()`. The current manifest and signing scope are documented in the Task 24 evidence record.

### 2. Implement authenticated vault encoding — M

Dependencies: 1. Files: TypeScript models/envelope/crypto adapter, local Android KDF Expo module, crypto tests.

- [x] Implement Task 0's exact bounded, versioned envelope: Argon2id-derived wrapping key, random vault key, AES-256-GCM with separate fresh nonces and authenticated context; no custom crypto algorithm.
- [x] Benchmark supported Argon2id on target/minimum API emulators and record parameters. Per user override on 2026-10-03, emulator results satisfy device coverage for this checklist; timings describe the emulator host rather than physical-phone performance.

Emulator benchmark acceptance 2026-10-03: the shared native benchmark passed on minimum-supported API 24 with one warmup plus five samples for each of six parameter settings. At the configured 64 MiB / three-pass / one-lane setting, median/slowest were 312.1/326.9 ms. The existing passing API 35 target-verification run recorded 181.5/198.3 ms for the same setting. With the user's emulator-only override, this closes the benchmark gate; earlier physical-device limitations below are historical. No KDF parameters changed. See [comparison, native results and scope](../docs/argon2-emulator-benchmarks-20261003.md).
- [x] Verify: focused known-answer, UTF-8/non-ASCII, wrong-password, tamper, nonce-generation, header/bounds, wrapping/content separation, and legacy migration checks on Android.

Task 2a adds the v2 codec and native KDF binding without changing active vault writes. Task 2 remains open until benchmarks on minimum and target physical devices establish usable parameters; Task 2b separately adopts and migrates the format.

Evidence 2026-09-22: The focused envelope tests passed (7 cases across v1/v2), and the focused v2 encryption tests passed (9 cases) using Node AES-GCM with an explicit KDF stand-in. The v2 header uses the specified key-wrap and payload AAD byte ranges. TypeScript reports only pre-existing `autofill.test.ts` Node-typing errors. `:password-crypto:compileReleaseKotlin` passed with dependency access enabled. On the `PersonalPasswordApi35` emulator (API 35), the module's shared native derivation path matched the [node-argon2 published Argon2id v1.3 raw vector](https://github.com/ranisalt/node-argon2/blob/master/test.cjs): password `password`, salt `saltsaltsaltsalt`, 3 passes, 65,536 KiB, 4 lanes, 32-byte output; direct instrumentation reported `OK (1 test)`. The focused UTF-8 instrumentation also reported `OK (1 test)`: ` café🔐 ` and its decomposed-accent form retained distinct byte sequences and matched fixed 32-byte Argon2id outputs independently generated with installed libsodium 1.0.18 through PHP's sodium extension (salt `saltsaltsaltsalt`, 2 passes, 19,456 KiB, 1 lane; [libsodium Argon2id implementation](https://github.com/jedisct1/libsodium/blob/master/src/libsodium/crypto_pwhash/argon2/pwhash_argon2id.c)). Physical-device benchmarks remain pending; Task 2b below records active-session adoption and a JavaScript-to-native bridge roundtrip.

Emulator benchmark 2026-09-22: `PersonalPasswordApi35`, API 35, x86_64; shared production Argon2id derivation, 16-byte fixed synthetic salt, 32-byte output, one warmup plus five monotonic per-call samples per setting. Times are milliseconds; the test reported `OK (1 test)`. The 64 MiB / 3-pass / 1-lane setting remains a candidate, not an adopted default. Emulator timing depends on the host and does not satisfy minimum or target physical-device gates.

| Memory | Passes | Lanes | Median | Slowest |
| --- | ---: | ---: | ---: | ---: |
| 32 MiB | 2 | 1 | 63.7 | 77.3 |
| 32 MiB | 3 | 1 | 88.9 | 99.6 |
| 64 MiB | 2 | 1 | 128.3 | 133.2 |
| 64 MiB | 3 | 1 | 181.5 | 198.3 |
| 96 MiB | 2 | 1 | 200.9 | 211.4 |
| 96 MiB | 3 | 1 | 293.2 | 300.0 |

Task 2b evidence 2026-09-22: v2 is active for new vaults; v1 is accepted only for authenticated legacy reads/backups and migrated after unlock. Focused v2 crypto tests passed (11 cases), session tests passed (20 cases), and an API 35 Android instrumentation test recovered committed synthetic bytes after an interrupted AtomicFile write (`OK (1 test)`). One release APK built through a temporary short-path junction, which was removed. On a separate clean API 35 x86_64 emulator, a synthetic vault was created, locked, and unlocked through the real JavaScript/native path; a synthetic login was saved; password change rejected the old password and the new password reopened the saved login.

Additional evidence 2026-09-23: On disposable `Task2RuntimeApi35_20260923` (API 35, x86_64), focused instrumentation confirmed the production native KDF rejects out-of-bounds iteration, memory, and parallelism parameters before derivation and clears password bytes (`OK (1 test)`). The installed current debug app then rejected tampered, truncated, oversized-declaration, and invalid-Argon2-bound v2 envelopes: each completed unlock attempt stayed locked, exposed no vault content, and left the source bytes unchanged. A synthetic v1 envelope unlocked through the installed app, committed a v2 active envelope, preserved the byte-identical v1 as `vault.previous.ppvault`, and reopened the committed v2 after process restart. The exact disposable AVD was verified before deletion and removed. Minimum/target physical-device benchmarks remain the only open Task 2 acceptance item; no physical phone is connected, and emulator timing does not satisfy that gate.

### 2b. Adopt v2 and migrate existing vaults — M

Dependencies: Task 2's v2 codec/native KDF and Task 3's existing atomic commit and previous-generation storage path. Task 3's broader verification remains separate. Keep payload schema 1 until its separate records task; do not pull notes or folders into the cryptographic migration.

- [x] Switch new vaults to v2; dispatch v1 only for legacy reads and backups. Keep full-file bounds before KDF and allow v2's 16 MiB + 152 byte native storage cap.
- [x] After authenticated v1 unlock, preserve the encrypted original, commit v2, reopen and authenticate the committed bytes, then switch session state. Reconcile a successful commit followed by failed reopen without losing the committed vault.
- [x] Update save, password change, restore, lock races, and focused Android recovery tests. Password change must rewrap the same vault key without re-encrypting payload bytes.

### 3. Implement recoverable file commits — M

Dependencies: Task 2's v2 codec/native KDF foundation (2a); its existing atomic commit path is a prerequisite for 2b. Files: TypeScript VaultFileStore adapter, local Android AtomicFile Expo module, storage tests.

- [x] Private no-backup storage, Mutex, AtomicFile, encrypted previous-generation copy; refuse initial overwrite.

Slice 1 evidence 2026-09-23: the existing store serializes commits and refuses create-time replacement (focused file-store tests: 2 passed); Android storage uses `noBackupFilesDir` and `AtomicFile`, preserving the prior encrypted vault bytes in `vault.previous.ppvault` before replacement.
- [x] Preserve committed data on failed write/commit and expose explicit recovery.

Slice 2 evidence 2026-09-23: `VaultFileStore.recoverPrevious()` uses the existing serialized gate; native recovery atomically writes the preserved generation back to the active file while leaving the previous file intact. `AtomicFile.failWrite` retains the committed active file on failure. Focused file-store tests passed (3 cases).
- [x] Verify: Android storage fault/reopen tests, interruption and failed-preservation scenarios.

Final verification 2026-09-23: focused Android instrumentation passed 2 cases on disposable `Task3DisposableApi35` (API 35, x86_64). Reopening after an interrupted `AtomicFile` replacement returned the prior committed bytes; forcing previous-generation preservation to fail aborted replacement, and reopening still returned the committed active bytes.

### Checkpoint A

- [x] Record authentication and failed-write evidence before moving to records.

Evidence 2026-09-23: Task 4's 5 focused session tests showed saved records reopen only after successful authentication while wrong passwords and corrupt bytes stay locked. Task 3's 2 focused Android instrumentation cases showed interrupted replacement and forced preservation failure both retained the prior committed active bytes after reopen.

## Phase 2 — first usable vault

### 4. Create and unlock — M

Dependencies: 3. Files: VaultSession, unlock screen/view model, session tests.

- [x] Creation confirms master password and explains loss/recovery; every process starts locked.
  - Evidence: creation requires matching master-password fields and explicitly warns that a lost password cannot be recovered; `VaultSession.start()` exposes an existing vault only as locked.
- [x] Unlock exposes content only after authentication; cancelled or stale completion never reopens the vault.
  - Evidence: failed authentication remains locked; a pending unlock exposes no payload, and locking before successful authentication invalidates its completion so the session stays locked.
- [x] Verify: create/restart/unlock, wrong password, corrupt file, cancellation, no saved-state leakage.
  - Evidence: 5 focused session tests passed; a restarted process exposes only `{ status: 'locked' }` before successful unlock, saved records reopen after authentication, wrong passwords and corrupt committed bytes stay locked, and cancelled unlocks never expose or restore payload state.

### 5. Implement lifecycle locking — M

Dependencies: 4. Files: VaultSession store/hook, root Expo Router layout with AppState integration, session tests.

- [x] Manual/idle/background/screen-lock protections; conceal on pause, distinguish configuration recreation, check expiry before resume.
  - Evidence: the shared lifecycle controller conceals on inactive/background, treats transient inactive recreation separately from genuine background/screen-lock transitions, checks idle expiry while still concealed before resume, and reuses the session lock path for manual and automatic locking. A focused resume-order test passed.
- [x] Correct generation/commit-boundary behavior; no security-lock dialog; picker transitions lock and require unlock on return.

Slice 2 evidence 2026-09-23: export and restore document pickers enter through the existing session lock/generation boundary before opening. Restore retains only selected encrypted bytes and requires a normal unlock before replacement confirmation. Security-cancelled operations leave the locked screen without an error dialog. Focused session/lifecycle tests passed (26 cases).
- [x] Verify: rotation, multi-window, Home, screen lock, process death, stale callbacks, lock during save on Android.

Acceptance 2026-10-02: actual freeform multi-window on the existing API 35 emulator closed the remaining named windowing case. Platform mode and flag, live resizing, preserved saved fixture, focus-loss locking and screen-capture protection were verified on the unchanged protected release. The temporary developer setting was restored and production finished fullscreen and locked. The linked audit maps every named lifecycle case to its Android evidence; prior split-screen limitations and artifact-specific scopes remain accurate. This does not close physical-phone or all-screen accessibility acceptance. See [named-case audit](../docs/native-lifecycle-release-evidence.md#freeform-multi-window-acceptance-on-2026-10-02).

Native stale-callback extension 2026-10-02: four new API 35 cases passed for backup preview, backup restore, synced restore and password rewrapping after real native crypto completed but its return was held. Lock cancelled each callback, cleared its transient JavaScript key and preserved byte-identical committed vault data. The original demo and clean-build artifact were restored; production finished locked. These explicit-lock cases extend stale-operation evidence. The subsequent freeform acceptance supplies the named multi-window case; untested boundaries retain the scope limitations in the audit. See [native results and scope](../docs/native-lifecycle-release-evidence.md#native-backup-and-password-change-cancellation-on-2026-10-02).

Multi-window entry evidence 2026-10-01: Android reports split-screen support, but a documented adjacent-launch request and one correction to force a new Settings task both remained full screen with the platform multi-window flag false. No actual multi-window app behavior was tested. The new task was exited and production returned locked. Earlier inconclusive attempts were not repeated; further attempts require a demonstrably usable multi-window environment. See [entry limitation](../docs/native-lifecycle-release-evidence.md#multi-window-entry-limitation).

Home/save evidence 2026-10-01: the real Android Home/background event drove the production lifecycle controller while a native save callback was held, both before commit and after a completed native commit. Background requested concealment and locked the session; saves and queued saves cancelled, copied keys cleared, and foreground return stayed locked. Normal unlock discarded the pre-commit draft and recovered the committed synthetic secret. The native result screen and app log confirmed six passing probe cases after correcting a test-only event-order latch. This verifies those event/callback boundaries, not disk-write progress, every asynchronous operation, multi-window or physical-device acceptance. See [Home while save is pending](../docs/native-lifecycle-release-evidence.md#home-while-a-save-is-pending).

Native probe evidence 2026-10-01: four deterministic cases ran the production session and real v2 crypto/native file store on API 35 in an isolated synthetic package. Held encryption, native commit completion and native readback boundaries all rejected cancelled saves and queued saves without reopening; native commit/readback cases recovered the committed synthetic secret after normal unlock. A held native unlock result was rejected after lock. Observed save/returned key buffers were zeroed. The native result screen and captured result both confirmed four passing cases. This adds real-provider save/unlock callback coverage, not every asynchronous operation or an Android lifecycle event timed to a disk write. Multi-window, remaining callback/event timing and physical-device acceptance stay open. See [native session probe evidence](../docs/native-lifecycle-release-evidence.md#deterministic-native-session-probe).

Signed-release evidence 2026-10-01: the installed API 35 APK hash matched `4E88D97D5846977CFE8E2C85B6572B9ED089B8C0042ACDAF5786399CE9A814C4`. Native bounds confirmed portrait/landscape/portrait rotation, with unlocked saved status retained and the record present again in portrait. Force-stop confirmed process absence; relaunch was locked with an empty master input. Normal unlock recovered the saved record and exact synthetic secret. Home/app return ended locked with the record and secret absent. Rotation settings were restored. This covers settled rotation and explicit process termination/recovery on that artifact; multi-window, stale callbacks, lock during save and physical-device behavior remain unverified. See [signed-release lifecycle evidence](../docs/native-lifecycle-release-evidence.md).

### 6. Manage and find records — M

Dependencies: 5. Files: list/detail/editor screens and state holder, focused record tests.

- [x] Validated add/edit/confirmed delete, explicit saves, visible failed-save state.
- [x] Search/favorites/order, masked details, empty states, persistence after reopen.
- [x] Verify: focused record test plus touch-driven add → save → lock → unlock → search walkthrough.

Evidence 2026-09-27: focused record tests passed (3 cases), and the saved-record lock → unlock → search session test passed.

Evidence 2026-09-27: with virtualization enabled, the API 35 emulator completed a touch-driven add → explicit save → lock → unlock → search walkthrough in a temporary Android user. The saved record reopened with its password masked, and the temporary user was removed afterward.

### Checkpoint B

- [x] Record first usable end-to-end vault flow and absence of accessible secrets after lock.

Evidence 2026-09-30: the recorded API 35 touch-driven add/save/lock/unlock/search walkthrough and API 29 first-run create/add/save/reopen flow establish a usable local vault path. The API 29 locked hierarchy was audited across every node attribute: no synthetic master password, login password or fixture title was present; its only input was masked with zero characters. These are native UI/accessibility observations for the recorded APKs. Clipboard, memory-retention and physical-device limits retain their separate scope. See [first usable flow evidence](../docs/task24-ui-evidence.md#first-usable-vault-flow-and-locked-accessibility-audit).

## Phase 3 — complete MVP workflows

### 7. Reveal and copy — M

Dependencies: 6. Files: ClipboardController, detail state/UI, Android checks.

- [x] Timed reveal; hide on navigation/pause; sensitive copy flag.
- [x] Best-effort conditional expiry preserves newer clips and allows app-switch paste; document platform limits.
- [x] Verify: API 29 and API 33+ preview, expiry, newer clip, background paste, process-death behavior.

Production preview acceptance 2026-10-03: after confirming unlock and locating Signed35Fixture, Reveal and Copy were activated through the actual signed production app. An inspected one-second capture over the temporary native activity's launch screen showed the system clipboard preview masked with dots. Together with the working ordinary control and previously recorded API 29/API 35 expiry, newer-clip, external-paste and termination behavior, this closes the clipboard verification gate. Android's system clipboard preview starts at API 33; API 29 has no equivalent system preview to redact. The documented process-death limitation remains unchanged, and physical-device checks remain separate. See [production capture and acceptance matrix](../docs/clipboard-native-preview-20261003.md#production-copy-acceptance).

Native preview controls 2026-10-03: API 35 user 0 displayed the ordinary synthetic clipboard text and masked a clip carrying EXTRA_IS_SENSITIVE with dots in inspected one-second captures. Actual production-copy preview remains unverified: the first capture showed no preview and a retry failed its record guard before copying. The clipboard was cleared, the temporary fixture removed, and production restored locked. See [native preview controls and limits](../docs/clipboard-native-preview-20261003.md).

Preview evidence 2026-09-30: an API 35 secondary-profile attempt remained inconclusive. The protected app capture was black; a distinct external control copied/pasted correctly in unprotected Settings, but no system clipboard-preview overlay was observed there either. This does not establish sensitive-preview behavior. Android's system ANR was recovered by reboot; the original verification profile was restored. See [preview limitation](../docs/task24-ui-evidence.md#api-35-secondary-profile-clipboard-preview-remains-unverified).

Main-user preview control 2026-10-02: ordinary copy/paste of a confirmed synthetic Settings query succeeded in user 0 with setup complete. Both an immediate hierarchy and an inspected screenshot showed no ordinary preview; the first truncated-input attempt is excluded. The cause remains unidentified, so sensitive-preview redaction remains unverified. No platform settings or application code changed, the query was cleared and production finished locked. Further preview acceptance requires a working ordinary preview control. See [observations and capture](../docs/clipboard-main-user-control.md).

Evidence 2026-09-30: the production APK installed and ran on disposable API 29 AVD ChecklistApi29_20260930. A saved synthetic login copied and pasted through the actual app; after a further 21 seconds, Paste into the cleared draft field produced no secret. External Settings paste while the app was backgrounded matched the copied password. A replacement clip survived expiry and app return. Force-stop left the copied password pasteable after a further 21 seconds while the app process remained absent, confirming the documented termination limit; restart remained locked. Preview rendering remains unverified. See [foreground expiry](../docs/task24-ui-evidence.md#native-api-29-clipboard-copy-and-foreground-expiry) and [background/replacement/process-death evidence](../docs/task24-ui-evidence.md#native-api-29-background-replacement-clip-and-process-death).

Evidence 2026-09-27: focused clipboard tests passed (3 cases), and the native module plus debug app compiled. On an API 35 emulator, reveal re-masked after 15 seconds; a copied test password pasted after app switch, cleared after 20 seconds in the foreground and on return, and did not replace a newer clip. Force-stopping the app left the copied item available, consistent with the documented process-death limit.

Evidence 2026-09-27 (API 29): an Android 10 emulator confirmed 15-second reveal masking, app-switch paste, 20-second cleanup on return after a delayed foreground retry, and preservation of a newer clip. Force-stopping the app left the copied test item available. API 33+ preview appearance remains unverified because Android's secure screen blocks capture; the native sensitive flag is set and compiled.

### 8. Generate passwords — S

Dependencies: 6. Files: PasswordGenerator, tests; editor integration may be a separate small slice.

- [x] expo-crypto random bytes with unbiased rejection sampling, length/group validation, defaults, no empty alphabet.
- [x] Generated secret saved only on explicit Save and cleared on lock.
- [x] Verify: focused alphabet/length/group/boundary tests and editor round trip; no flaky statistical test.

Evidence 2026-09-27 (Task 8): focused generator tests pass for defaults, selected groups, 16–128 bounds, empty alphabet, candidate retry, and unbiased byte rejection. A focused session test confirms an unsaved generated login disappears on lock while a saved one survives unlock. On the API 35 emulator, Generate filled 24 editor characters; an added login disappeared after Home/lock without Save, while a saved generated login survived lock/unlock and revealed all four enabled character groups. Synthetic test user was removed.

### 9. Change master password — M

Dependencies: 6. Files: VaultSession, settings flow, session tests.

- [x] Reauthenticate/confirm, rewrap the vault key with fresh Argon2id salt and wrapping nonce, commit before switching wrapping state; never claim this revokes a copied vault key.
- [x] Explain old-backup behavior and clear temporary secrets.
- [x] Verify: new active vault rejects old password; new password succeeds; failed commit preserves old password; lock race.

Evidence 2026-09-27 (Task 9): focused session tests pass for wrong-current rejection, old-password rejection after commit, new-password unlock, failed-commit preservation, unsaved-change refusal, and lock during rewrap. The focused v2 test confirms a fresh salt and wrapping nonce while retaining payload ciphertext. Typecheck passes. The editor clears password fields after the action and explains that old backups and copied vaults remain accessible.

### 10. Export and restore encrypted backups — M

Dependencies: 9. Files: document-picker settings flow, VaultFileStore/session, restore tests.

- [x] Scoped document access; lock/re-unlock flow; ciphertext-only committed exports; bounded provider streams.
- [x] Authenticate/validate candidate, destructive confirmation, preserve active file, atomic replacement, finish locked.
- [x] Verify: clean-install round trip, bad password/tamper, cancellation, partial export, failed preservation, restored password.

Evidence 2026-09-28 (Task 10): the privacy cover unmounted the picker caller; keeping the encrypted candidate and status in SessionProvider fixed the handoff. Focused provider/session tests cover concealment, retry after failure, authenticated preview without replacement, locked-state refusal, committed-only export, wrong password/tamper, and failed replacement. Native stream tests pass for bounded reads and partial-write failure/closure. API 35 exported a synthetic login, restored it after clearing app data, matched its password, finished locked, and rejected the displaced password. Picker cancellation, wrong-password retry, authenticated count/date confirmation, and discarding a selection passed. Synthetic profiles were removed. Provider failures can leave a partial external file; the app reports this limitation.

### Checkpoint C

- [x] Record password-change failure recovery and complete external backup restore.

Evidence 2026-09-30: native confirmation-mismatch rejection cleared all password fields, preserved the saved note and allowed the original master password to unlock after backgrounding. A local Downloads export (630 bytes) was selected through Android's document provider, authenticated, confirmed and restored; the app finished locked, then unlocked with the backup password and matched the saved synthetic note body. These native checks complement the recorded Task 9 failed-commit preservation tests and Task 10 clean-install/failure-path evidence. They do not establish injected native write-failure recovery or physical-device behavior. See [password-change recovery](../docs/task24-ui-evidence.md#native-master-password-confirmation-failure-and-recovery) and [external backup round trip](../docs/task24-ui-evidence.md#native-local-external-backup-round-trip).

## Phase 4 — organization and security dashboard

For Tasks 11–23, likely files mean responsibilities to locate, not invented repository paths. Record exact paths before coding. Each task uses at most three acceptance checks; stop after its focused verification.

### 11. Add encrypted folders and tags — M

Dependencies: 6, 10. Likely files: record schema, editor, list filters.

- [x] Add one optional folder and multiple tags to login records; include names/assignments inside encrypted content and define backward-compatible defaults.
- [x] Create, rename, filter, and remove labels without deleting their credentials; search remains local while unlocked.
- [x] Verify: label editing/filtering survives save/reopen and no label is readable in stored ciphertext metadata.

Evidence 2026-09-28 (Task 11): five focused record/session/real AES-GCM tests and type checking passed. Older entries default to no folder and empty tags. Labels are trimmed, deduplicated, limited to 64 characters and 20 tags; folders and tags are created by assigning them in the editor. Renaming merges matching tag assignments; removing a label preserves credentials. Explicit save/reopen retains edits and exact filters. Ciphertext contains neither folder nor tag sentinel names; there is no plaintext label catalog.

### 12. Add secure notes — M

Dependencies: 11. Likely files: record schema, editor/detail, focused record test.

- [x] Support typed login and secure-note records; notes have title, body, folder/tags and explicit saves, with bounded input.
- [x] Include notes in encrypted backups/search; hide and discard visible plaintext on lock; exclude notes from password metrics.
- [x] Verify: create/edit/restore note plus lock during editing; legacy login records still open.

Evidence 2026-09-28 (Task 12): five focused record/autofill/real AES-GCM/session tests and type checking passed. An absent kind remains a legacy login. Secure notes require a 1–16,384 character body and empty credential fields; their body is searched locally while unlocked and masked until reveal. The existing reveal timeout and privacy-cover unmount clear visible plaintext. Explicitly saved edits survive lock/unlock and encrypted backup restore; unsaved edits are discarded. Notes and empty passwords are excluded from autofill and provide no credential password for later metrics.

### 13. Analyze password strength locally — S

Dependencies: 6. Likely files: analysis module, editor feedback, focused test.

- [x] Use a maintained local estimator compatible with the app, seeking approval before installation; define score labels and actionable feedback without claiming a guaranteed crack time.
- [x] Analyze only nonempty credential passwords in unlocked memory; never transmit or persist plaintext/analysis caches.
- [x] Verify: weak/common/passphrase fixtures and lock invalidation; results exclude secure notes and empty passwords.

Evidence 2026-09-28 (Task 13): installation approved in chat. Pinned zxcvbn-ts core 4.2.0/common 4.1.3/English 4.1.1 following https://zxcvbn-ts.github.io/zxcvbn/guide/getting-started/. Two focused tests, type checking, and Android production bundling passed. Scores 0–4 are Very weak/Weak/Fair/Good/Strong with local suggestions and no crack-time display. Only nonempty credential passwords are analyzed; locked/starting/no-vault snapshots return no analysis. No results are persisted or transmitted. Editor feedback unmounts on lock. The estimator's 256-character bound is disclosed for longer inputs.

### 14. Detect reused passwords locally — S

Dependencies: 12. Likely files: analysis module and focused test.

- [x] Compare exact, nonempty passwords without trimming or case normalization; group matches across different credentials.
- [x] Count affected credentials separately from duplicate groups; clear results on lock and update after edits/deletion.
- [x] Verify: unique, duplicate, case-different, empty, and edited-password fixtures produce expected groups/counts.

Evidence 2026-09-28 (Task 14): three focused local-analysis tests passed for exact matches, multiple groups, distinct affected counts, case/whitespace differences, unique/empty passwords, note exclusion, edits/deletion, and locked/starting/no-vault states. Analysis derives from the current unlocked snapshot with no persistent cache; outputs contain only record IDs and counts, never passwords. Dashboard integration remains Task 15.

### 15. Build the security dashboard — M

Dependencies: 13, 14. Likely files: dashboard screen, routing, focused UI test.

- [x] Show weak-password and reused-password counts with affected records and direct edit navigation; keep all secrets masked.
- [x] Handle empty/locked/loading states; never invent a combined security score or imply that an unchecked password is safe.
- [x] Verify: synthetic dataset gives exact counts, editing fixes the relevant warning, and locking removes dashboard data.

Evidence 2026-09-28 (Task 15): two focused rendered-component tests and type checking passed. A synthetic dataset reports 2 weak estimates and 4 affected logins in 2 reuse groups; editing one login updates those counts to 1 and 2 in 1 group. Edit actions select the correct record and scroll to its editor. Notes and passwords are absent from rendered dashboard data. Locked/loading/empty states hide analysis; the UI explains that local checks do not guarantee safety and breach checks have not run.

### Checkpoint D

- [x] Local vault, notes, organization, and dashboard work without network access; record focused results without rerunning passing checks.

Evidence 2026-09-28 (Checkpoint D): Tasks 11–15 passed focused data, encrypted-content, lifecycle, and rendered-dashboard checks. Android Internet permission remained blocked through Task 15; Task 16 explicitly enables it for user-confirmed breach checks. Local vault and analysis operations require no requests.

## Phase 5 — opt-in compromised-password checks

### 16. Check Pwned Passwords without sending full hashes — M

Dependencies: 15. Likely files: breach client, dashboard action/status, app network configuration.

- [x] Add explicit opt-in/check action, disclose third-party prefix/IP exposure, enable required network permission, and implement the documented prefix/range protocol with padding and timeout handling.
- [x] Send neither plaintext nor full hashes; compare suffixes locally, avoid secret-derived logs, and invalidate stale responses after lock or password edits. Distinguish checking/compromised/no-match/unknown.
- [x] Verify: mocked hit/miss/error fixtures, actual request-shape inspection with synthetic passwords, and lock/edit races; no request before consent.

Evidence 2026-09-28 (Task 16): five focused client/consent tests, a targeted stale-confirmation/race check, type checking, and the updated security-config gate passed. The HTTPS request sends exactly five SHA-1 characters, Add-Padding: true, no body, and no plaintext/full hash. A real synthetic request returned HTTP 200 with valid suffix/count rows; logs recorded only request shape and aggregate response metadata. Local suffix comparison ignores zero-count padding; malformed, failed, cancelled, or 10-second timeout checks are unknown. Each check requires confirmation after prefix/IP disclosure. Password edits, snapshot changes, and lock abort requests and discard late responses; stale confirmation cannot start a request. Protocol: https://haveibeenpwned.com/API/v3#SearchingPwnedPasswordsByRange.

## Phase 6 — account and encrypted sync

### 17. Add account sign-in separate from vault unlock — M

Dependencies: 0, 16. Likely files: account UI, auth adapter, secure session storage.

- [x] Implement Task 0's chosen authentication solution without transmitting the vault master password; use secure platform storage for session credentials and existing supported auth mechanisms.
- [x] Sign-out conceals/locks the local vault and clears session credentials; authentication errors and account recovery never expose or reset vault keys.
- [x] Verify: sign-in/out, process restart, expired session, and request payload inspection; account authentication alone cannot unlock the vault.

Evidence: eight focused account tests cover credentials-only requests through the real Supabase client, secure storage, restart validation, expired sessions, confirmation handling, and locked sign-out. Typecheck, Android bundling, and Android debug assembly passed. The isolated Supabase project accepted the public app key and rejected a nonexistent synthetic account. Native account UI and a successful live sign-in remain unverified because the emulator launch could not locate the saved AVD; successful authentication is covered by controlled client/provider tests.

### 18. Store only encrypted vault snapshots on the server — M

Dependencies: 17. Likely files: vault API, database migration, authorization tests. Split before implementation if backend setup adds another independent change.

- [x] Provide authenticated read/write of a bounded opaque encrypted envelope, scoped to the authenticated owner; store revision and necessary metadata only. Exclude payloads/tokens from logs.
- [x] Use atomic conditional writes: a mismatched revision returns a conflict and preserves stored data; enforce access checks and size limits server-side.
- [x] Verify: two-account isolation, unauthenticated denial, oversized input rejection, and stale-revision conflict; inspect synthetic storage/logs for plaintext absence.

Evidence: migration applied to the isolated PersonalPasswordApp Supabase project. Live SQL checks passed for two synthetic authenticated identities, missing identity and anonymous denial, creation/update revisions, stale/duplicate conflicts preserving stored bytes, oversized/invalid input, and direct-write denial. All test identities/snapshots were rolled back. Real anonymous Data API reads and RPC writes returned HTTP 401. Unified Logs showed fixed permission errors and method/status/path messages without snapshot contents or credentials. Authenticated authorization was exercised as database roles with synthetic JWT claims; authenticated HTTP sync is part of Task 19. API framing does not prove cryptographic validity; downloads must be authenticated locally.

### 19. Sync from Android with explicit conflict handling — M

Dependencies: 18, 10. Likely files: sync coordinator, sync/conflict UI, focused tests.

- [x] Upload ciphertext only; authenticate and validate downloaded envelopes locally before replacing a vault through the established durable storage path.
- [x] Preserve local and remote encrypted versions on conflict; require an explicit selection after client-side inspection, never silent last-write-wins. Offline edits remain usable and failed sync remains visible.
- [x] Verify: two-device synthetic round trip, offline/retry, concurrent edit, tampered download, and lock during sync; failures preserve the last committed local vault.

Evidence: eleven focused tests passed across transport, sync screen, and VaultSession. Two synthetic sessions round-tripped a credential through the authenticated durable restore path (crypto dependencies controlled by the test fixture); transport tests verified ciphertext/metadata-only RPC fields and stale-revision preservation. Screen checks covered explicit inspection/selection, failed authentication, offline retry, concurrent remote changes, stale consent, and locking during download. Restore checks covered tampering, changed/dirty local state, locking, and cancellation before commit. Typecheck, Android export, and debug assembly passed. A disposable Android profile created a local vault and rendered the account-gated sync screen. A successful authenticated live two-client/server demonstration remains open under Checkpoint E.

### Checkpoint E

- [x] Demonstrate one synthetic record on two clients and ciphertext-only server storage; record cross-account denial and conflict-preservation evidence.

Acceptance 2026-10-03: API 35 and API 24 opened the same durably restored synthetic record, then saved independent edits using the canonical release. A pending revision-1 upload was rejected after the second client uploaded its winning edit; the first local edit remained intact and the second client's saved bytes matched the remote snapshot. Actual uploaded ciphertext inspection and account B's denied owner query are recorded alongside the native results. The restore operation itself used a temporary build with diagnostic error reporting; canonical-release restore acceptance remains open in the broader walkthrough. See [native sync evidence](../docs/native-sync-20261003.md#two-client-restore-and-concurrent-edits).

Additional live transport evidence: 29 checks passed through the production snapshot adapter using real password/TOTP sessions and genuine encrypted records. The adapter denied AAL1, validated/downloaded/decrypted owner bytes, mapped stale revisions to conflicts, preserved winning ciphertext, denied cross-account access, and mapped the next revoked-session read/write to its revocation error after supported provider logout. See `docs/task19-live-adapter-evidence.md`. Native bridges, UI consent and durable local restore were not exercised; the actual app walkthrough remains open.

## Phase 7 — MFA and session management

### 20. Add TOTP MFA to account authentication — M

Dependencies: 17. Likely files: auth MFA adapter, enrollment UI, auth integration test.

- [x] Use the authentication solution's supported TOTP enrollment; require recent authentication, confirm a valid code before activation, and rate-limit verification server-side.
- [x] Enforce MFA before issuing a fully authenticated sync session; never treat a client-side setting as enforcement.
- [x] Verify: correct/incorrect/expired codes, interrupted enrollment, and attempted sync before completing MFA.

Implementation evidence: sixteen focused checks passed for the supported SDK adapter, secret/code clearing, primary reauthentication window, interrupted setup, AAL1 client denial, and serialized MFA/sign-out operations. Live SQL proved AAL1 read/write and private-helper bypass denial, AAL2 access, and preservation of owner/revision/size controls after the migration; fixture rows were rolled back. TOTP is enabled in the project and its 15-minute AAL1 duration limit is on. Verification uses Supabase's documented server limits (15 challenge/verify requests per minute per IP, with bursts up to 30), not a client counter. Typecheck, Android export, and debug assembly passed.

Live provider verification subsequently passed real password sign-in, interrupted/discarded/restarted enrollment, incorrect and expired code rejection, correct-code activation, AAL1-to-AAL2 upgrade, and MFA-gated sync. A separate fresh AAL1 session could not read or modify the known existing owner snapshot. Twenty SDK assertions passed. No AMR records were seeded for these checks. Supported cleanup and retirement left no fixture factors, sessions, or refresh credentials; private credential files were removed. See `docs/task20-live-mfa-evidence.md`. Physical authenticator/native UI and email-delivery walkthroughs remain outside this provider evidence.

### 21. Add MFA removal and re-enrollment — M

Dependencies: 20. Likely files: account security UI, recovery adapter, auth tests.

- [x] Require an AAL2 session and recent primary authentication before removing a TOTP factor; use Supabase's supported unenroll flow.
- [x] Re-enrollment creates and verifies a new factor. Explain that account/MFA recovery cannot recover the vault master password; recovery codes are outside this roadmap.
- [x] Verify: AAL1 removal denial, interrupted re-enrollment, old-factor denial after replacement, and account recovery never unlocks the vault.

Acceptance 2026-10-03: real Supabase AAL1 removal was denied, interrupted native replacement preserved the original verified factor, and a completed API 35 native replacement removed the old factor. A genuine account session could no longer challenge the removed factor. After explicitly locking the vault, the verified replacement account session left it locked; the separate account password did not unlock it, and the original vault master reopened the preserved record. This verifies the account/vault recovery boundary; no email recovery delivery or email-reset UI is claimed. See [native MFA evidence](../docs/native-mfa-enrollment-20261003.md) and [sanitized replacement result](../docs/native-mfa-replacement-20261003.json).

Implementation evidence: five focused management checks passed for AAL1/failed-primary denial, explicit confirmation and sign-out, replacement retaining the old factor until the new factor verifies, controlled old-factor challenge denial after deletion, and reauthentication expiry before removal. Verified removal locks the vault and clears local account credentials inside the serialized account operation even if the screen becomes stale. Replacement refreshes and checks account assurance after deleting the selected old factor; other verified factors are preserved and selectable. Typecheck and Android export passed. SDK responses are controlled in these adapter tests.

Live provider evidence: 26 real SDK assertions passed for AAL1 removal denial, interrupted and failed replacement preserving the original, new-factor verification before original removal, retained AAL2 after refresh, current-code denial for the removed original, fresh password/TOTP final removal, and continued MFA enforcement on vault uploads. No AMR records were seeded. Supported cleanup and server retirement left zero factors, sessions, refresh credentials, and snapshots; private credential files were removed. See `docs/task21-live-mfa-evidence.md`. Native management/account-recovery walkthroughs remain unverified; the combined final verification item stays open.

### 22. List and revoke device sessions — M

Dependencies: 19, 21. Likely files: session API/adapter, devices screen, session authorization test.

Progress (2026-09-28): active-session validation is deployed for every encrypted snapshot read/write. A live rollback-only SQL check passed owner isolation, denial after fixture session removal, and ciphertext preservation; focused client revocation checks and type checking passed.

Owner-only device listing is now deployed and available from Account. The server returns platform labels, sign-in/refresh activity, and the current-session marker behind active-session/AAL2 checks. Live rollback SQL passed owner isolation, metadata, expired-session exclusion, and anonymous/AAL1 denial. Four adapter checks and two screen checks passed, including discarding late results after account changes.

Selected/other/current-device revocation is implemented and deployed. The custom server RPC requires signed password and TOTP AMR timestamps within five minutes, AAL2, and an active owner session. Live rollback SQL proved stale/malformed/future AMR and cross-account denial, scope isolation, next-sync rejection of removed session claims, cascading refresh-row deletion, and preservation of ciphertext and foreign credentials. Six adapter checks and three confirmation-screen checks passed; type checking and Android export passed. The RPC depends on the managed Auth session/refresh schema and verifies its cascading foreign key at deployment.

Issued-credential verification passed against the real Auth/API endpoints using two isolated synthetic identities and four sessions. Selected/other/current scopes denied the next access and refresh attempt, cross-account listing/revocation was denied, and ciphertext/foreign credentials were preserved. Fixture sessions/refresh credentials are gone; two banned passwordless identities and one synthetic snapshot remain. See `docs/task22-live-session-evidence.md`. Fixture AMR records were seeded, not obtained through password/TOTP interaction; human authenticator, native device, and real-vault two-client walkthroughs remain open and are not implied by this API evidence.

- [x] List user-owned sessions with device label, last activity, and current-device marker; allow revoke-one and revoke-other-sessions with recent authentication.
- [x] Enforce revocation on each sync request through supported server-side session validation; invalidate refresh credentials and clear local session/unlocked state when revocation is detected.
- [x] Verify: revoked access and refresh credentials fail on the next attempt, another account cannot list/revoke sessions, and offline vault copies are not represented as remotely erased.

Additional real-auth adapter evidence: 35 checks passed through the production device/recent-MFA/snapshot adapters with genuine password/TOTP authentication and no seeded AMR records. Selected/other/current scopes rejected real access and refresh credentials; current selection removed both selected and reauthentication sessions, invoked cleanup boundaries, and cleared the SDK session. Separate-account access and owner ciphertext survived. See `docs/task22-real-auth-adapter-evidence.md`. Native SecureStore, React vault state, confirmation screens and concurrent operation serialization were replaced by test bindings and remain outside this run.

## Phase 8 — evidence and portfolio finish

### 23. Prove and document the security boundary — S

Dependencies: 16, 19, 22. Likely files: threat model, architecture diagram, synthetic evidence artifact.

- [x] Diagram master password → Argon2id → wrapping key → vault key → encrypted snapshot; distinguish client trust, server metadata, MFA, and vault unlock.
- [x] Capture a synthetic sync request and server record; reference passing crypto, isolation, lifecycle, conflict, and revocation evidence. No real secrets in screenshots or fixtures.
- [x] Verify: every portfolio claim has linked evidence; document compromised-client, weak-password, backup, rollback, recovery, and offline-copy limitations. No audit claim.

Claims review 2026-09-30: public summaries, architecture/boundary claims, signing/interoperability evidence and the plan's intended portfolio statement were reviewed with their execution limits. Obsolete SECURITY wording was corrected; local evidence links resolved. All six required limitations and the independent-audit disclaimer are explicit. Native two-client, lifecycle, recovery and physical-device gates remain open. See [portfolio claims review](../docs/portfolio-claims-review.md).

Progress: `docs/security-boundary.md` diagrams the implemented v2 cryptographic chain and separates account/MFA authorization, local unlock, public metadata and ciphertext storage. It links implementation and existing evidence, documents the required limitations without an audit claim, and leaves real-vault capture, native two-client and broader execution-evidence gates open.

Additional crypto evidence: one focused production-envelope test passed with real Node Argon2id, real AES-GCM, and secure random bytes. Independent encryption produced different keys/envelopes; correct-password reopening reproduced the payload/key; wrong passwords and payload-tag mutation were rejected. See `docs/task23-real-crypto-evidence.md`. On 2026-09-30, the dedicated-key API 35 APK exported a 610-byte native-created encrypted backup. Independent Node Argon2id/AES-GCM opening authenticated and recovered its exact synthetic login; a wrong password was rejected. This verifies native-to-Node compatibility for that artifact; a separate fresh API 35 AVD also restored a Node-created envelope through the app, revealed the expected password and retained its saved record after force-stop/restart. Physical-device coverage remains open. See [native export evidence](../docs/native-crypto-interoperability.md).

Live encrypted-vault evidence: 27 assertions passed using two independently authenticated owner SDK clients and a separate real AAL2 account. Production envelope functions with real Node Argon2id/AES-GCM uploaded, downloaded and decrypted a synthetic credential/update; stale revision and cross-account writes preserved the winning ciphertext. The actual RPC body and server records are in `docs/task23-ciphertext-capture.json`, with execution scope and linked evidence in `docs/task23-live-sync-evidence.md`. Independent SQL matched the revision-2 ciphertext fingerprint; supported cleanup left no active fixture factors/sessions/refresh credentials. The actual Android app walkthrough remains open; the portfolio-claim review is recorded above.

### 24. Polish React Native UI and accessibility — M

Dependencies: 7, 8, 10, 23. Files: shared theme, screen refinements, accessibility evidence.

- [x] Consistent React Native light/dark theme and complete loading/empty/error states.

Acceptance 2026-10-02: all five user-facing React Native routes have two passing focused theme/state cases each. Vault now covers startup, first run, locked/busy, empty, populated/error and saved recovery states. Combined with the verified native appearance refresh and inspected synthetic UI captures, this closes theme/loading/empty/error acceptance. Controlled account/network rendering does not close native authentication, sync, MFA, physical-phone or all-screen accessibility gates. See [requirement audit and evidence matrix](../docs/theme-state-acceptance.md).

Broader emulator walkthrough 2026-10-01: saved-login creation, master-password rewrapping with record preservation, displaced-password denial, draft discard and cold-restart/rotation recovery were exercised. Locked vault and signed-out Account have light/dark portrait/landscape captures at 200% fonts and measured controls. Warm theme switching remained light until cold launch; live-switch consistency is unresolved. Interrupted note-save/search/favorite/delete scenarios are not counted. See [operation results and matrix](../docs/offline-walkthrough-evidence.md).

Foreground appearance correction 2026-10-01: the background font/theme-change mismatch above was reproduced in the same process. A persistent native resume refresh corrected both dark/200% and reverse light/normal returns without restarting the demo. The dedicated-key release update passed signing, preserved the existing synthetic vault and finished locked. This resolves that observed mismatch, not complete signed-in theme/state coverage. See [exact artifacts and results](../docs/offline-walkthrough-evidence.md#foreground-appearance-correction).

Native note follow-up 2026-10-02: the saved synthetic note survived cold restart with its expected title/body. Title and body search passed after scrolling to the actual record. Delete cancellation preserved the note; confirmed deletion was saved and survived another locked cold restart. Deleted-body search showed the empty state, and the original login remained. Favorites activation was not independently confirmed and remains unverified. These results resolve the earlier note-search uncertainty without changing application code; full theme/state coverage remains open. See [scoped results](../docs/native-note-completion-results.json).

Devices screen-state follow-up 2026-10-02: two focused rendered-component cases passed in light and dark mode. They verify the screen background, loading indicator, empty-session text, accessible offline error and retry recovery with a populated session, including theme text colors and removal of stale loading/error UI. Account/session services are controlled in these tests; this is screen-state evidence, not a native authenticated device-management walkthrough. See `src/vault/devices-screen.test.js` (`renders device loading`). The complete theme/state gate remains open for the other screen states.

Sync screen-state follow-up 2026-10-02: two focused rendered-component cases passed in light and dark mode. They verify background and progress colors, no-remote-vault text, an accessible offline error, and retry recovery to matching encrypted snapshots with the stale error removed. No upload or local replacement occurs in this scenario. Snapshot/account services are controlled; native two-client acceptance remains separate. See `src/vault/sync-screen.test.js` (`renders sync loading`).

MFA screen-state follow-up 2026-10-02: two focused rendered-component cases passed in light and dark mode. They cover initial loading, no configured authenticator, accessible setup failure, retry with the synthetic setup key, code entry and successful verification. Background, indicator, text and input colors match each theme; stale errors and the setup key disappear at the expected transitions. MFA services are controlled; the live native management/recovery gate remains open. See `src/vault/mfa-screen.test.js` (`renders MFA loading`).

Account screen-state follow-up 2026-10-02: two focused rendered-component cases passed in light and dark mode through starting, unconfigured, signed-out, busy, accessible error and signed-in states. Background, indicators, text, input and placeholder colors match each theme; sign-in is disabled while busy, and the stale error, indicator and password field disappear on recovery. Account context is controlled; this does not demonstrate a live native login. See `src/vault/account-screen.test.js` (`renders account loading`). Vault state coverage remains before auditing the full theme/state gate.
- [x] TalkBack, 48dp targets, 200% fonts, landscape, insets and keyboard behavior.

Acceptance 2026-10-05: representative native coverage now spans all five routes. Recorded evidence includes natural TalkBack traversal and public speech-fragment wording, 72 touch-target/inset cases at 200% in both orientations, twelve management/maintenance keyboard cases, actual protected fullscreen IME editors and resolved scroll-position measurements. Existing focused native fixtures and component tests cover conditional screen states. This is bounded emulator acceptance, not exhaustive state permutations or an independent audio/security audit. See [final evidence matrix and release scope](../docs/final-mvp-acceptance-20261005.md).

TalkBack follow-up 2026-10-03: the guarded synthetic Account route displayed native TalkBack focus, and the engine produced synthesis requests and delivered audio frames after initialization. Persistent TTS failure is no longer supported by the evidence. Service-preserving instrumentation subsequently passed focus actions on all four Account controls while retaining TalkBack's process and binding. Exact spoken content, natural focus order and all-screen coverage remain unverified. See [engine and focus evidence](../docs/native-talkback-engine-followup.md#service-preserving-inspection-resolved).

MFA keyboard progress 2026-10-02: all four focused inputs and their persistent labels passed native 200% portrait and landscape visibility after disabling fullscreen keyboard extraction and reducing landscape spacing. The focused fullscreen/clipping defects and portrait regression are resolved in the current-source synthetic fixture. The all-architecture signed production APK includes these corrections and passed update/data-preservation, protected-capture and relocking checks. Authenticated production MFA keyboard behavior, TalkBack and complete all-screen acceptance remain open. See [native MFA evidence](../docs/native-mfa-keyboard-defect.md#current-source-portrait-regression) and [signed packaging](../docs/release-signing.md#complete-mfa-keyboard-update).

Focused MFA keyboard defect resolved after the user's retry-limit override: native field positioning plus Android height adjustment keeps the verified-MFA password and code fully visible above their keyboards at 200% in portrait. Type checking, the isolated build and inspected native captures passed. Setup/re-enrollment, landscape, TalkBack and production-root/device coverage remain separate; the installed production APK has not yet been rebuilt. See [correction and exact evidence](../docs/native-mfa-keyboard-defect.md#focused-correction-verified-after-override).

Large-font follow-up: verified MFA, populated Devices and remote Sync now have native 200% portrait scroll observations and inspected lower-landscape captures. Controls and labels were reached in the recorded positions; top-of-landscape, all-target, keyboard, TalkBack and production inset coverage remain incomplete. See [scope and captures](../docs/native-large-font-route-evidence.md).

Native fixture progress 2026-10-02: eight synthetic route scenarios rendered on API 35; populated Devices and remote Sync were observed, and signed-in Account was visually inspected at 200% fonts in portrait and scrolled landscape. The fixture replaces account/session/network inputs and uses a simplified root, so it does not prove live authentication, sync, TalkBack or production inset acceptance. The gate remains open. See [artifact, observations and restoration](../docs/native-accessibility-fixture-evidence.md).

Password-change keyboard correction 2026-10-01: Android height adjustment keeps all four focused controls above the keyboard. Native traversal passed in both synthetic-demo themes at 200% fonts and in the dedicated-key release at normal font size; the signed update preserved the existing synthetic record. Scope and artifact hashes: [focused evidence](../docs/password-change-accessibility-evidence.md). This does not close all-screen accessibility acceptance.
- [x] Verify: focused visual/accessibility walkthrough; synthetic screenshot capture process keeps actual release screen protection intact.

Focused walkthrough evidence 2026-09-30: the separately installed synthetic demo has inspected first-run light/dark and 200% font views, account empty/loading/error states, empty/unsaved/saved vaults, masked/revealed records, delete confirmation and the dark edit form. The large-font account hint defect was corrected and verified in a refreshed demo. Existing artifact-scoped keyboard, target-size and selected TalkBack observations are recorded in the UI ledger. A visible demo capture and a black locked actual-release capture on the same emulator establish the documented capture separation. This closes the focused walkthrough/capture-process gate only; complete theme/state and all-screen accessibility requirements above remain open. See [capture process and exact artifacts](../docs/synthetic-capture-process.md).

Implementation evidence: shared themes, persistent labels, keyboard avoidance, busy states, 48dp controls and keyboard-focus styling are implemented. Focused regressions and the offline production build passed. Native checks now cover measured controls and 200% fonts in the tested vault/account states, portrait/landscape continuity, corrected editor/password-change/backup keyboard paths, keyboard Edit/Cancel, typing and inactivity locking, Home/screen-off/process-death recovery, selected TalkBack announcements, Account offline loading/error states and empty-record validation. Production screenshots hide locked, masked and confirmed revealed vault content; the recent-apps preview also hides the vault. The recorded broader UI walkthrough used APK `47A93E829BCC74206A1EBE60C67FAA652189A332C956FB14813608B3BB94C6E6`; the newer dedicated-key APK has separately recorded local-vault and locked capture checks. Earlier artifact-specific speech and screen-protection results retain their scope in the evidence document. Full theme/state coverage, TalkBack and keyboard walkthroughs across every screen, complete inset checks, complete synthetic visual coverage, startup/recording protection and physical-phone validation remain open. Complete theme/state and all-screen accessibility acceptance remain open; the focused walkthrough gate is recorded above. The separate demo now has first-run light/dark and 200% font captures, plus account empty/loading/offline-error captures. A same-emulator actual-release control remained black. See [synthetic capture process](../docs/synthetic-capture-process.md). Detailed results and artifact scope: [Task 24 UI evidence](../docs/task24-ui-evidence.md).

Recording evidence 2026-10-01: the decoder-remediation signed release passed a live recording transition check on the existing API 35 AVD. All 30 visible startup frames contained only Settings/public splash/blank surfaces; 139 protected frames across locked startup, password entry, unlock and scrolling were near-black at original resolution, with visible controls before and afterward. The app returned locked. Revealed-record recording, other recorders and physical devices remain unverified. See [bounded and continuous recording evidence](../docs/native-recording-evidence.md).

Revealed-state recording evidence 2026-10-01: native inspection confirmed the known synthetic password was visible while the recorder was live. All 13 protected frames were black at original resolution, followed by 50 visible Settings control frames. The app returned locked. This adds revealed-state coverage to the exact signed API 35 artifact; other recorders and physical devices remain open. The preceding continuous run's scroll attempt was not verified as a changed scroll position and is not counted. See [revealed-password recording evidence](../docs/native-recording-evidence.md#revealed-password-recording-check).

### 25. Package and document — M

Dependencies: 24. Files: release configuration, README, SECURITY, verification record, demo assets.

- [x] Reproducible APK build and user-approved signing setup; no keys in repository; no unsolicited publishing.

Reproduction evidence 2026-10-03: two fresh Linux containers with separate empty build workspaces/caches produced identical payloads and, after host-only signing with the approved original key, byte-identical complete APKs. In-place updates preserved vault unlocking on API 24 and API 35. The frozen environment runs on the same physical PC; neither second-machine nor Windows/Linux byte identity is claimed. Original key recovery was already verified. See [recipe, exact scope and hashes](../docs/android-reproducibility-20261003.md).

Clean-source build evidence 2026-10-01: committed source `600c03e` was exported into an isolated folder, installed with lifecycle scripts disabled, regenerated and signed with the existing private key. The long-path build failed; one fresh short-path retry passed. The new APK has the same verified certificate and package/version/API/backup settings. Its bundle, manifest and DEX entries match the previously verified APK, but 36 native libraries differ and the APK hash is not identical. This proves a fresh-source build on the existing computer, not clean-machine or byte-for-byte reproducibility; the gate remains open. The canonical APK and emulator installation were preserved. See [clean-source rebuild evidence](../docs/release-signing.md#clean-source-rebuild-on-2026-10-01).

Production update evidence 2026-10-02: source `3dcc8a9`, including the focused MFA keyboard correction, built offline for all four Android architectures and passed dedicated-key signature verification. A signed API 35 update retained the existing synthetic vault record, unlocked successfully, produced a black unlocked screenshot and relocked after Home. The canonical APK was updated after preserving its predecessor. Authenticated native MFA, physical-device acceptance, signing recovery and reproducibility requirements remain open. See [release update evidence](../docs/release-signing.md#production-update-on-2026-10-02).

Signing evidence 2026-09-30: user approval covered dedicated signing setup. A 3072-bit RSA keystore and Windows-protected password were created outside the repository. A persistent Expo config plugin selects the release key while retaining debug signing for debug builds. After full native recovery backup, regeneration succeeded without package changes; the main Android classes matched their backups. Offline release assembly passed, and apksigner verified the dedicated certificate and v2 signature. APK SHA-256: `2A00826FFBE1D01F551A7F3CE887D4EC743F031D34974ECCB1DA723AD14DEC2B`; packaged allowBackup is false and no signing-key files are packaged or tracked. The dedicated-key APK installed on a fresh API 35 AVD and completed synthetic vault creation, login save, Home locking and normal unlock with the saved record intact. A final app return was locked with the fixture absent from its accessibility hierarchy. Clean-machine reproducibility, signing-key recovery backup and the broader native walkthrough remain open; nothing was published. See [signing setup and artifact evidence](../docs/release-signing.md).
Payload rebuild evidence 2026-10-03: an offline clean rebuild followed by Android regeneration reproduced every canonical APK archive entry, including all 96 native libraries, bundle, manifest and DEX. The initial assembly-only attempt omitted native regeneration and differed in two entries; regeneration resolved those differences. The valid dedicated-key APK still has a different whole-file hash, so byte-identical APK, clean-machine and signing recovery requirements remain open. The canonical APK was preserved. See [exact scope and remaining container diagnostic](../docs/release-signing.md#clean-payload-rebuild-on-2026-10-03).

Local packaging fix 2026-10-03: SDK metadata isolated the differing bytes to encrypted dependency information. The persistent signing plugin now excludes that optional block from APKs while retaining bundle metadata. After fresh Android generation, two separately forced packaging runs produced byte-identical, valid dedicated-key APKs; every packaged file matches the previously verified artifact. The canonical APK was updated and installed on API 35, opening locked. Independent clean-machine reproduction and signing recovery remain open. See [commands, artifact scope and exact evidence](../docs/release-signing.md#byte-identical-local-apk-packaging-on-2026-10-03).

- [x] Setup/build/use, threat model, backup/restore, limitations, architecture, screenshots, vulnerability-review evidence.

Documentation evidence 2026-09-30: README links setup/use, release signing/build instructions, threat model and backup/recovery limitations, design/architecture, synthetic visual evidence and the focused [vulnerability review](../docs/vulnerability-review.md). The review records imported-envelope and asynchronous-save boundaries plus the completed npm registry audit: 13 moderate affected package entries from two advisories, zero high/critical. Dependency reachability/remediation and release risk acceptance remain open; this documentation gate does not establish security acceptance or an independent audit.
- [x] Verify: release build, merged-manifest/screen protection checks, emulator offline vault and online sync/MFA/session walkthroughs, and defined security/recovery checks. Ask for +full if a complete suite is needed.

Verification checkpoint 2026-10-03: canonical release metadata and runtime SECURE checks, preserved offline vault, two-client upload/conflict/restore, native MFA replacement and baseline-controlled current-session revocation have linked evidence. External encrypted signing recovery also passed. This closes the named walkthrough verification gate; clean-environment reproducibility, all-screen accessibility and final MVP acceptance remain separate open gates. See [verification map](../docs/release-verification-checkpoint-20261003.md).

Acceptance scope override 2026-10-03: the user explicitly waived physical-phone requirements and requested emulator coverage instead. Earlier physical-device limitations are historical observations, not remaining acceptance prerequisites. Benchmark, walkthrough and security evidence must identify the emulator/API used. The remaining authenticated sync/MFA checks still require confirmed Supabase test-account access in the native app; dashboard login alone does not supply a native session.

### Completion

- [x] MVP acceptance has evidence; unresolved security/data-loss defects block release.

Acceptance 2026-10-05: the named checklist gates have linked evidence, and no confirmed unresolved security or data-loss defect remains in the recorded verification results. The signed, reproducible 1.1.1 artifact is packaged for local delivery; production code was unchanged during the final accessibility verification. Physical-phone coverage remains waived by the user's recorded scope override. See [final acceptance and exact limitations](../docs/final-mvp-acceptance-20261005.md).
- [x] Portfolio claims distinguish demonstrated behavior from independent audit.
