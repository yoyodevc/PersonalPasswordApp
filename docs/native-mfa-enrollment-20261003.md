# Native MFA enrollment — 2026-10-03

The signed production app on `emulator-5558` (API 35) completed password-confirmed authenticator enrollment and server code verification through its native Account authenticator screen.

Observed after submission:

- “MFA is verified for this account session.”
- “Account MFA verified. Encrypted sync is available; your local vault stays separate.”
- Remove authenticator and Replace authenticator controls appeared.

The automation initially compared masked input against plaintext and incorrectly generated codes because PowerShell byte shifts truncated the hash. The corrected generator casts bytes to integers before shifting and passed the standard HOTP counter-1 test value `287082`. Input verification checks six masked characters; the server response establishes successful verification.

No app code change was needed. Account passwords, setup keys and current codes are excluded from this evidence. Replacement, removal, account recovery and two-client sync acceptance remain open; enrollment alone does not close the combined MFA checklist requirement.
