# Argon2id emulator benchmarks

The user replaced physical-phone acceptance with emulator coverage on 2026-10-03. The minimum-supported API 24 image was installed from the official Android SDK catalog and started as the isolated x86_64 AVD ChecklistMinApi24_20261003, emulator-5560, with 2048 MiB allocated RAM. Boot completion and API 24 were confirmed. The benchmark test APK declares minimum API 24 and targets its own test package, independent of the production vault.

The existing native test `expo.modules.passwordcrypto.Argon2KnownAnswerTest#testArgon2idParameterTimings` passed: `OK (1 test)`. It uses the shared production Argon2id derivation, a fixed 16-byte synthetic salt, a 32-byte key and one lane. Each setting has one warmup and five monotonic samples, sorted to report median and slowest; every key length is asserted and each key is cleared. No password-derived material is logged.

| Memory | Passes | API 24 median / slowest | API 35 median / slowest |
| --- | ---: | ---: | ---: |
| 32 MiB | 2 | 113.8 / 122.8 ms | 63.7 / 77.3 ms |
| 32 MiB | 3 | 153.5 / 210.4 ms | 88.9 / 99.6 ms |
| 64 MiB | 2 | 220.1 / 223.7 ms | 128.3 / 133.2 ms |
| 64 MiB | 3 | 312.1 / 326.9 ms | 181.5 / 198.3 ms |
| 96 MiB | 2 | 339.0 / 351.8 ms | 200.9 / 211.4 ms |
| 96 MiB | 3 | 478.3 / 487.5 ms | 293.2 / 300.0 ms |

API 35 values are the previously passing PersonalPasswordApi35 native run recorded on 2026-09-22 in [the checklist](../tasks/todo.md); they were not rerun. API 35 is the existing target verification emulator, not a claim of runtime testing on targetSdk 36. API 24 values are the new 2026-10-03 run. The configured production parameters remain 64 MiB, three passes and one lane, as defined in `src/vault/session-runtime.ts`; this evidence does not change KDF parameters.

These observations close the requested minimum/target-emulator benchmark requirement under the explicit user override. They measure this host's native KDF execution, not physical-phone performance, full bridge/unlock latency or guaranteed performance across computers. They do not close the separate accessibility, authenticated account or release acceptance gates.

Evidence: [machine-readable results](argon2-emulator-api24-20261003.json), [native test result](argon2-emulator-api24-result.txt), and [native timing log](argon2-emulator-api24-timings.txt). The benchmark did not touch the production vault or the Supabase account session.
