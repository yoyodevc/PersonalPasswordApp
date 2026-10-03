# Native current-session revocation — 2026-10-03

The canonical dedicated-key release (`4C46D151E8EFBC36FBA2E9A82C29CFFDFB91B7D501DC6FC66353E60F2FF552DD`) was exercised on API 35 and API 24 emulators using the approved synthetic account and saved vault.

Both clients established fresh password sign-ins, verified the current authenticator, and confirmed that their saved vault matched the remote encrypted snapshot. The API 35 device list identified its Current session. Account-password and fresh authenticator confirmation enabled Sign out this device; the native dialog explicitly identified this device and warned that encrypted copies remain. Confirming signed out the API 35 account. Its device screen required account sign-in, and Back to vault showed Vault locked.

After the API 35 revocation, the API 24 client still completed Check sync and reported that its saved vault matched the remote encrypted snapshot. This supplies a baseline-controlled native demonstration that signing out the current device preserves another authenticated client. No other-session action was selected.

An earlier current-device sign-out also returned locked. Normal master unlock recovered the saved single-record vault; sync required account sign-in afterward. Revocation therefore did not erase the offline encrypted copy. An earlier code-confirmation attempt could not be confirmed; repeating with a fresh code and immediate confirmation succeeded. The earlier failure's precise cause was not established.

These results complement the existing live-provider access/refresh denial and cross-account session-isolation evidence in [Task 22](task22-live-session-evidence.md). The earlier observation that the second client had no session lacked a pre-test baseline and is not evidence that current-device revocation signed out other clients. No credentials, codes, account identifiers or session identifiers are published.
