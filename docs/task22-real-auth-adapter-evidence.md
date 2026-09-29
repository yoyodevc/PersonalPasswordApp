# Task 22: production device revocation with real authentication

Date: 2026-09-29. Project: PersonalPasswordApp (`xszvmjziukcjsjatasst`).

## Method

`scripts/verify-live-encrypted-sync.mjs <private-config> --devices` executes the production device, recent-MFA and snapshot adapters. Two isolated owners sign in with generated passwords and verify real TOTP factors. Each revocation scope performs fresh password sign-in and real TOTP challenge/verification through the production `recentMfa` helper. No AMR records are seeded.

The private configuration has the encrypted-sync runner's fields, marker `task22-live-adapter-20260929`, two new synthetic identities and an unused vault ID. Generated credentials and setup secrets stay outside the repository and logs. Reserved fixture emails are pre-confirmed without sending email. Genuine ciphertext is produced by production envelope functions with Node Argon2id/AES-GCM adapters and secure randomness.

The account-client binding supplies isolated real SDK clients. Its serialized-operation and credential-store boundaries are supplied by test bindings; calls are sequential and credential clearing is observed through a callback marker. Neither native SecureStore nor React vault/UI state is executed here. The current-device callback clears the test's mutable key buffer, not a running Android vault session.

The selected-device scope checks next read/write denial and rejection of the real refresh credential. The other-device scope keeps a copy of genuine access/refresh credentials and checks their denial while preserving only the fresh current session. The current-device scope selects the old current session, reauthenticates into a new session, and checks that both are revoked, the callback fires, the SDK session is cleared, and the credential-clear boundary is invoked. Separate-account access and ciphertext retention are checked throughout.

## Recorded result

Thirty-five live assertions passed. [The recorded results](task22-real-auth-adapter-capture.json) cover real owner authentication, owner-only device lists, all three production-adapter revocation scopes, next-access and refresh denial, current-session cleanup callbacks, cross-account isolation and preserved ciphertext.

Independent SQL retirement checks found two retired synthetic identities, zero factors, zero sessions, zero refresh credentials, no foreign snapshot, and one retained owner snapshot at revision 1 with v2 magic and 737 ciphertext bytes. The fixture CSV and private temporary credential configuration were removed.

## Limits

This tests the production adapters and live provider/RPC behavior. It does not test native bridges, SecureStore deletion, actual screen confirmation, stale React callbacks, concurrent account-operation serialization or physical authenticator interaction. Those limits remain separate from [controlled device tests](../tasks/todo.md) and the earlier [issued-token evidence](task22-live-session-evidence.md), whose seeded-AMR limitation is explicit.
