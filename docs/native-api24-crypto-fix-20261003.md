# API 24 vault decryption correction

The signed production APK on `emulator-5560` (API 24) committed a new synthetic vault but failed its creation read-back and subsequent unlock. An isolated diagnostic build exposed `invalid wrapped key` from the decrypted key-length guard. No vault reset was performed.

Expo's [AES decrypt module](https://github.com/expo/expo/blob/main/packages/expo-crypto/android/src/main/java/expo/modules/crypto/aes/AesCryptoModule.kt) returns the entire backing array of the buffer allocated by its [cipher extension](https://github.com/expo/expo/blob/main/packages/expo-crypto/android/src/main/java/expo/modules/crypto/aes/extensions/CipherExtensions.kt), using `Cipher.getOutputSize`. This source review suggested unused output capacity as the cause; the exact installed package's release tag was unavailable for verification.

The project now derives the exact authenticated plaintext length from the ciphertext length minus the GCM tag. It rejects short output or nonzero excess bytes, trims only zero-filled excess capacity, and clears the original oversized buffer. Native AES-GCM still verifies the authentication tag before this normalization.

Two focused regression tests initially failed and then passed after the correction. They exercise real AES-GCM with a KDF stand-in, accepted zero-filled capacity, clearing of returned buffers, tampering rejection and nonzero-capacity rejection. Other tests were not rerun.

The corrected signed x86_64 release updated the same API 24 app without clearing data. Normal unlock opened its existing empty synthetic vault and showed `Your vault`, `0 records · All changes saved`. This resolves the observed key-length failure and preserves the previously committed vault.

The all-architecture release has SHA-256 `4C46D151E8EFBC36FBA2E9A82C29CFFDFB91B7D501DC6FC66353E60F2FF552DD`. SDK tooling verified the dedicated release signature, production package, four native architectures and `allowBackup=false`. The previous canonical APK was preserved outside the repository before promotion. Temporary diagnostic source modifications were restored; diagnostics are not part of the canonical release.
