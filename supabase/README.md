# Encrypted snapshot API

Apply `migrations/202609280001_vault_snapshots.sql` to the app's isolated Supabase project. Run `tests/vault_snapshots.sql` as the database owner; it creates synthetic identities inside a transaction and rolls everything back.

Authenticated clients read `vault_snapshots` through the Data API. Row level security returns only the caller's row. There is one snapshot per account. Stored fields are owner ID, vault ID, revision, encrypted envelope, and server timestamp.

Write using `POST /rest/v1/rpc/commit_vault_snapshot` with `p_vault_id`, `p_expected_revision`, and `p_envelope`. Encode the envelope as PostgreSQL bytea hex (`\x` followed by hexadecimal bytes). Use revision zero to create; use the last read revision to replace. The returned integer is the new revision. HTTP 409 means the stored snapshot changed; preserve both copies for the explicit conflict flow in Task 19.

The server accepts V2 envelope framing between 152 and 16,777,368 bytes. It cannot decrypt or authenticate ciphertext; Android must validate downloaded snapshots before replacing local data. Direct table writes and anonymous access are forbidden. The RPC derives ownership from the authenticated identity, uses an empty search path, and changes a row only if its revision still matches. Errors contain fixed messages without request content; no custom payload or token logging is added.

Sources: [Supabase database functions](https://supabase.com/docs/guides/database/functions), [row level security](https://supabase.com/docs/guides/database/postgres/row-level-security), [PostgREST custom HTTP errors](https://postgrest.org/en/v14/references/errors.html).

Android sync uses the supported [single-row query modifier](https://supabase.com/docs/reference/javascript/using-modifiers-maybesingle) and [abort signals](https://supabase.com/docs/reference/javascript/db-abortsignal). Inspecting a remote snapshot decrypts only on the device. Uploading replaces the inspected server revision conditionally; downloading checks that the remote version is still the inspected version and that the local committed bytes have not changed. Durable restore keeps the previous committed local vault and finishes locked. Network failures never clear local edits; an uncertain upload must be checked before retrying. The service cannot detect rollback of an otherwise valid old ciphertext snapshot.
