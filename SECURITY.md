# Security notes

## Protection

- Master passwords: 15–128 Unicode scalars, bounded UTF-8 bytes, exact content preserved.
- Key derivation: Android Argon2id for the v2 format, with a fresh 16-byte salt and bounded parameters. See the [format and cryptographic evidence](docs/security-boundary.md#vault-cryptography-and-trust).
- Encryption: Expo AES-GCM with a fresh 12-byte nonce and authenticated envelope header.
- Storage: app private `noBackupFilesDir`, atomic active file, preserved previous generation.
- Locking: manual, background, timeout, conceal-on-pause, and generation checks for stale work.
- Clipboard: sensitive hint on Android 33+, conditional expiry that preserves newer clipboard content.
- Backups: ciphertext-only export; bounded system-provider streams; authenticated restore; app ends locked.

## Threat model

The implemented controls target encrypted data at rest, authenticated envelope parsing, wrong-password rejection and stale asynchronous work. Clipboard expiry is conditional and cannot run after process termination; API 33+ preview redaction remains unverified. Controls, recorded execution evidence and remaining device checks are distinguished in the [security evidence table](docs/security-boundary.md#server-visible-information).

Weak passwords permit offline guessing. Compromised clients can read unlocked plaintext; authenticated encryption does not establish snapshot freshness. Backups retain their original password, account recovery cannot recover a lost vault password, and revocation cannot erase offline copies. See the [full limitations](docs/security-boundary.md#limitations).

## Rules

Do not place real plaintext vault data, master passwords, keys or account credentials in logs or source control. Evidence uses explicitly synthetic fixtures. No recovery backdoor exists. Previous-generation backups may still require the old password until replaced; treat them as sensitive.

This document is an engineering record, not a penetration-test report or security audit.
