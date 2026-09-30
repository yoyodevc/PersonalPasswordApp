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

Create a master password. Add a login, then press **Save changes**. Search, favorite, edit, delete, reveal, and copy entries. The vault locks on background, timeout, or manual lock. Use **Encrypted backup** for system-file export and restore.

There is no recovery backdoor. Losing the master password loses the vault.

## Security status

The v2 vault uses Android Argon2id and Expo AES-GCM, private no-backup storage, authenticated envelope parsing, bounded inputs, atomic replacement, lifecycle locking, and conditional clipboard expiry. Implementation evidence and outstanding device checks are linked in the [security boundary](docs/security-boundary.md).

A [cached offline release build](docs/task24-ui-evidence.md#current-release-artifact-rebuild) passed; the APK remains debug-signed. Physical-device walkthroughs, remaining manifest and Android lifecycle checks, API 29/API 33 verification, clean-machine build reproducibility, and approved production signing remain required before shipping.
