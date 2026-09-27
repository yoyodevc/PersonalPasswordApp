# Password App — Android product and engineering specification

Status: version 2 design approved for implementation planning. Existing source already contains the version 1 local vault, lifecycle, records, backup, clipboard, generator, and autofill work. Those features require focused verification before their checklist items can be marked complete.

## 0. Capability map and build order

| Module | Responsibility | Depends on |
|---|---|---|
| `local-vault` | Argon2id envelope, migration, atomic storage, records, notes, folders/tags | — |
| `local-audit` | Strength and reuse analysis, dashboard | `local-vault` |
| `breach-check` | Opt-in Pwned Passwords range lookup | `local-audit` |
| `account-sync` | Supabase account, ciphertext storage, conflict handling, sync-device grants | `local-vault` |
| `account-mfa` | Supabase TOTP enrollment and AAL2 enforcement | `account-sync` |
| `portfolio-evidence` | Threat model and synthetic proof | all above |

Build order: `local-vault` → `local-audit` → `breach-check`; then `account-sync` → `account-mfa` → `portfolio-evidence`. The local vault stays useful without an account.

Baseline: 2026-09-16. Confirmed platform: Android phone. Assumptions: Android 10+ (API 29+), one user, one local vault. These are proposed requirements, not descriptions of existing code.

## 1. MVP

Primary journey: create vault → add login → lock → unlock → search → copy → export encrypted backup.

| Feature | Required behavior |
|---|---|
| Create vault | Confirm master password; explain no reset/recovery backdoor; refuse overwriting an existing vault |
| Unlock | Every process launch starts locked; authentication failure never modifies the file |
| Login records | Add/view/edit/confirmed delete; title, username, password, URL, notes, favorite |
| Search | In-memory title/username/URL search and favorites filter; stable title ordering |
| Reveal | Mask initially; explicit reveal expires after 15 seconds and hides on navigation or loss of foreground |
| Copy | Deliberate copy with Android sensitive flag; attempt conditional expiration after 20 seconds; disclose background limitations |
| Generator | 24-character default; 16–128 length; selectable uppercase/lowercase/digits/symbols; cryptographic randomness |
| Lock | Manual, default five-minute foreground inactivity (1/5/15-minute choices), app background, screen lock; process death always loses session |
| Change master password | Reauthenticate old password, confirm new, atomically re-encrypt, explain retained old backups |
| Backup/restore | Encrypted export through Android's document picker; authenticate restore before confirmed replacement; preserve current encrypted file first |
| Settings/help | Timeout, backup, restore, password change, storage/recovery explanation, security limitations |

The completed product adds encrypted sync, account TOTP MFA, folders/tags, secure notes, local strength/reuse analysis, and opt-in breach checks after the local vault is stable. It excludes biometrics/PIN unlock, browser extensions, sharing, stored TOTP secrets, attachments, password history, trash, plaintext import/export, analytics, remote icons/fonts, remote wipe, and an updater. Preserve the existing autofill implementation, but do not expand it during this roadmap.

### Input and capacity limits

- Target 1,000 entries comfortably; maximum 10,000 entries and 16 MiB decrypted JSON.
- Title required, at most 200 characters; username 1,024; URL 2,048; site password 4,096; login notes 16,384; secure-note body 65,536. Site password is required for login records. Folder/tag names are 1–100 characters; at most 100 folders, 500 tags, 10,000 records, and 20 tags per record.
- Master password: 15–128 Unicode scalar values, at most 1,024 UTF-8 bytes. Accept paste/spaces; recommend at least five randomly chosen words; avoid forced symbol patterns.
- Preserve exact password content. No trimming, normalization, silent truncation, or capitalization changes. Reject malformed Unicode. Confirmation and unlock must derive from identical UTF-8 semantics.
- Validate at service/storage boundaries as well as forms. Length is not proof of master-password strength.

## 2. Recommended technology

| Concern | Choice | Rationale |
|---|---|---|
| Language/build | Strict TypeScript, React Native, current stable Expo SDK | Fast React development with a native Android artifact |
| Navigation/UI | Expo Router + React Native core components | File-based navigation and accessible native controls |
| State | React context/reducer for the vault session; local component state for forms | One explicit session without a state-management package |
| Expo APIs | expo-crypto, expo-file-system, expo-document-picker, expo-screen-capture, expo-clipboard | Maintained device APIs aligned to the Expo SDK |
| Native boundary | Existing local Android Expo module in Kotlin | Argon2id adapter plus existing AtomicFile/clipboard/backup/autofill adapters |
| Serialization | JSON with explicit TypeScript validation functions | Small versioned schema without a runtime validation framework |
| Tests | Jest for pure TypeScript; focused Android integration and React Native UI tests | Covers parsing plus real native/lifecycle behavior |
| Distribution | Expo development build during development; signed Android preview/release APK | Expo Go cannot contain the local native module |

Use the installed Expo 57 / React Native 0.86 application. Do not upgrade it for this roadmap. The local vault needs no backend. Later account/sync tasks use Supabase Auth, Postgres Row Level Security, and an Edge Function only where server-side session inspection or revocation is required. Do not add Redux, Zustand, NativeWind, a component kit, or a general dependency-injection framework.

Assume Android 10+ (API 29); use the target API generated by the chosen current Expo SDK, at least API 36 for a Play submission at this baseline. Recheck release requirements before distribution. Play publication itself is outside this task. [Android target requirements](https://developer.android.com/google/play/requirements/target-sdk)

Use an Expo development build, not Expo Go: the app already has a local native module. Task 2 requires approval to add `com.lambdapioneer.argon2kt:argon2kt:1.6.0` to that module. It supports Android API 21+ and Argon2id through a JNI binding; call it through the existing Expo module and do not implement Argon2. Later Supabase tasks require separate approval for the compatible JavaScript client and `expo-secure-store`. [Argon2Kt](https://github.com/lambdapioneer/argon2kt), [Expo development builds](https://docs.expo.dev/develop/development-builds/introduction/)

## 3. Security model

### Assets, boundaries, and limitations

Assets: credentials/notes, master password, encryption key, decrypted session, backup contents, and integrity of saved changes.

| Threat / boundary | Defense | Remaining limitation |
|---|---|---|
| Copied vault/backup | Expensive salted derivation + authenticated encryption | Offline guessing still depends on password strength |
| Malicious or damaged file | Bounded envelope parser, authenticated header/content, schema validation | Valid old files can be replayed; no rollback detection |
| Other ordinary apps | Private app sandbox; no exported data components or broad storage permissions | Root, OS compromise, accessibility abuse, and malicious keyboards can expose secrets |
| Unattended unlocked phone | Inactivity/background/screen-lock locking; masked fields | Unlocked app memory necessarily contains credentials |
| Screenshots/recents | FLAG_SECURE and concealed UI during transitions | No claim of defeating a compromised OS or external camera |
| Clipboard recipient | Sensitive flag and best-effort conditional cleanup | Other apps/keyboard/OS may retain a copied secret |
| Interrupted write/restore | Atomic commit and encrypted recovery copy | Phone loss/disk failure requires an external backup |
| External document provider | Treat streams/metadata as hostile, cap bytes, authenticate first | Chosen providers may store encrypted exports in the cloud |

Keep INTERNET permission absent through the local-vault and local-audit modules. Enable it only for the explicit breach-check/account-sync tasks. No analytics, crash-upload SDK, secret logs, external-storage active vault, secret deep-link payloads, or exported vault provider. Launcher activity may be exported as required; all unnecessary exported components stay disabled. Do not persist secrets in Bundles, SavedStateHandle, rememberSaveable, preferences, notifications, or logs.

Use secureTextEntry, appropriate autofill/content-type settings, and avoid persisting editor text through navigation params or state rehydration. Activate expo-screen-capture protection before rendering sensitive routes and keep it enabled in release builds. [Expo screen capture](https://docs.expo.dev/versions/latest/sdk/screen-capture/), [Android secure activities](https://developer.android.com/security/fraud-prevention/activities)

JVM strings, garbage collection, keyboards, OS memory management, and process inspection prevent guaranteed plaintext erasure. Clear mutable arrays and UI references promptly, without promising complete memory sanitization. This is a portfolio implementation, not an independently audited password manager.

### Cryptographic suite

Version 2 generates a random 32-byte vault key on the Android client. Argon2id v1.3 derives a 32-byte wrapping key from the exact UTF-8 master-password bytes and a random 16-byte salt. The wrapping key encrypts only the vault key; the vault key encrypts the payload. The server never receives the master password, wrapping key, vault key, or plaintext payload.

Use Argon2Kt 1.6.0 in the existing native module with mode Argon2id. Initial candidate parameters are 65,536 KiB memory, 3 iterations, parallelism 1, and 32-byte output. Before fixing defaults, benchmark 32/64/96 MiB at 2 and 3 iterations on the minimum supported and target phones, off the main thread. Choose the strongest setting whose median unlock is at most 1 second on the target and at most 2 seconds on the minimum device. Incoming bounds, checked before allocation: memory 19,456–262,144 KiB, iterations 2–10, parallelism 1–4, salt exactly 16 bytes, output exactly 32 bytes. Serialize derivations. Never silently lower stored parameters.

Use supported AES-256-GCM APIs with independent fresh 12-byte nonces and 16-byte tags for key wrapping and payload encryption. Key-wrap AAD is the immutable format/KDF fields plus vault ID and ASCII purpose `ppvault:key-wrap:v2`. Payload AAD is format/cipher, vault ID, payload nonce/length and ASCII purpose `ppvault:payload:v2`; it excludes KDF fields and the wrapped key so a password change can rewrap without re-encrypting the payload. Use cryptographic randomness for salts, nonces, keys, IDs, and password generation. Never use `Math.random`.

Precisely, key-wrap AAD is ASCII `ppvault:key-wrap:v2` followed by v2 header bytes `[0,72)`. Payload AAD is ASCII `ppvault:payload:v2` followed in order by header bytes `[0,10)`, `[11,12)`, `[40,56)`, and `[72,88)`. Ranges are zero-based and half-open. These byte sequences are frozen format inputs, with no separators or decoded field reserialization.

No separate verifier, stored master password, recovery backdoor, or password hint. Successful authenticated key unwrapping verifies the password. Keep the vault key only while unlocked and clear mutable native buffers promptly; do not promise JavaScript heap erasure. A master-password change derives a fresh wrapping key and writes a fresh salt/wrapping nonce/tag before switching state. It does not rotate the vault key or revoke stolen copies.

Android Keystore does not replace the master-password scheme: a device-bound sole key would make exported backups nonportable. No persisted Keystore unlock key in the MVP. A later biometric-unlock feature would require a separate design for hardware-backed key wrapping, invalidation, and master-password fallback.

### Session and lifecycle

Explicit states: NoVault, Locked, Unlocking, Unlocked, Saving, Locking. Invalid files show recovery/error UI without overwriting data. Vault operations enforce state independently of button enablement.

- Use one React context/reducer session and a promise-based operation gate around commits/key changes. The native module performs KDF and file work off the Android main thread. A single-process app is sufficient; do not add services.
- Every asynchronous operation captures a session generation. Lock invalidates the generation, hides UI immediately, and prevents late results from restoring decrypted state.
- Conceal sensitive UI when React Native AppState leaves active. Lock on genuine background, screen/device lock where observable, and idle timeout. Keep session state in memory only; never persist or rehydrate it. Test rotation, multi-window, interruption, and real background separately.
- Lock before launching expo-document-picker; require unlock again on return before vault operations. Persist only minimum pending action metadata, never plaintext, a password, or a key. Screen transitions must never show stale vault content.
- Lock cancels work before the commit boundary; an already-started atomic commit completes or rolls back before buffers are released. Concealment never waits for storage.
- Save is explicit. Failed saves remain visibly unsaved while unlocked. Security locking discards unsaved drafts without a blocking dialog; tell the user this in the editor.
- Measure idle time using a monotonic clock exposed by the platform or a small native helper, driven by actual input. Check expiry on resume before rendering secrets. Process death always starts locked.
- Wrong-password/tamper errors stay generic. A bounded UI retry delay is reasonable but does not protect a stolen file from offline guessing.

### Clipboard and generator

Use expo-clipboard's sensitive-content option if the selected stable SDK exposes it. If it does not, add that single capability to the local Android Expo module using ClipDescription.EXTRA_IS_SENSITIVE; do not silently perform an ordinary copy. This suppresses sensitive previews but cannot prevent all recording. [Expo Clipboard](https://docs.expo.dev/versions/latest/sdk/clipboard/), [Android clipboard handling](https://developer.android.com/privacy-and-security/risks/secure-clipboard-handling)

Attempt clearing after 20 seconds while allowed and when returning to foreground after expiry. Track a random per-copy marker in ClipDescription extras; clear only if the current clip still bears that marker. Android clipboard APIs do not offer an atomic compare-and-clear, so document the residual race and keep check/clear adjacent. Never clear a visibly different newer clipboard value.

Do not clear immediately when the user backgrounds the app after copying: they need to paste into the destination. Lock the vault while allowing that copied item its timeout. Manual lock may attempt immediate conditional cleanup. Android can restrict background clipboard access or kill the process; an exact 20-second deletion guarantee is impossible. Android 13+ also has OS cleanup, with OS-controlled timing. No foreground service or WorkManager solely to pretend to guarantee clipboard expiry.

Generator: obtain random bytes from expo-crypto and use rejection sampling to map them uniformly to the selected alphabet; reject a whole candidate missing an enabled group. At least one group must be enabled. Generated content remains unsaved memory until explicit Save; clear on lock. Do not use Math.random or invent a strength score.

## 4. Data and storage

### Model and location

Active file: noBackupFilesDir/vault.ppvault, app-private. Payload schema 2 contains `schemaVersion`, `vaultId`, `createdUtc`, `updatedUtc`, `settings`, `folders`, `tags`, and `records`. Folders and tags have unique UUID, name, creation time, and update time. Every record has unique UUID, discriminant `login` or `secureNote`, title, optional folder UUID, unique tag UUID list, favorite, creation time, and update time. Login data contains username, password, URL, and notes. Secure-note data contains body. Schema 1 login entries decode to schema 2 records with no folder/tags; migration occurs in memory before the v2 envelope commit.

Require unique IDs, valid UTC timestamps, expected types, supported schema, bounded fields/entry count. Reject duplicate JSON fields and excessive nesting (maximum 16) using a bounded supported parser/validation path; no polymorphic class loading. All user content/settings are encrypted. File size and file timestamps still leak coarse information.

### Envelope v1 and v2

A small application-defined format, not an audited industry interchange standard. Freeze with a synthetic test fixture.

| Offset | Bytes | Value |
|---|---|---|
| 0 | 8 | ASCII PPVAULT1 |
| 8 | 2 | Envelope version 1, unsigned little-endian |
| 10 | 1 | KDF ID 1 = PBKDF2-HMAC-SHA-256 |
| 11 | 1 | Cipher ID 1 = AES-256-GCM |
| 12 | 4 | Iterations, unsigned little-endian |
| 16 | 16 | Salt |
| 32 | 12 | Nonce |
| 44 | 4 | Ciphertext length, unsigned little-endian |
| 48 | variable | Ciphertext, maximum 16 MiB |
| 48 + length | 16 | GCM tag |

Header bytes 0–47 are authenticated exactly as stored. Total size must be 64 + ciphertext length, using checked arithmetic. Reject unknown versions/algorithms, invalid iteration bounds, oversized/truncated content, and trailing bytes before expensive processing. Authenticate fully before JSON decoding. No compression, salvage of unauthenticated content, or downgrade fallback.

Version 1 remains the bounded PBKDF2 reader described above and must not be used for new vaults after v2 ships. Envelope v2 uses this fixed binary layout:

| Offset | Size | Field |
|---:|---:|---|
| 0 | 8 | ASCII magic `PPVLT002` |
| 8 | 2 | Envelope version 2, unsigned little-endian |
| 10 | 1 | KDF ID 2 = Argon2id v1.3 |
| 11 | 1 | Cipher ID 1 = AES-256-GCM |
| 12 | 4 | Argon2 iterations, unsigned little-endian |
| 16 | 4 | Argon2 memory KiB, unsigned little-endian |
| 20 | 4 | Argon2 parallelism, unsigned little-endian |
| 24 | 16 | Salt |
| 40 | 16 | Vault UUID bytes |
| 56 | 12 | Key-wrapping nonce |
| 68 | 4 | Wrapped-key length; exactly 48 |
| 72 | 12 | Payload nonce |
| 84 | 4 | Payload ciphertext length |
| 88 | 48 | Wrapped vault key: 32-byte ciphertext + 16-byte tag |
| 136 | variable | Payload ciphertext |
| 136 + length | 16 | Payload GCM tag |

Total size is `152 + payload ciphertext length`, using checked arithmetic. Reject unknown algorithms, unreasonable Argon2 values, wrong wrapped-key length, oversize/truncated input, UUID mismatch, and trailing bytes before derivation. Authenticate the wrapped key before payload authentication; authenticate the payload before JSON decoding.

Migration is one-way after a successful v1 unlock: validate the v1 payload, generate a new vault key/salt/nonces, encode v2, preserve the complete encrypted v1 file as the recoverable previous generation, atomically commit v2, reopen/authenticate v2, then switch the session. A failure before commit leaves v1 active. If commit succeeds but reopen fails, stay locked and reread the committed file on the next unlock; the preserved v1 file remains available for explicit recovery. Backups remain in their original format and password. Unknown versions leave the source untouched.

### Atomic save and recovery

The local Android Expo module exposes narrow read/commit/recover methods backed by Android AtomicFile startWrite/finishWrite/failWrite. TypeScript serializes calls through one operation gate because AtomicFile does not provide locking. Pass ciphertext bytes only; never send passwords, keys, or plaintext into the storage method. Do not acknowledge success until the native promise resolves. Test actual failure behavior instead of inventing a JavaScript journal. [AtomicFile reference](https://developer.android.com/reference/android/util/AtomicFile)

Before replacing an existing authenticated committed vault, atomically save its encrypted bytes as vault.previous.ppvault. If preservation fails, abort the new save. This explicit previous-generation file is separate from AtomicFile's internal temporary/backup files; do not assume its internal backup survives successful writes. Initial creation refuses existing data.

On failure retain the last committed state. On startup let AtomicFile resolve its own internal recovery; never promote arbitrary temporary files. If the active file fails authentication, offer explicit validated recovery from the previous version. Do not silently show old data as current. Interrupted replacement tests must run on Android, not only desktop JVM mocks.

### Android backups, exports, and restore

Keep active/recovery files in noBackupFilesDir, disable app backup with allowBackup=false, and define compatible legacy and Android 12+ exclusion rules for cloud/device transfer. Verify behavior on supported APIs; OEM transfer behavior varies, so do not rely only on the manifest boolean. [Android backup rules](https://developer.android.com/identity/data/autobackup)

Manual export uses expo-file-system to create a temporary encrypted copy and Android's share sheet for the user to save/send it, or a narrowly scoped local module if the selected Expo SDK cannot create a destination document. The user may choose a cloud-backed destination, so explain that choice. No broad storage permission, automatic upload, or background sync. Export only a committed snapshot after re-unlocking; warn that unsaved changes are excluded. Provider writes may be non-atomic; report failures and always remove the temporary encrypted export afterward. [Expo FileSystem](https://docs.expo.dev/versions/latest/sdk/filesystem/)

Restore uses expo-document-picker with copyToCacheDirectory enabled, then reads through expo-file-system. Bound the actual bytes read regardless of provider metadata, authenticate using the backup password, validate schema, then show record count/date and request explicit replacement confirmation. Preserve the active encrypted file to a distinct internal recovery file; stop if that fails. Commit through the normal atomic module and return locked. Delete the cached candidate in a finally block. Explain that the backup's password becomes active. Cancelled/failed restore leaves current data usable. [Expo DocumentPicker](https://docs.expo.dev/versions/latest/sdk/document-picker/)

Password change reauthenticates the old password, derives a fresh wrapping key with a fresh salt, rewraps the existing vault key using a fresh nonce, and changes wrapping state only after successful commit and reopen. Failure before commit leaves the old password working. If commit succeeds but reopen fails, stay locked and reread the committed file on the next unlock; its password may already have changed.

Existing backups/recovery copies remain decryptable with their original password and may contain deleted records. Changing the master password cannot revoke a stolen copy; rotate the actual site passwords after compromise. Secure deletion is not guaranteed on flash storage.

No password-reset backdoor. Uninstalling, clearing app data, or losing the phone destroys local copies; make an external encrypted backup and test restore on a clean installation with synthetic data. No password plus no usable recovery path means permanent loss.

## 5. Application structure

Proposed responsibilities; create files as needed, not empty scaffolding.

```text
app/                         Expo Router routes
  _layout.tsx                providers, lifecycle, screen protection
  index.tsx                  first-run / unlock
  vault/                     list, detail, editor
  settings.tsx
src/
  model/                     VaultDocument, LoginEntry, validation
  security/                  envelope, Expo crypto adapter
  storage/                   vault file adapter
  session/                   reducer/context and operation gate
  platform/                  clipboard and lifecycle adapters
  generator/                 password generator
  ui/                        shared accessible components and theme
modules/vault-native/        local Expo module: Android PBKDF2 + AtomicFile
__tests__/                   focused TypeScript tests
androidTest-or-e2e/          focused device checks if the chosen runner needs it
docs/                        design, handoff, verification evidence
tasks/                       plan and checklist
```

Routes render state and dispatch intent; the session reducer enforces lock/operation rules; the crypto adapter owns authenticated format; the storage adapter alone calls the local module. React components never read vault files or retain keys. Pass concrete dependencies from the root layout. Add a clock or storage seam only for a real failure test. No Redux/Zustand, event bus, generic repository hierarchy, DI container, speculative cross-platform layer, or monorepo.

## 6. Portfolio-quality interface

Use React Native core components with a small theme module: restrained neutral surfaces, one accent color, consistent 8dp spacing, readable type, and light/dark themes. Phone navigation: vault list with search/favorites → detail → editor; settings from the top bar; prominent manual lock. Use a reachable Add action and keep destructive controls away from Copy/Save.

Implement first-run, locked, unlocking, empty, no-result, loading, editing, saving, validation failure, failed save, corrupt/unsupported file, backup success, and restore confirmation states. Never put passwords in snackbars or accessibility announcements. Ensure TalkBack can identify controls without reading masked passwords automatically.

Support 48dp touch targets, React Native accessibility roles/labels, TalkBack, visible focus for external keyboards, sufficient contrast (4.5:1 normal text, 3:1 large text/controls), font scaling to 200%, landscape, narrow screens, safe areas, system bars, and keyboard avoidance. Honor reduced-motion settings. Use native components before custom drawing.

Portfolio screenshots must use a separately installed demo build containing synthetic data only. That build may permit capture explicitly; keep FLAG_SECURE enabled in the actual vault build and test the release artifact's protection. Do not add a user-accessible security-disable switch to the real app. Document the screenshot process.

## 7. Verification and release bar

- Crypto: TypeScript format tests plus Android integration vectors for the native KDF and expo-crypto, including non-ASCII passwords; exact whitespace round trips; wrong password; modified header/ciphertext/tag; new nonce; bounded/truncated/unknown envelope.
- Storage: failed staging/finish, disk-full simulation, process interruption, previous-version recovery, refused overwrite, reopen after commit.
- Session: locked-operation rejection; idle/background/screen-lock; configuration change vs genuine background; process death; stale async callbacks; lock during save.
- Core UI: React Native CRUD/search/favorites, masked reveal, failed save, generator configuration, empty/error states, TalkBack/font scaling.
- Clipboard: sensitive preview handling, foreground expiry, intervening copy, app switch for paste, process death/background restrictions on API 29 and API 33+.
- Recovery: wrong/corrupt/unsupported backup, cancelled confirmation, failed preservation, partial provider write, password change failure, clean-install restore.
- Leakage: synthetic sentinel secrets absent from vault/recovery/temp files, logs, saved state, backup payloads, version control, and release screenshots/recents.
- Release: focused Expo development/release build, real-phone offline smoke test, minimum/target API coverage, generated manifest inspection, JavaScript/native dependency review, signed APK provenance, accurate setup/security/restore docs.

Run the narrowest meaningful checks per task. Run release-specific security/recovery checks once; request +full before a complete suite per AGENTS.md. Record actual devices/API levels and results; an emulator-only check is not a real-phone claim. Never disable tests to hide failures. Release signing keys stay outside version control; use the user's signing setup or ask for it. Publishing/installing on the phone requires the appropriate user authorization and available device access.
