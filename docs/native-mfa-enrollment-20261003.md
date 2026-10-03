# Native MFA enrollment — 2026-10-03

The signed production app on `emulator-5558` (API 35) completed password-confirmed authenticator enrollment and server code verification through its native Account authenticator screen.

Observed after submission:

- “MFA is verified for this account session.”
- “Account MFA verified. Encrypted sync is available; your local vault stays separate.”
- Remove authenticator and Replace authenticator controls appeared.

The automation initially compared masked input against plaintext and incorrectly generated codes because PowerShell byte shifts truncated the hash. The corrected generator casts bytes to integers before shifting and passed the standard HOTP counter-1 test value `287082`. Input verification checks six masked characters; the server response establishes successful verification.

No app code change was needed. Account passwords, setup keys and current codes are excluded from this evidence. Enrollment alone does not close the combined MFA checklist requirement.

## Additional native and provider checks

Supabase denied removal of the verified factor from a genuine password-only AAL1 session with HTTP 422 and `insufficient_aal`. The same factor subsequently verified successfully. See `native-upload-server-inspection-20261003.json`.

A failed native replacement left the original factor intact. Password reauthentication had downgraded the session to AAL1; returning to the authenticator screen exposed code verification, and the original authenticator successfully restored AAL2.

A subsequent native replacement confirmed the password and a fresh original-factor code, then displayed a new setup key. The walkthrough intentionally used Back to account without verifying the replacement. Returning to Account authenticator showed “MFA is verified for this account session.” The replacement setup key was absent from the returned screen. This verifies interruption preserving the original verified factor, not completion of replacement.

At this stage, successful replacement, removed-original-factor denial and the account/vault recovery boundary remained unverified. The subsequent checks below complete that evidence.

## Completed replacement and vault separation

The canonical API 35 release completed native replacement using recent primary authentication and the original authenticator code. The new setup key was retained only in a Windows-protected private test file. Verification selected the new factor and reported MFA verified. A separate genuine password session confirmed exactly one new verified factor, absence of the original verified factor, and rejection of a challenge to the removed factor. Its temporary session was signed out with local scope. See `native-mfa-replacement-20261003.json`; no credentials, factor IDs or setup keys are published.

The vault was explicitly locked by leaving the app. Visiting the verified account/authenticator screen and returning left the vault locked. Entering the separate account password did not unlock it; the app rejected that password's length before decryption. The original vault master then reopened the preserved winning synthetic record. This demonstrates that restored account/MFA access does not supply vault unlock credentials. It does not exercise email delivery or the provider's email-reset interface. Replacement alone was not asserted to lock an already unlocked foreground vault.
