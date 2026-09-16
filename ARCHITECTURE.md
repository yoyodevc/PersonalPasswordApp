# Architecture

## Runtime

- `app/index.tsx`: one-screen Android UI for credentials, records, settings, and backups.
- `src/vault/session.ts`: locked/unlocked state, generation cancellation, record edits, saves, rekey, export, and restore.
- `src/vault/session-context.tsx`: React bridge plus lifecycle conceal/lock behavior.
- `src/vault/crypto.ts`: Expo AES-GCM and native PBKDF2 bridge.
- `src/vault/envelope.ts` and `src/vault/schema.ts`: bounded authenticated envelope and strict payload validation.
- `src/vault/file-store.ts`: serialized native writes and replacement preservation.
- `modules/password-crypto`: Android PBKDF2, private AtomicFile storage, clipboard, and system document picker.

## Data flow

Master password → PBKDF2 key → AES-GCM envelope → private no-backup file.

Record edits stay in memory until explicit save. Restore authenticates and validates candidate ciphertext before atomic replacement, then locks the app.

## Boundaries

Plaintext secrets exist only in the unlocked session and editor state. Native providers return bounded bytes. UI errors stay generic for authentication and restore failures.
