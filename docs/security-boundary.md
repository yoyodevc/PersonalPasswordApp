# Security boundary and evidence

This is a portfolio implementation with unverified integration and device checks. It has not been independently audited. The implemented format is specified in [password-app-design.md](password-app-design.md); remaining verification gates are in the [roadmap](../tasks/todo.md).

## Vault cryptography and trust

```mermaid
flowchart TB
  subgraph client[Trusted client: React Native and Android runtime]
    master[Vault master password: exact UTF-8 bytes]
    kdf[Argon2id v1.3: public salt and bounded parameters]
    wrapping[32-byte wrapping key: memory only]
    key[Random 32-byte vault key: memory while unlocked]
    wrap[AES-256-GCM key wrapping or authenticated unwrapping]
    payload[Decrypted records, notes, folders and tags: memory]
    encrypt[AES-256-GCM payload encryption or authenticated decryption]
    snapshot[Encrypted v2 snapshot: header, wrapped key, ciphertext and tags]
    unlock[Local authenticated unlock]
    account[Separate account password and TOTP code]
    token[Account session credentials]
    master --> kdf --> wrapping --> wrap
    key -->|Wrapping on creation or password change| wrap --> snapshot
    wrap -->|Authenticated unwrapping on unlock| key
    key --> encrypt
    payload --> encrypt --> snapshot
    wrap --> unlock
    unlock --> payload
  end
  disk[Private local encrypted file and encrypted backup copies]
  subgraph server[Server trust boundary]
    auth[Supabase Auth: account identity and MFA]
    gate[Snapshot API: owner, AAL2 and active-session checks]
    storage[Owner-scoped encrypted snapshot and revision metadata]
    auth --> gate --> storage
  end
  snapshot --> disk
  snapshot -->|HTTPS: encrypted envelope and revision| gate
  account -->|HTTPS: account authentication only| auth
  auth -->|Signed account session| token
  token -->|Authorizes sync requests| gate
```

Argon2id derives the wrapping key from the master password and a random 16-byte salt. It does not derive the vault key: that key is random. The wrapping key authenticates/encrypts the vault key; the vault key authenticates/encrypts the payload. New key wrapping and payload encryption use independent fresh 12-byte nonces and 16-byte tags; decryption uses the stored nonces. The format binds its immutable fields, vault identity, nonce/length fields and purpose labels through the defined additional authenticated data.

The vault sync flow sends the encrypted envelope and its public header; it sends no vault master password, wrapping key, vault key or plaintext records. Account sign-in, MFA and account recovery do not derive a vault key or unlock a vault. The account password is sent to the authentication provider. Use a distinct vault master password: reusing the account password would reveal the same secret through account authentication.

The client runtime remains trusted: a compromised app, device, keyboard or operating system can capture passwords or unlocked plaintext. Clearing mutable buffers and UI references reduces retention; managed strings, garbage collection and process inspection prevent a guarantee of complete memory erasure.

Account session credentials persist separately through [SecureStore](../src/vault/account-client.ts). The vault master password, wrapping key and unlocked vault key are not placed in that account credential store.

## Server-visible information

The snapshot table contains owner ID, vault ID, revision, envelope bytes and server update time. Its byte length, header, salt, KDF settings, nonces, wrapped-key material and tags are public envelope information. The authentication provider also has account/factor/session metadata and request information; this is not an anonymous service. Device listing returns only a generic platform label, activity time, session ID and current-session marker, not raw user-agent strings or IP addresses.

| Boundary | Implemented control and evidence | Verification limit |
| --- | --- | --- |
| Vault password and keys | [V2 crypto adapter](../src/vault/crypto-v2.ts), [native Argon2id adapter](../modules/password-crypto/android/src/main/java/expo/modules/passwordcrypto/PasswordCryptoModule.kt), [envelope framing](../src/vault/envelope-v2.ts), [format definition](password-app-design.md), [real Argon2id/AES-GCM evidence](task23-real-crypto-evidence.md) | The recorded real-crypto check uses Node adapters; native bridge interoperability remains unverified. This is not a cryptographic audit |
| Locked/unlocked client | [Vault session](../src/vault/session.ts), [session provider](../src/vault/session-context.tsx) | Real device lifecycle and plaintext retention need their recorded device evidence |
| Account versus vault | [Account provider](../src/vault/account-context.tsx), [MFA adapter](../src/vault/account-mfa.ts), [live password/TOTP evidence](task20-live-mfa-evidence.md), [live replacement/removal evidence](task21-live-mfa-evidence.md) | Provider enrollment, replacement and removed-factor denial passed; native management and account-recovery walkthroughs remain open |
| Opaque sync transport and conflict choice | [Snapshot adapter](../src/vault/snapshot-api.ts), [sync screen](../app/sync.tsx), [transport checks](../src/vault/snapshot-api.test.ts), [screen checks](../src/vault/sync-screen.test.js), [live encrypted-sync evidence](task23-live-sync-evidence.md), [production-adapter live evidence](task19-live-adapter-evidence.md), [request/server capture](task23-ciphertext-capture.json) | Real SDK sessions and the production transport adapter exchanged authenticated encrypted records using Node crypto adapters. Native bridges, app confirmation flows and durable restore are not covered; Checkpoint E remains open |
| Owner isolation and compare-and-swap | [Snapshot migration](../supabase/migrations/202609280001_vault_snapshots.sql), [server checks](../supabase/tests/vault_snapshots.sql), [live isolation/conflict evidence](task23-live-sync-evidence.md) | Live database/API checks do not establish resistance to a malicious privileged server |
| Server MFA and active sessions | [MFA gate](../supabase/migrations/202609280002_sync_requires_mfa.sql), [session gate](../supabase/migrations/202609280003_active_sync_session.sql) | AAL2 authorizes sync; it does not imply a locally unlocked vault |
| Device revocation | [Revocation migration](../supabase/migrations/202609280005_revoke_device_sessions.sql), [SQL checks](../supabase/tests/device_revocation.sql), [issued-credential evidence](task22-live-session-evidence.md), [production-adapter real-auth evidence](task22-real-auth-adapter-evidence.md) | The later adapter run used genuine password/TOTP AMR and real encrypted records. Native credential deletion, React vault state, screen consent and concurrent serialization were not executed; the earlier issued-token run retains its seeded-AMR limitation |

## Limitations

- **Weak master passwords:** someone with an encrypted vault or backup can guess offline. Salted Argon2id makes guesses more expensive; it cannot make a weak password strong. Incoming KDF bounds limit resource use and do not prove a particular phone meets the performance targets.
- **Compromised client:** server MFA and encryption cannot protect plaintext while a hostile client is unlocked. Clipboard, accessibility services, keyboards and operating-system memory remain relevant risks.
- **Backups:** document providers and copied exports may retain encrypted files indefinitely. A master-password change does not rewrite previously exported backups or copies; their old password can still decrypt them. Device/storage loss still requires an accessible backup and its password.
- **Rollback:** GCM authenticates bytes, not their freshness. Compare-and-swap preserves normal conflict handling, but a malicious server or storage attacker can replay an older valid encrypted snapshot. There is no independent trusted anti-rollback anchor.
- **Recovery:** account recovery can restore account access, not a forgotten vault master password. There is no vault recovery backdoor. Provider account recovery and MFA recovery must not be described as vault recovery.
- **Revocation and offline copies:** revocation denies future sync and refresh, and detected revocation clears the local unlocked/account state. It cannot erase an offline file or plaintext already obtained by a client. Encrypted snapshot retention after revocation was verified separately from authentication.
- **Service dependence:** device revocation relies on the managed Auth session/refresh schema and its cascading foreign key. Revalidate that contract when the provider changes it. Account and network failures do not remove the local vault's offline capability.

## Remaining portfolio proof

The architecture diagram, sanitized real encrypted-vault request/server capture, and linked provider/crypto/isolation/conflict/revocation evidence are recorded above. The native two-client demonstration, complete device lifecycle matrix, and account-recovery walkthrough remain open. Existing issued-token revocation evidence retains its seeded-AMR limitation. Keep implementation, controlled checks, real SDK execution and native device proof distinct in screenshots, demos and portfolio claims.
