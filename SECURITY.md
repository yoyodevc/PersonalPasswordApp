# Security notes

## Protection

- Master passwords: 15–128 Unicode scalars, bounded UTF-8 bytes, exact content preserved.
- Key derivation: Android `PBKDF2WithHmacSHA256`, 1,000,000 iterations, fresh 16-byte salt.
- Encryption: Expo AES-GCM with a fresh 12-byte nonce and authenticated envelope header.
- Storage: app private `noBackupFilesDir`, atomic active file, preserved previous generation.
- Locking: manual, background, timeout, conceal-on-pause, and generation checks for stale work.
- Clipboard: sensitive hint on Android 33+, conditional expiry that preserves newer clipboard content.
- Backups: ciphertext-only export; bounded system-provider streams; authenticated restore; app ends locked.

## Threat model

This protects vault data at rest from ordinary file access, backup extraction, tampered envelopes, wrong passwords, stale async work, and accidental clipboard persistence. It does not protect a compromised or rooted device, a malicious accessibility service, memory inspection while unlocked, screenshots taken by an external mechanism, or a copied backup whose password is known.

## Rules

No plaintext vault, master password, key, or secret goes to logs or source control. No recovery backdoor exists. Previous-generation backups may still require the old password until replaced; treat them as sensitive.

This document is an engineering record, not a penetration-test report or security audit.
