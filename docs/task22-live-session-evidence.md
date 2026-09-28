# Task 22: issued-credential verification

Date: 2026-09-28. Project: PersonalPasswordApp (`xszvmjziukcjsjatasst`).

## Method

Two isolated, passwordless synthetic identities were seeded with four ten-minute sessions and random legacy refresh tokens. Their password/TOTP AMR records were fixture data, not evidence of a human completing authentication. The Auth model requires empty strings for its unused string token fields and a zero instance UUID; initializing these fields resolved the first fixture request's HTTP 500.

The real Supabase Auth refresh endpoint then issued access and refresh credentials for each session. The runner validated each identity through `/auth/v1/user`, checked its fixture marker and session ID, and used only the publishable project key. Returned credentials stayed in memory and were not printed or committed.

Runner: `scripts/verify-session-revocation.mjs`. Supply a private temporary JSON configuration with `url`, `publishableKey`, `fixture`, `vaultId`, and four ordered `sessions` (`id`, `owner`, initial random `token`): current, selected, other, foreign. The fixture marker must be `task22-auth-endpoint-20260928`; the runner is restricted to the project above. New runs require fresh disposable identities/sessions and recent fixture AMR records. Do not reuse retired identities or commit credential configuration.

## Observed result: PASS

| Boundary | Result |
| --- | --- |
| Issued owner credentials before revocation | Accepted; selected session read the synthetic snapshot |
| Another account listing owner sessions | Only its own session was returned |
| Another account revoking an owner session | HTTP 404 / `PT404`; request rejected |
| Selected-session revocation | Deployed RPC removed one session and retained the caller |
| Other-session revocation | Deployed RPC removed the remaining other session and retained the caller |
| Current-session revocation | Deployed RPC reported current-session removal |
| Next access request, all three revoked scopes | HTTP 401 / `PT401` |
| Next snapshot read, all three revoked scopes | No ciphertext rows returned |
| Next snapshot write, all three revoked scopes | HTTP 401 / `PT401` |
| Next refresh attempt, all three revoked scopes | HTTP 400 with refresh/session-not-found error |
| Other account's refresh credentials | Still accepted before fixture retirement |
| Snapshot after revocation | Revision and bytes preserved |

The runner's final local sign-outs removed remaining fixture sessions. A separate server query verified zero fixture sessions, zero fixture refresh credentials, two retired passwordless identities, and one retained synthetic snapshot. Those identities have no email/password and are banned. The fixture CSV and temporary credential JSON were removed from the computer. The synthetic snapshot intentionally remains as evidence that session revocation does not erase stored ciphertext.

## Limits

This proves the deployed Auth/API revocation boundary with real issued credentials. The snapshot bytes were an opaque framing fixture, not a real encrypted vault. It does not prove password sign-in, authenticator enrollment/verification/removal/replacement, the native device screen, or two native clients exchanging a real vault. Those walkthroughs remain open in the roadmap. Session revocation does not erase an offline vault copy.
