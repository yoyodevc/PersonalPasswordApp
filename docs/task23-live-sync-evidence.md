# Task 23: live encrypted-vault capture

Date: 2026-09-29. Project: PersonalPasswordApp (`xszvmjziukcjsjatasst`).

## Method and scope

`scripts/verify-live-encrypted-sync.mjs <private-config>` runs the production TypeScript v2 envelope creation, opening and saving functions. Installed TypeScript compiles the four required production modules in memory. Node's real Argon2id and AES-256-GCM implementations supply the native module boundaries, and secure random bytes supply keys, salts and nonces. This is a Node SDK demonstration, not an Android native bridge or screen walkthrough.

The private configuration contains `url`, `publishableKey`, `fixture`, `vaultId`, and two `users` (`id`, `email`, `password`). The runner restricts the destination and marker to this project and `task23-live-encrypted-sync-20260929`. Fresh runs require new isolated identities and an unused vault ID. The output file is created exclusively; existing evidence is not overwritten.

Two independent owner sessions and one separate-account session authenticated through real password and TOTP endpoints. No AMR records were seeded. Reserved test emails were pre-confirmed fixture data; no email was sent. The master password was generated separately in memory and was never sent to Supabase.

## Observed result: PASS

Twenty-seven assertions passed. The [capture](task23-ciphertext-capture.json) records the actual outgoing RPC body, response status, and initial/final server records, with no authentication headers or setup keys.

- Client one uploaded a real encrypted synthetic login at revision 1. Client two downloaded exactly those bytes and authenticated/decrypted the login with the master password.
- Client two saved an encrypted credential update at revision 2. Client one's stale revision was rejected with `PT409`, preserving its local encrypted candidate and the winning remote bytes. Client one downloaded and authenticated/decrypted the winning update.
- A separate real AAL2 account could not read the owner snapshot or overwrite it using the owner's revision. The owner's ciphertext remained unchanged.
- The observed upload body contained only `p_vault_id`, `p_expected_revision`, and `p_envelope`. Synthetic credential, title, username, note, folder and tag sentinels were absent from the captured request and server records.

Independent SQL inspection matched the final record: revision 2, 744 ciphertext bytes, SHA-256 `80b28d096388cd3a3b3d6e3c038b4a24f47ae70dfb1656c9b346ab1600ea8904`.

Supported factor removal/global sign-out and server retirement left two retired synthetic identities, zero factors, zero sessions, zero refresh credentials, no foreign-account snapshot, and one retained encrypted owner snapshot. The CSV export and private temporary credential configuration were removed.

## Related evidence and remaining limits

- [Real envelope/KDF verification](task23-real-crypto-evidence.md) records correct-password reopening, wrong-password rejection and tag mutation rejection.
- [Password/TOTP evidence](task20-live-mfa-evidence.md) records AAL1 read/write denial against an existing owner snapshot.
- [Session revocation evidence](task22-live-session-evidence.md) records next-access/refresh denial and account isolation; its AMR fixture limitation is explicit.
- [The execution ledger](../tasks/todo.md) records focused lifecycle locking, stale callbacks, cancellation and sync restore checks. Task 5's complete Android lifecycle matrix and Checkpoint E's actual app walkthrough remain open.
- [The security boundary](security-boundary.md) documents compromised clients, weak passwords, backups, rollback, recovery and offline-copy limits. This capture does not prove native interoperability, durable file restore through the app, visual confirmation flows or an independent security audit.
