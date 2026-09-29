# Task 19: production snapshot adapter against live endpoints

Date: 2026-09-29. Project: PersonalPasswordApp (`xszvmjziukcjsjatasst`).

## Method

`scripts/verify-live-encrypted-sync.mjs <private-config> --adapter` compiles and executes the production `snapshot-api.ts` and v2 envelope modules. The account-client dependency is supplied by three isolated real Supabase SDK sessions: two for one synthetic owner and one for a different owner. The adapter's MFA preflight, active-session RPC, query construction, byte encoding/decoding, framing validation and error classes run unchanged.

The native crypto boundaries use real Node Argon2id/AES-GCM and secure random bytes. This does not execute native bridges, SecureStore, React providers, screen consent, or durable local storage. The private configuration uses the same fields as the encrypted-sync runner, with marker `task19-live-adapter-20260929`, two new fixture identities and an unused vault ID. The evidence output is created exclusively without overwriting earlier captures.

Password/TOTP endpoints issued the real sessions; no AMR records were seeded. Emails were reserved test addresses, pre-confirmed as fixture data, with no email delivery. Credentials, setup keys and the generated vault master password were not printed or committed.

## Observed result: PASS

[The recorded assertions](task19-live-adapter-capture.json) contain 29 passing checks:

- AAL1 read and write attempts raised the production `SnapshotMfaError`.
- The owner uploaded a genuine encrypted login. A second authenticated session downloaded the adapter-validated exact envelope, and production crypto authenticated/decrypted it.
- The second client committed a credential update at revision 2. A stale first-client upload raised `SnapshotConflictError`, preserving both its local encrypted candidate and the winning remote envelope. The winning download authenticated/decrypted correctly.
- A different real AAL2 account received no snapshot and could not overwrite the owner revision. Owner ciphertext remained unchanged.
- Supported provider logout with `scope: 'others'` revoked the second owner's session. Its next production-adapter read and write each raised `SnapshotSessionRevokedError`; the current owner and separate-account sessions remained usable.

Supported cleanup and independent server retirement counts showed two retired identities, zero factors, zero sessions, zero refresh credentials, no foreign snapshot, and one retained owner snapshot at revision 2. That envelope had the v2 magic and 751 ciphertext bytes. The fixture CSV and private temporary credential file were removed.

## Remaining scope

This strengthens the earlier direct-SDK [live encrypted capture](task23-live-sync-evidence.md) by exercising the app's actual transport adapter. It does not complete Checkpoint E's actual app/native walkthrough, local file restoration, account-recovery verification or the Android lifecycle matrix. This run checked next-sync denial after provider logout; [Task 22's separate evidence](task22-live-session-evidence.md) covers access/refresh credentials and custom device-revocation scopes with its documented AMR limitation.
