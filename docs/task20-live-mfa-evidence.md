# Task 20: live password and TOTP verification

Date: 2026-09-28. Project: PersonalPasswordApp (`xszvmjziukcjsjatasst`).

## Method

A separate synthetic identity was created with a reserved test email, a generated password, a bcrypt hash, and a pre-confirmed email fixture. No email was sent and no real user's credentials were used. Unlike the earlier session-revocation fixture, password/TOTP AMR records were not seeded: the real password sign-in and TOTP verification endpoints issued them.

`scripts/verify-live-mfa.mjs` uses the installed Supabase JavaScript client with session persistence and automatic refresh disabled. A test authenticator calculates six-digit, 30-second TOTP codes using Node's HMAC-SHA1 implementation. Passwords, setup keys, session tokens and codes are not printed or committed.

The private temporary configuration contains `url`, `publishableKey`, `fixture`, `vaultId`, and `user` (`id`, `email`, `password`). The runner requires the project above and fixture marker `task20-live-mfa-20260928`. Fresh runs require a new isolated identity and generated credentials; do not reuse retired identities. The main mode checks enrollment/verification. `--existing-snapshot-aal1` runs only the additional AAL1 check against the known existing fixture snapshot.

## Observed result: PASS

Sixteen real SDK assertions passed:

- Password sign-in identified the synthetic owner and began at AAL1.
- AAL1 upload was rejected with `PT403`.
- Interrupted enrollment remained unverified, was discarded through the supported API, and restarted successfully.
- Incorrect and ten-minute-old codes were rejected with `mfa_verification_failed`; failed verification retained AAL1.
- A current code verified successfully, activated the factor, and upgraded the session to AAL2.
- AAL2 uploaded and read the synthetic owner snapshot.

The initial empty read was not treated as proof of read isolation. Four additional assertions used a fresh real password session after the snapshot existed: owner identity and AAL1 were confirmed, the known owner snapshot was hidden, and modification was rejected with `PT403`.

Supported factor removal and global sign-out were followed by a separate server retirement query: zero factors, zero sessions, zero refresh credentials, one banned fixture identity, and one retained synthetic snapshot. The fixture CSV and temporary password configuration were removed from the computer.

## Limits

This verifies live provider password/TOTP behavior and the deployed MFA sync gate. It does not test email-confirmation delivery, a physical authenticator application, native screen behavior, server rate-limit exhaustion, or a real encrypted vault. The snapshot was an opaque framing fixture. Native UI retention/confirmation behavior has controlled screen tests; an authenticated native walkthrough remains open. Task 21's replacement and old-code-denial verification is separate.
