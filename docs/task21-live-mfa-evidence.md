# Task 21: live authenticator management verification

Date: 2026-09-28. Project: PersonalPasswordApp (`xszvmjziukcjsjatasst`).

## Method

`scripts/verify-live-mfa.mjs <private-config> --management` uses the installed Supabase client against a separate synthetic identity. The fixture marker is `task21-live-mfa-20260928`. The private configuration has the same fields as the Task 20 runner, with a new identity, generated password, and unused vault ID. The identity's reserved email was pre-confirmed as fixture data; no email was sent. Password and TOTP authentication used real provider endpoints without seeded AMR records.

TOTP secrets and codes stay in process memory. The runner waits for a new 30-second code before repeating successful verification of a factor. It prints only fixed assertion labels and safe error codes, never credentials or setup secrets. Fresh runs require a new isolated identity; do not reuse retired identities.

## Observed result: PASS

Twenty-six SDK assertions passed:

- A real password session at AAL1 could not remove an existing verified factor; the factor remained present.
- Fresh password authentication and the original authenticator code restored AAL2 for management.
- Interrupted replacement kept the original verified factor and left the candidate unverified. Supported unenrollment discarded the interrupted candidate.
- An incorrect replacement code was denied without displacing the original.
- Successful replacement verification left both factors verified until explicit original removal.
- Supported original-factor removal and session refresh retained AAL2. Even a current code from the removed original factor could no longer authenticate.
- Fresh password authentication and the replacement's current code permitted final removal. No factors remained, the next password sign-in had only AAL1, and the vault upload gate rejected it with `PT403`.

Supported global sign-out was followed by server retirement of the fixture identity. Independent SQL counts showed one retired identity, zero factors, zero sessions, zero refresh credentials, and zero snapshots. The generated CSV and private temporary configuration were removed from the computer.

## Limits

This verifies provider management behavior, not execution through the app's adapter or native confirmation screens. Existing controlled adapter/screen tests separately cover recent-authentication expiry, explicit confirmation, local vault locking, and credential clearing. Account recovery, a physical authenticator, an authenticated native walkthrough, and real encrypted vault synchronization were not exercised here. Task 21's combined verification item remains open for its account-recovery/vault-lock requirement.
