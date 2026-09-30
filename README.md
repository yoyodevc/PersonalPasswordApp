# Personal Password

Offline-first Android password vault. This is a development build, not an independent security audit.

## Run

```text
npm ci
npm run verify
npx expo export --platform android
npm run android
```

`npm run android` needs the Android SDK and a connected device or emulator. No release signing keys live in this repository.

## Use

Create a master password. Add a login, then press **Save changes**. Search, favorite, edit, delete, reveal, and copy entries. The vault locks on background, timeout, or manual lock. Use **Encrypted backup** for system-file export and restore. Recorded walkthroughs and their coverage limits are in the [native UI evidence](docs/task24-ui-evidence.md).

There is no recovery backdoor. Losing the master password loses the vault. See the [recovery and backup limitations](docs/security-boundary.md#limitations).

## Security status

Architecture and vault format: [design](docs/password-app-design.md).
Synthetic screenshots and capture instructions: [visual evidence](docs/synthetic-capture-process.md).
Source review, dependency advisories and unresolved risks: [vulnerability review](docs/vulnerability-review.md).

The v2 vault uses Android Argon2id and Expo AES-GCM, private no-backup storage, authenticated envelope parsing, bounded inputs, atomic replacement, lifecycle locking, and conditional clipboard expiry. Implementation evidence and outstanding device checks are linked in the [security boundary](docs/security-boundary.md).

A [locally regenerated offline release build](docs/release-signing.md#verified-release-artifact) passed with the approved dedicated signing key. See [signing and recovery setup](docs/release-signing.md). Physical-device walkthroughs, remaining Android lifecycle and clipboard-preview checks, clean-machine build reproducibility, and signing-key recovery backup remain required before shipping.
