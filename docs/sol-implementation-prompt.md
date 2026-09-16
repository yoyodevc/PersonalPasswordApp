# Implementation prompt for Sol

Copy the prompt below into Sol with this repository attached. This document does not start a new task.

---

Build the Password App for my Android phone using this repository's plan. Prioritize security, maintainability, and a polished portfolio result.

## Inputs and work rules

Follow AGENTS.md and my current instructions. Use tasks/plan.md, docs/password-app-design.md, and tasks/todo.md as the source of truth. Read only relevant sections, search before source reads, respect the three-file reading limit, and ask before additional reads when required. Skill reads also count toward that limit; split initial reading across authorized steps if needed. Preserve existing work; these documents do not assert that the repository is empty.

Use the ponytail skill in full mode for coding: smallest correct implementation, native APIs, explicit dependencies, few files, no speculative architecture. Never simplify away security, data-loss protection, accessibility, or meaningful verification.

Implement the first incomplete task with satisfied dependencies. Finish one task, run its focused checks, record results, report, and stop. Do not build the whole backlog in one turn unless I explicitly override the one-change-at-a-time rule. My next “continue” authorizes the next task.

Ask before installing SDKs, dependencies, plugins, or other tools. Identify exact missing prerequisites. Do not publish, sign with an invented production identity, install on my phone, or launch additional tasks without appropriate authorization.

## Platform and stack

Android phone, Android 10+ assumption, and the current stable Expo SDK with an Android target that satisfies current release requirements (API 36 or newer at the planning baseline). Use strict TypeScript, React Native, Expo Router, React context/reducer and hooks, expo-crypto, expo-file-system, expo-document-picker, expo-screen-capture, and expo-clipboard. Use Jest for pure TypeScript and focused device/UI checks for platform behavior.

Use an Expo development build, not Expo Go, because the security design requires one small local Android Expo module. That Kotlin module may only wrap Android SecretKeyFactory PBKDF2 and AtomicFile operations (plus the sensitive clipboard flag only if the chosen Expo Clipboard API lacks it). It must not contain UI, business rules, or a custom cryptographic algorithm. Follow Expo Continuous Native Generation/config-plugin patterns; do not manually maintain generated native files unless the selected workflow explicitly requires it.

No web/desktop/iOS deliverable, backend, account system, network permission, database, Redux/Zustand, component kit, styling framework, generic repository layer, event bus, or speculative module structure. Pin a compatible stable Expo/React Native toolchain using installed tooling when possible.

## Security and storage requirements

Implement the exact v1 envelope and JSON schema in docs/password-app-design.md. One encrypted vault in noBackupFilesDir; all user metadata/settings encrypted; search only in unlocked memory.

Use the local module's Android PBKDF2WithHmacSHA256 wrapper, random 16-byte salt, 32-byte key, creation default 1,000,000 iterations, and parser bounds 600,000–5,000,000. Pass explicit UTF-8 bytes across the bridge and verify non-ASCII behavior with fixed Android known-answer tests. Do not trim, normalize, or truncate passwords. Benchmark on the actual phone; no silent security downgrade for performance.

Use expo-crypto AES-GCM, a fresh 12-byte nonce from expo-crypto for every encryption, a 128-bit tag, and the exact header as authenticated additional data. Confirm the selected stable Expo SDK exposes the documented AES APIs before implementation; if it does not, stop and report the design incompatibility instead of adding an unreviewed crypto package. Authenticate before JSON parsing. No custom cryptographic primitives, separate verifier, plaintext secret file, stored master password, or device-bound sole recovery key. Document PBKDF2's tradeoff versus memory-hard Argon2id; do not claim equivalence or audit certification.

Bound file streams, iteration counts, lengths, entry counts, fields, and JSON depth. Reject duplicate fields, unknown formats, and tampering without modifying source files. Never deserialize unauthenticated content.

Use a promise-based TypeScript operation gate and the local module's Android AtomicFile commits, encrypted explicit previous-generation preservation, refusal of initial overwrite, and safe recovery. Pass ciphertext only to storage methods. AtomicFile's internal backup is not the user recovery copy. Failed commits must preserve the last saved vault and not mark edits saved.

Use an explicit React session reducer/context. Every operation checks unlocked state; asynchronous results carry a generation invalidated by lock. Conceal UI whenever AppState leaves active; lock on genuine background/screen lock/idle; distinguish rotation where Android lifecycle events require it; never persist or rehydrate secrets. Finish/rollback an in-progress file commit safely without delaying concealment. Process death starts locked.

No INTERNET permission, Expo Updates runtime downloads, analytics, secret logs, exported vault provider, broad storage access, or OS auto-backup of vault data. Configure private/no-backup storage and transfer exclusions through app configuration or a narrow config plugin. Activate expo-screen-capture protection before sensitive routes render in the actual release app. Use secureTextEntry and conservative autofill/content-type settings; acknowledge OS/keyboard limitations.

## MVP behavior

- Create/confirm master password with clear no-recovery explanation.
- Unlock and manage title/username/password/URL/notes/favorite login records.
- Search/favorite filter, explicit save, confirmed deletion, complete empty/error states.
- Masked timed reveal; Android-sensitive clipboard copy with best-effort conditional expiry.
- expo-crypto password generator using unbiased rejection sampling, 24-character default, configurable 16–128 length and character groups.
- Manual, idle, background, and screen-lock protection; discard unsaved drafts on security lock with prior editor notice.
- Reauthenticated master-password change with fresh salt/key/nonce and commit-before-switch semantics.
- Encrypted export using a temporary ciphertext file and Android share/save flow; restore with expo-document-picker and expo-file-system, bounded reads, authenticate before destructive confirmation, preserve current data, finish locked.
- Accessible React Native screens, light/dark themes, TalkBack, large fonts, 48dp targets, safe-area/keyboard handling and landscape.

Copy must use Expo Clipboard's sensitive option when supported; otherwise implement only that flag in the local module and fail visibly if protected copy is unavailable. It must remain usable when switching apps to paste. Do not clear it merely because the vault backgrounds. Attempt expiration while permitted and on return, and preserve a newer clip. Explain Android's background/process-death limitations; do not build a service to promise impossible exact cleanup.

Lock before opening external share/document pickers and require unlock after return. Export only ciphertext and remove temporary export files in finally blocks. A selected destination may be cloud-backed and writes may be non-atomic; explain this without adding automatic sync. Restore uses the backup's password. Old backups retain old passwords/deleted records. Uninstall/clear-data/phone loss requires an external backup.

No biometrics, autofill service, credential-provider integration, cloud sync, accounts, sharing, TOTP, attachments, history/trash, plaintext import/export, breach checks, or updater in this MVP.

## Design and evidence

Use a restrained mobile-first React Native layout with list/search/favorites, detail/editor routes, settings, and a clear lock action. Use core native components and a small theme module before adding UI dependencies. Never put secrets in toast text, navigation params, persisted state, or unmasked accessibility announcements.

Use only synthetic records for screenshots. Capture through a separate clearly designated demo build; keep screen protection enabled in the real release artifact and verify that artifact. Do not introduce a real-app security-disable toggle.

Use tasks/todo.md acceptance criteria. Run the narrowest meaningful test per task. Crypto tests include tampering, bounds, and known-answer vectors; storage tests include failed commit; AppState tests include background/process death and late callbacks. The local module and Expo device APIs need Android development-build checks, not only Jest mocks. Never claim unavailable real-device tests passed.

Follow AGENTS.md on failures: one targeted fix attempt, then report if still failing. Do not repeat passing checks, skip failing tests, weaken thresholds, or install new test tools without permission. Ask for +full before a complete suite.

At the release task provide the APK/build instructions, user-approved signing approach, README, security/threat-model limitations, backup/restore guide, synthetic screenshots, architecture overview, and actual verification/device evidence. Keep signing keys outside version control. External publication is separate.

After each task report under 150 words: completed task, important files, check result, and any concrete blocker. Then stop. Begin with Task 1 after satisfying reading and installation constraints.
