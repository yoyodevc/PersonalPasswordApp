# Release verification checkpoint — 2026-10-03

The release walkthrough gate has linked evidence for its named checks. The broader reproducible-build, all-screen accessibility and final MVP acceptance gates remain open.

| Required check | Evidence and scope |
| --- | --- |
| Release build, dedicated certificate, merged manifest, four architectures, backup disabled | [Canonical API 24 crypto correction and release verification](native-api24-crypto-fix-20261003.md) |
| Runtime screen protection | The canonical API 35 application's current window reported Android SECURE; protected screenshots and lifecycle boundaries have their artifact-specific scope in [native lifecycle evidence](native-lifecycle-release-evidence.md) and [UI evidence](task24-ui-evidence.md). |
| Offline save, lock, process restart and unlock | [Native sync and saved vault](native-sync-20261003.md), [restart preservation](native-accessibility-progress-20261003.md) and the existing lifecycle evidence. |
| Native online upload, conflict preservation and restore | [Two-client canonical sync/restore walkthrough](native-sync-20261003.md), API 35 and minimum-supported API 24. |
| Native MFA enrollment, interruption, replacement and vault separation | [Native MFA walkthrough](native-mfa-enrollment-20261003.md) and [provider replacement result](native-mfa-replacement-20261003.json). |
| Native session listing, current-device revocation, lock and another client's continued sync | [Baseline-controlled native session walkthrough](native-session-revocation-20261003.md). |
| Defined crypto, imported-envelope, isolation, stale-operation and session-denial checks | Existing completed checklist tasks and [focused vulnerability review](vulnerability-review.md); this is not an independent security audit. |
| Encrypted vault backup/restore and signing recovery | Completed Task 10 and its [backup documentation](backup-restore.md), plus [verified external signing recovery](signing-recovery-20261003.json). |

The user's emulator-only override applies. Completion of this verification checkpoint does not establish clean-machine byte-identical builds or complete all-screen accessibility. Remaining limitations must stay visible in the checklist and portfolio claims.
