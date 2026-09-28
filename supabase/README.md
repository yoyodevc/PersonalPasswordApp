# Encrypted snapshot API

Apply migrations in filename order to the app's isolated Supabase project. Run `tests/vault_snapshots.sql` and `tests/sync_mfa.sql` as the database owner; they create synthetic identities inside transactions and roll everything back.

Authenticated AAL2 clients read `vault_snapshots` through the Data API. Row level security returns only the caller's row. There is one snapshot per account. Stored fields are owner ID, vault ID, revision, encrypted envelope, and server timestamp.

Write using `POST /rest/v1/rpc/commit_vault_snapshot` with `p_vault_id`, `p_expected_revision`, and `p_envelope`. Encode the envelope as PostgreSQL bytea hex (`\x` followed by hexadecimal bytes). Use revision zero to create; use the last read revision to replace. The returned integer is the new revision. HTTP 409 means the stored snapshot changed; preserve both copies for the explicit conflict flow in Task 19.

The server accepts V2 envelope framing between 152 and 16,777,368 bytes. It cannot decrypt or authenticate ciphertext; Android must validate downloaded snapshots before replacing local data. Direct table writes and anonymous access are forbidden. The RPC derives ownership from the authenticated identity, uses an empty search path, and changes a row only if its revision still matches. Errors contain fixed messages without request content; no custom payload or token logging is added.

Sources: [Supabase database functions](https://supabase.com/docs/guides/database/functions), [row level security](https://supabase.com/docs/guides/database/postgres/row-level-security), [PostgREST custom HTTP errors](https://postgrest.org/en/v14/references/errors.html).

Android sync uses the supported [single-row query modifier](https://supabase.com/docs/reference/javascript/using-modifiers-maybesingle) and [abort signals](https://supabase.com/docs/reference/javascript/db-abortsignal). Inspecting a remote snapshot decrypts only on the device. Uploading replaces the inspected server revision conditionally; downloading checks that the remote version is still the inspected version and that the local committed bytes have not changed. Durable restore keeps the previous committed local vault and finishes locked. Network failures never clear local edits; an uncertain upload must be checked before retrying. The service cannot detect rollback of an otherwise valid old ciphertext snapshot.

## Account MFA

The app uses [Supabase TOTP enrollment, challenge, and verification](https://supabase.com/docs/guides/auth/auth-mfa/totp). Setup requires primary password sign-in again and code confirmation within five minutes of that sign-in. Setup keys are displayed for manual authenticator entry and are discarded from screen state after verification, locking, or navigation. Unverified interrupted setups are removed when setup is restarted. Account credentials and vault master passwords remain separate.

The server requires the signed JWT `aal2` claim both in a restrictive read policy and in the public write RPC. The previous write function is private and cannot be executed directly by app users. Supabase applies [server verification rate limits](https://supabase.com/docs/guides/auth/rate-limits). Refreshing an access token is not itself primary reauthentication. The five-minute enrollment confirmation window is enforced by the app flow; Supabase's direct Auth enrollment endpoint is not customized to enforce that window. This does not bypass the server's AAL2 requirement for sync.
