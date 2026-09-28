# Task 23: real password derivation and envelope verification

Recorded: 2026-09-29.

The focused `independently encrypted vault` test in `src/vault/crypto-v2.test.ts` passed using the production v2 envelope creation/opening functions. The native password derivation boundary was supplied by Node's real Argon2id implementation; the existing AES boundary uses real AES-256-GCM. Random keys, salts and nonces came from Node's secure random generator, rather than the deterministic fixture used by the other envelope tests.

The adapter maps `iterations` to `passes`, `memoryKiB` to `memory`, and uses a 32-byte derived key, matching the documented [Node Argon2 API](https://nodejs.org/api/crypto.html#cryptoargon2syncalgorithm-parameters). Node 24.16.0 was used; no package was installed.

## Observed result: PASS

- Independent encryption of the same synthetic payload and password produced different vault keys and envelope bytes.
- Reopening an envelope with the correct password reproduced the payload and original vault key.
- An unrelated generated password and a modified payload authentication tag each failed to open the envelope.

The focused command was `npm test --silent -- --runInBand src/vault/crypto-v2.test.ts -t "independently encrypted vault"`. One test passed; the other thirteen envelope cases were skipped. Generated passwords and keys were not printed or saved, and returned key buffers were cleared.

## Limits

This runs the production TypeScript envelope orchestration with real cryptographic operations behind test adapters. It does not execute the Android Argon2 module or Expo's native AES bridge, prove native interoperability, capture a live server request, or demonstrate two authenticated native clients. Those roadmap evidence gates remain open.
