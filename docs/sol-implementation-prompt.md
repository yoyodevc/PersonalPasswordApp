# Implementation prompt for Sol

Copy the prompt below into Sol with this repository attached. This document does not start a new task.

---

Build the Password Manager / Security Dashboard for my Android phone using this repository's revised plan. This handoff is intended for GPT-5.6 Sol. Prioritize security, maintainability, and verifiable portfolio claims. Perform one checklist task per turn.

## Inputs and work rules

Follow AGENTS.md and my current instructions. tasks/plan.md and tasks/todo.md contain the revised roadmap; docs/password-app-design.md is the previous detailed design and must be reconciled in Task 0 before implementation. The revised roadmap takes precedence where they conflict. Read only relevant sections, search before source reads, respect the three-file reading limit, and ask before additional reads when required. Skill reads also count toward that limit; split initial reading across authorized steps if needed. Preserve existing work; these documents do not assert that the repository is empty.

Use the ponytail skill in full mode for coding: smallest correct implementation, native APIs, explicit dependencies, few files, no speculative architecture. Never simplify away security, data-loss protection, accessibility, or meaningful verification.

Implement the first incomplete task with satisfied dependencies. Finish one task, run its focused checks, record results, report, and stop. Do not build the whole backlog in one turn unless I explicitly override the one-change-at-a-time rule. My next “continue” authorizes the next task.

Ask before installing SDKs, dependencies, plugins, or other tools. Identify exact missing prerequisites. Do not publish, sign with an invented production identity, install on my phone, or launch additional tasks without appropriate authorization.

## Platform and stack

Android phone, Android 10+ assumption, and the current stable Expo SDK with an Android target that satisfies current release requirements (API 36 or newer at the planning baseline). Use strict TypeScript, React Native, Expo Router, React context/reducer and hooks, expo-crypto, expo-file-system, expo-document-picker, expo-screen-capture, and expo-clipboard. Use Jest for pure TypeScript and focused device/UI checks for platform behavior.

Use an Expo development build because durable storage and supported native cryptography may require local Android integration. Keep the Kotlin module limited to platform storage/security adapters, with no UI, business rules, or custom cryptographic algorithm. Task 0 must verify a maintained Argon2id implementation compatible with the existing toolchain; ask before installing it. Follow Expo Continuous Native Generation/config-plugin patterns; do not manually maintain generated native files unless the selected workflow explicitly requires it.

Android remains the client deliverable. Keep the local milestones offline; introduce network permission at Task 16 and accounts/backend storage at Tasks 17–18 only. Do not add unrelated state frameworks, component kits, generic repository layers, or speculative modules. Preserve compatible installed versions rather than upgrading to fulfill this plan.

## Security and storage requirements

Implement the revised versioned envelope and schema specified in Task 0. One encrypted local vault in noBackupFilesDir; all user content/labels/settings encrypted; search and security analysis only in unlocked memory. Sync only the encrypted envelope.

Use Argon2id with the salt, measured parameters, and parser bounds specified in Task 0 to derive a wrapping key; generate a separate random 256-bit vault key on the client. Verify published vectors and non-ASCII behavior. Do not trim, normalize, or truncate passwords. Retain bounded PBKDF2 legacy decoding only if existing vaults require migration; preserve a recoverable original before committing the new format. No silent security downgrade for performance.

Use supported AES-256-GCM APIs, a fresh 12-byte nonce for every encryption, a 128-bit tag, and the specified authenticated context. Encrypt the vault key under the wrapping key and vault content under the vault key with independent nonces. Confirm installed APIs before implementation; report incompatibilities rather than adding an unreviewed package. Authenticate before JSON parsing. No custom cryptographic primitives, separate verifier, plaintext secret file, stored master password, or device-bound sole recovery key. Never claim audit certification.

Bound file streams, iteration counts, lengths, entry counts, fields, and JSON depth. Reject duplicate fields, unknown formats, and tampering without modifying source files. Never deserialize unauthenticated content.

Use a promise-based TypeScript operation gate and the local module's Android AtomicFile commits, encrypted explicit previous-generation preservation, refusal of initial overwrite, and safe recovery. Pass ciphertext only to storage methods. AtomicFile's internal backup is not the user recovery copy. Failed commits must preserve the last saved vault and not mark edits saved.

Use an explicit React session reducer/context. Every operation checks unlocked state; asynchronous results carry a generation invalidated by lock. Conceal UI whenever AppState leaves active; lock on genuine background/screen lock/idle; distinguish rotation where Android lifecycle events require it; never persist or rehydrate secrets. Finish/rollback an in-progress file commit safely without delaying concealment. Process death starts locked.

Keep INTERNET permission absent until Task 16. No Expo Updates runtime downloads, analytics, secret logs, exported vault provider, broad storage access, or OS auto-backup of vault data. Configure private/no-backup storage and transfer exclusions through app configuration or a narrow config plugin. Activate expo-screen-capture protection before sensitive routes render in the actual release app. Use secureTextEntry and conservative autofill/content-type settings; acknowledge OS/keyboard limitations.

## MVP behavior

- Create/confirm master password with clear no-recovery explanation.
- Unlock and manage title/username/password/URL/notes/favorite login records.
- Search/favorite filter, explicit save, confirmed deletion, complete empty/error states.
- Masked timed reveal; Android-sensitive clipboard copy with best-effort conditional expiry.
- expo-crypto password generator using unbiased rejection sampling, 24-character default, configurable 16–128 length and character groups.
- Manual, idle, background, and screen-lock protection; discard unsaved drafts on security lock with prior editor notice.
- Reauthenticated master-password change by rewrapping the vault key with fresh salt/nonce and commit-before-switch semantics; old encrypted backups keep their old password.
- Encrypted export using a temporary ciphertext file and Android share/save flow; restore with expo-document-picker and expo-file-system, bounded reads, authenticate before destructive confirmation, preserve current data, finish locked.
- Accessible React Native screens, light/dark themes, TalkBack, large fonts, 48dp targets, safe-area/keyboard handling and landscape.

Copy must use Expo Clipboard's sensitive option when supported; otherwise implement only that flag in the local module and fail visibly if protected copy is unavailable. It must remain usable when switching apps to paste. Do not clear it merely because the vault backgrounds. Attempt expiration while permitted and on return, and preserve a newer clip. Explain Android's background/process-death limitations; do not build a service to promise impossible exact cleanup.

Lock before opening external share/document pickers and require unlock after return. Export only ciphertext and remove temporary export files in finally blocks. A selected destination may be cloud-backed and writes may be non-atomic; keep this export flow separate from later encrypted sync. Restore uses the backup's password. Old backups retain old passwords/deleted records. Before sync exists, uninstall/clear-data/phone loss requires an external backup.

After the local vault tasks, follow Tasks 11–23 for folders/tags, secure notes, local strength/reuse analysis, opt-in breach checks, accounts, encrypted sync, account TOTP MFA/recovery, device sessions, and security evidence. Account recovery cannot decrypt a forgotten-master-password vault; session revocation cannot erase an offline copy. Do not add biometrics, autofill providers, sharing, stored TOTP credentials, attachments, history/trash, plaintext export, or an updater.

## Design and evidence

Use a restrained mobile-first React Native layout with list/search/favorites, detail/editor routes, settings, and a clear lock action. Use core native components and a small theme module before adding UI dependencies. Never put secrets in toast text, navigation params, persisted state, or unmasked accessibility announcements.

Use only synthetic records for screenshots. Capture through a separate clearly designated demo build; keep screen protection enabled in the real release artifact and verify that artifact. Do not introduce a real-app security-disable toggle.

Use tasks/todo.md acceptance criteria. Run the narrowest meaningful test per task. Crypto tests include tampering, bounds, and known-answer vectors; storage tests include failed commit; AppState tests include background/process death and late callbacks. The local module and Expo device APIs need Android development-build checks, not only Jest mocks. Never claim unavailable real-device tests passed.

Follow AGENTS.md on failures: one targeted fix attempt, then report if still failing. Do not repeat passing checks, skip failing tests, weaken thresholds, or install new test tools without permission. Ask for +full before a complete suite.

At the release task provide the APK/build instructions, user-approved signing approach, README, security/threat-model limitations, backup/restore guide, synthetic screenshots, architecture overview, and actual verification/device evidence. Keep signing keys outside version control. External publication is separate.

After each task report under 150 words: completed task, important files, check result, and any concrete blocker. Then stop. Begin with Task 0; do not start coding until its specification conflicts are resolved. For each subsequent task identify actual source paths and the narrowest meaningful check before editing. Mark acceptance items complete only with observed evidence; do not start the next task automatically.
