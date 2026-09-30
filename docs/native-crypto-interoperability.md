# Native export cryptographic interoperability

## Observed result: PASS

On 2026-09-30, the dedicated-key release APK with SHA-256
`2A00826FFBE1D01F551A7F3CE887D4EC743F031D34974ECCB1DA723AD14DEC2B`
ran on the fresh API 35 AVD `ChecklistSignedApi35_20260930`.
The app created a synthetic vault, saved a login, locked, reopened and revealed
the expected saved password. Its Encrypted backup control exported through the
Android document picker to Downloads. The completed file was pulled through ADB.

- Export size: 610 bytes.
- Export SHA-256: `0AA8349C189E7DF44A6056D75137972D7D7F13BC24590FBCB2A5666A4D7B5108`.
- Independent verifier runtime: Node 24.16.0.
- Correct-password opening authenticated and decrypted the native export.
- The decrypted payload contained the exact synthetic title and login password.
- A wrong master password was rejected.

The verifier called the production `openVaultV2` function with Node's real
Argon2id and AES-256-GCM adapters, reusing the adapter definitions in
`scripts/verify-live-encrypted-sync.mjs`. TypeScript was compiled in memory.
It did not connect to Supabase or supply mocked ciphertext. Returned vault-key
bytes were cleared; passwords, decrypted payload and keys were not printed.
No packages were installed.

## Reverse direction and durable native restore: PASS

The production `createVaultV2` function generated a new envelope through Node
Argon2id/AES-GCM with fresh key, salt and nonces. Its synthetic record title was
changed to `NodeToNativeFixture35`; its expected password was retained.
The parameters were two iterations, 19,456 KiB memory and parallelism one.

- Node-created export size: 616 bytes.
- SHA-256: `BDE9A079FFD7F3ED4DDA5F2C05F3E4A37F2C3309E20A75ECF214D4DB38A259CD`.

The original emulator became unavailable before restore completed. A separate
fresh AVD, `ChecklistReverseApi35_20260930`, booted with the already installed
API 35 image. The same signed APK was installed. A fresh synthetic local vault
was created, and the Node-created file was selected from Downloads through the
app's normal document picker. Selection locked the app. After normal unlock,
the backup password and explicit one-record replacement confirmation completed
restore; the app returned locked. Normal unlock showed the changed title,
`All changes saved`, and Reveal exposed the expected synthetic password.

After force-stop and restart, normal unlock again showed the restored title and
saved status. The app was backgrounded afterward. This verifies both directions
and durable native restore for the recorded fixture, APK and emulator.

## Scope

This proves Android-created envelope compatibility with independent Node
Argon2id/AES-GCM decryption for this exported fixture and APK. It exercises the
actual native creation/export path. The reverse check additionally exercises
native authenticated restore and persistence after process restart. These checks
do not prove two authenticated Android clients, every supported device,
physical-device KDF performance or an independent cryptographic audit.

Local temporary files are `signed35-native-backup.ppvault` and
`node-to-native35.ppvault`; the reverse fixture is also in the new disposable
emulator's Downloads directory.

## Separate clipboard-preview control limitation

On the reverse-test AVD, Android Settings' Bluetooth device-name dialog provided
an unmasked native text field without using the failing Settings search screen.
`PreviewControlNative35` was selected and copied using both the Copy key event
and Ctrl+C. Clearing and pasting into that field reproduced the exact control,
confirming that the native clipboard operation succeeded. Immediate unprotected
screenshots after both copy actions showed the dialog and keyboard, with no
clipboard preview overlay. The rename dialog was cancelled without submission.
The setup-complete flag was one; the SystemUI overlay configuration returned
`null`, and the queried ClipboardListener log contained no suppression message.

Android's [ClipboardListener source](https://android.googlesource.com/platform/frameworks/base/+/refs/heads/main/packages/SystemUI/src/com/android/systemui/clipboardoverlay/ClipboardListener.java)
documents setup and emulator/shell suppression conditions. These observations
do not identify which condition, if any, applies to this image. Because ordinary
text produced no observed preview, this environment still cannot establish the
vault's sensitive-preview redaction. That checklist gate remains open.
