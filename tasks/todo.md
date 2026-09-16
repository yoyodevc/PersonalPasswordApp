# Password App — Android implementation checklist

Source of truth: [design](../docs/password-app-design.md). Complete one task per authorized change, run its focused check, record results, and stop. Proposed file names are not existing-code claims. S means about 1–2 files; M about 3–5; split larger tasks before coding.

## Phase 1 — foundation and risk proof

### 1. Build the minimal Expo shell — M

Dependencies: none. Likely files: package/app configuration, Expo Router layout/index, theme, test configuration.

- [ ] Use installed compatible tooling; ask before package/SDK installation; one strict-TypeScript Expo app with Expo Router and development-build configuration.
- [ ] Show a first-run/locked shell; no INTERNET permission; enable release screen protection and private backup exclusions.
- [ ] Verify: focused debug build, launch on available emulator/phone, inspect merged manifest; record device/toolchain.

### 2. Implement authenticated vault encoding — M

Dependencies: 1. Files: TypeScript models/envelope/crypto adapter, local Android KDF Expo module, crypto tests.

- [ ] Exact envelope/schema, bounded parsing and strict validation; native Android PBKDF2 bridge plus expo-crypto AES-GCM; no custom crypto algorithm.
- [ ] Synthetic fixture and UTF-8/non-ASCII known-answer vectors; benchmark derivation on target phone.
- [ ] Verify: focused crypto/tamper/bounds tests on Android minimum and target APIs; report unavailable devices.

### 3. Implement recoverable file commits — M

Dependencies: 2. Files: TypeScript VaultFileStore adapter, local Android AtomicFile Expo module, storage tests.

- [ ] Private no-backup storage, Mutex, AtomicFile, encrypted previous-generation copy; refuse initial overwrite.
- [ ] Preserve committed data on failed write/commit and expose explicit recovery.
- [ ] Verify: Android storage fault/reopen tests, interruption and failed-preservation scenarios.

### Checkpoint A

- [ ] Record authentication and failed-write evidence before moving to records.

## Phase 2 — first usable vault

### 4. Create and unlock — M

Dependencies: 3. Files: VaultSession, unlock screen/view model, session tests.

- [ ] Creation confirms master password and explains loss/recovery; every process starts locked.
- [ ] Unlock exposes content only after authentication; cancelled or stale completion never reopens the vault.
- [ ] Verify: create/restart/unlock, wrong password, corrupt file, cancellation, no saved-state leakage.

### 5. Implement lifecycle locking — M

Dependencies: 4. Files: VaultSession store/hook, root Expo Router layout with AppState integration, session tests.

- [ ] Manual/idle/background/screen-lock protections; conceal on pause, distinguish configuration recreation, check expiry before resume.
- [ ] Correct generation/commit-boundary behavior; no security-lock dialog; picker transitions lock and require unlock on return.
- [ ] Verify: rotation, multi-window, Home, screen lock, process death, stale callbacks, lock during save on Android.

### 6. Manage and find records — M

Dependencies: 5. Files: list/detail/editor screens and state holder, focused record tests.

- [ ] Validated add/edit/confirmed delete, explicit saves, visible failed-save state.
- [ ] Search/favorites/order, masked details, empty states, persistence after reopen.
- [ ] Verify: focused record test plus touch-driven add → save → lock → unlock → search walkthrough.

### Checkpoint B

- [ ] Record first usable end-to-end vault flow and absence of accessible secrets after lock.

## Phase 3 — complete MVP workflows

### 7. Reveal and copy — M

Dependencies: 6. Files: ClipboardController, detail state/UI, Android checks.

- [ ] Timed reveal; hide on navigation/pause; sensitive copy flag.
- [ ] Best-effort conditional expiry preserves newer clips and allows app-switch paste; document platform limits.
- [ ] Verify: API 29 and API 33+ preview, expiry, newer clip, background paste, process-death behavior.

### 8. Generate passwords — S

Dependencies: 6. Files: PasswordGenerator, tests; editor integration may be a separate small slice.

- [ ] expo-crypto random bytes with unbiased rejection sampling, length/group validation, defaults, no empty alphabet.
- [ ] Generated secret saved only on explicit Save and cleared on lock.
- [ ] Verify: focused alphabet/length/group/boundary tests and editor round trip; no flaky statistical test.

### 9. Change master password — M

Dependencies: 6. Files: VaultSession, settings flow, session tests.

- [ ] Reauthenticate/confirm, fresh salt/key/nonce, commit before key switch.
- [ ] Explain old-backup behavior and clear temporary secrets.
- [ ] Verify: new active vault rejects old password; new password succeeds; failed commit preserves old password; lock race.

### 10. Export and restore encrypted backups — M

Dependencies: 9. Files: document-picker settings flow, VaultFileStore/session, restore tests.

- [ ] Scoped document access; lock/re-unlock flow; ciphertext-only committed exports; bounded provider streams.
- [ ] Authenticate/validate candidate, destructive confirmation, preserve active file, atomic replacement, finish locked.
- [ ] Verify: clean-install round trip, bad password/tamper, cancellation, partial export, failed preservation, restored password.

### Checkpoint C

- [ ] Record password-change failure recovery and complete external backup restore.

## Phase 4 — portfolio finish

### 11. Polish React Native UI and accessibility — M

Dependencies: 7, 8, 10. Files: shared theme, screen refinements, accessibility evidence.

- [ ] Consistent React Native light/dark theme and complete loading/empty/error states.
- [ ] TalkBack, 48dp targets, 200% fonts, landscape, insets and keyboard behavior.
- [ ] Verify: focused visual/accessibility walkthrough; synthetic screenshot capture process keeps actual release screen protection intact.

### 12. Package and document — M

Dependencies: 11. Files: release configuration, README, SECURITY, verification record, demo assets.

- [ ] Reproducible APK build and user-approved signing setup; no keys in repository; no unsolicited publishing.
- [ ] Setup/build/use, threat model, backup/restore, limitations, architecture, screenshots, vulnerability-review evidence.
- [ ] Verify: release build, merged-manifest/screen protection checks, real-phone offline walkthrough and defined security/recovery checks. Ask for +full if a complete suite is needed.

### Completion

- [ ] MVP acceptance has evidence; unresolved security/data-loss defects block release.
- [ ] Portfolio claims distinguish demonstrated behavior from independent audit.
