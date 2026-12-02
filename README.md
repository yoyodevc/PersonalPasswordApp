# Personal Password

Personal Password is an offline-first Android password manager built with React Native, Expo and TypeScript. Keep logins in a local encrypted vault, generate passwords, and optionally synchronize encrypted snapshots through Supabase. Your vault master password is separate from your online account credentials.

## Download and install

Download the signed **[Android APK v1.2.0](https://github.com/yoyodevc/PersonalPasswordApp/releases/download/v1.2.0/PersonalPasswordApp-1.2.0.apk)** from the [GitHub release](https://github.com/yoyodevc/PersonalPasswordApp/releases/tag/v1.2.0). Android 7.0 (API 24) or later is required. Open the APK on Android and allow installation from the application you used to download it when prompted.

The release uses the original application signing certificate. Before updating an existing installation, export an encrypted vault backup and keep its master password separately.

APK SHA-256:

```text
08c1ff8f803de916a98677d519769a31c14b0fb39ae2cd8080a65b09f354e4d8
```

## Features

- Create, search, favorite, edit and delete saved logins and secure notes; filter by folder and tag; reveal or copy credentials when unlocked. A copied password shows a countdown until the clipboard clears.
- Generate passwords and use the Android autofill integration.
- Lock the vault manually, on backgrounding or after inactivity; clipboard cleanup is conditional.
- Export and restore encrypted backups, and change the vault master password.
- Sign in to an optional Supabase account, manage an authenticator and authorized devices, and synchronize encrypted snapshots with explicit conflict choices.
- Check passwords on the Security tab: weak and reused password estimates, plus optional Have I Been Pwned breach checks that only run when you confirm them.
- A clean light and dark interface built from one set of design tokens, with 48dp touch targets, visible focus, large text support and TalkBack labels.

## How it works

The Android cryptography module uses Argon2id to derive a wrapping key from the vault master password. AES-GCM protects a randomly generated vault key and the encrypted records. The local vault is kept in private storage excluded from Android backup.

Sync sends the encrypted vault envelope and public metadata. It does not send the vault master password, vault keys or plaintext records. Supabase handles account authentication, MFA and device authorization; account recovery cannot unlock your vault. Use different account and vault passwords.

## Development

Install Node.js and npm, Java and the Android SDK, then clone this repository. Native Android modules require a development build and a connected Android device or emulator.

```text
npm ci
npm run verify
npx expo export --platform android
npm run android
```

`npm run android` builds and runs the Android application. `npm run verify` runs the project checks. Optional account sync requires a configured Supabase project and the database migrations in `supabase/migrations/`. No release signing keys live in this repository; see the [signing instructions](docs/release-signing.md) for release builds.

## Use

Create a master password. Add a login, then press **Save changes**. Search, favorite, edit, delete, reveal, and copy entries. The vault locks on background, timeout, or manual lock. Use **Settings → Backup** to export an encrypted backup or restore one. Recorded walkthroughs and their coverage limits are in the [native UI evidence](docs/task24-ui-evidence.md).

There is no recovery backdoor. Losing the master password loses the vault. See the [recovery and backup limitations](docs/security-boundary.md#limitations).

## Verification and security

The MVP checklist is complete within the agreed emulator scope. The [final acceptance record](docs/final-mvp-acceptance-20261005.md) identifies the delivered APK, native checks, accessibility evidence, reproducible builds and verification limits. Physical-phone coverage was waived. This verification is not an independent security audit or exhaustive coverage of every device and state.

Architecture and vault format: [design](docs/password-app-design.md).
Synthetic screenshots and capture instructions: [visual evidence](docs/synthetic-capture-process.md).
Source review, dependency advisories and unresolved risks: [vulnerability review](docs/vulnerability-review.md).

The v2 vault uses authenticated envelope parsing, bounded inputs and atomic replacement alongside the cryptography and locking described above. Read the [security boundary](docs/security-boundary.md) for threat assumptions and recovery limits; its earlier evidence entries should be read together with the dated final acceptance record.

The delivered APK passed signing verification and two fresh Linux container builds produced the same signed artifact hash. The signing-key recovery backup was verified separately. Cross-machine and Windows/Linux byte-for-byte reproducibility are not claimed. See [build reproducibility](docs/android-reproducibility-20261003.md) and [signing and recovery](docs/release-signing.md).

## Repository guide

| Location | Contents |
| --- | --- |
| `app/` | Application routes and screens |
| `src/vault/` | Vault state, encryption adapters, storage, backup, accounts and sync |
| `modules/password-crypto/` | Native Android cryptography module |
| `android/` | Native Android project |
| `supabase/` | Database migrations and server checks |
| `scripts/` | Configuration checks and build support |
| `docs/` | Design, security boundaries and verification evidence |
| `tasks/todo.md` | Project checklist |
