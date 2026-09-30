# Portfolio claims review

Reviewed on 2026-09-30: README, SECURITY, the security-boundary diagram and table,
release-signing evidence, native interoperability evidence, and the intended
portfolio claim in the project plan. This is a documentation and evidence-scope
review, not an independent security audit or release acceptance.

| Claim | Evidence and permitted scope |
| --- | --- |
| Client encryption and authenticated reopening | [Format, implementation and evidence](security-boundary.md#vault-cryptography-and-trust), [two-way native interoperability](native-crypto-interoperability.md). The recorded APK created/exported and restored authenticated synthetic envelopes; physical-device coverage remains open. |
| Ciphertext sync and server storage | [Captured request/server records and live SDK checks](task23-live-sync-evidence.md), [production transport adapter](task19-live-adapter-evidence.md). These runs use Node crypto adapters; they do not establish two authenticated native clients or native sync consent. |
| Local storage, locking and clipboard | [Implementation/evidence table](security-boundary.md#server-visible-information), [native UI results](task24-ui-evidence.md), [signed save/lock/reopen](release-signing.md#verified-release-artifact). Complete lifecycle coverage and clipboard preview remain open; termination prevents timer cleanup. |
| External encrypted backup and restore | [Native document-provider round trip](task24-ui-evidence.md#native-local-external-backup-round-trip), [independent export decryption and durable native restore](native-crypto-interoperability.md). No universal document-provider or physical-device recovery claim. |
| Owner isolation, conflicts, MFA and revocation | [Linked migrations, controlled checks and real-provider results](security-boundary.md#server-visible-information). Seeded-AMR results remain distinguished from genuine password/TOTP runs; native management, recovery and concurrent UI flows remain open. |
| Dedicated signed build | [Exact APK/certificate metadata and signing setup](release-signing.md). Cached offline assembly is verified; clean-machine reproducibility and signing-key recovery backup remain open. |

The public summaries link these evidence surfaces. All local Markdown link
targets in README, SECURITY, the boundary document and native interoperability
document resolved during the review. Links establish traceability; runtime
claims retain the scope stated in each evidence report.

The [limitations](security-boundary.md#limitations) explicitly cover weak-password
offline guessing, compromised clients, retained backups, rollback, account versus
vault recovery, and offline copies after revocation. README and SECURITY disclaim
an independent audit. The plan's intended server-confidentiality statement must
be read with these limits: possession of ciphertext still permits offline password
guessing, and privileged or compromised components are outside the demonstrated
owner-isolation boundary.

The review corrected SECURITY's obsolete PBKDF2 description and unconditional
clipboard-protection wording, and added missing storage/clipboard/backup evidence
links. No remaining device or release gate is closed by this claims review.
