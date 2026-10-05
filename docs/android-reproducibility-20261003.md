# Android reproducibility — 2026-10-03

Two fresh Linux containers produced identical APK payloads from committed source `57cdb23`. The intervening `0eb728b` commit changes documentation and checklist evidence only. Each build used a separate empty workspace volume and fresh npm/Gradle caches, generated Android with Expo prebuild, and executed the release build. Both passed. No Windows native build outputs or production signing key were mounted.

The frozen toolchain image is `sha256:d84adbc122f539ec5067e99599937f35eb258e75459db761d6e3be3ece1ec7f0`, containing Node 24.16.0, npm 11.13.0, Java 17.0.20.1, Android platform 36, build tools 35/36, NDK 27.1.12297006 and 28.2.13676358, and CMake 3.22.1. Both containers ran on the same physical PC; this is fresh-environment reproduction, not a second physical-machine test.

Each container used a new temporary verification key. After matching every nonsignature payload entry, both APKs were signed on the Windows host with the existing user-approved original release key. Both complete signed files have SHA-256 `CD2BFA0B02440A78C56E1530751071CAA89B50FDA73DACFFC1ABE93128EAED13`. Signature schemes v2/v3 verify, with certificate SHA-256 `8F81A5384DCB171461E2DAC29E2A29C0A1ADBEA6B7DD5D1C3467E71AEA0BAB74`. See [machine-readable evidence](android-reproducibility-20261003.json).

The resulting APK identifies package `com.yoyodev.personalpasswordapp`, version 1.1.1/code 2, minimum API 24, target API 36, four ABIs and `allowBackup=false`. In-place updates succeeded on the existing API 35 and API 24 synthetic emulators. Both unlocked their preserved vaults and showed `1 records · All changes saved`. API 35 also exposed the known synthetic fixture title and runtime SECURE flag. API 24's immediate viewport did not contain the fixture title, and its filtered window output did not establish SECURE; those two observations are not claimed as passes.

The earlier Windows artifact (`4C46D151E8EFBC36FBA2E9A82C29CFFDFB91B7D501DC6FC66353E60F2FF552DD`) differs from Linux in 36 native libraries and `resources.arsc`; all other packaged payload entries match. Cross-platform byte identity is not claimed. The Windows artifact is preserved. The Linux signed artifact remains in the private build staging directory until final acceptance.

## Reproduction recipe

The exact container recipe and build instructions are in [Dockerfile](../scripts/reproducible-android/Dockerfile) and [build.sh](../scripts/reproducible-android/build.sh). Create `source.tar` with `git archive --format=tar --output=source.tar 57cdb23`; provide the existing public Supabase application configuration as an untracked `.env.local`. Mount these inputs read-only at `/input`, a separate output directory at `/output`, and a new empty volume at `/workspace`. Run the frozen image with `bash /input/build.sh`. Use separate fresh containers and volumes for each comparison. The build script generates temporary verification keys; final release signing happens separately on the host.

Rebuilding the toolchain image later from its Dockerfile is not guaranteed to reproduce this frozen image: upstream base tags and SDK repositories can change. Preserve/export the frozen image for exact reproduction. No secrets, signing keys or APK binaries are committed. GitHub-hosted verification remains unavailable because its job was rejected before starting for account billing/spending-limit reasons.

This follows the [reproducible-builds definition](https://reproducible-builds.org/docs/definition/): source, environment and instructions are fixed for the byte comparison. Full accessibility and final MVP acceptance remain open.
