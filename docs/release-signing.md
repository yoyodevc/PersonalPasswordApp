# Release signing

The Expo config plugin `plugins/with-release-signing.cjs` configures Android
release signing after native regeneration. Debug builds retain the debug key.
Release builds use the dedicated key and never select the debug signing config.

The approved key is stored outside the repository at
`C:\Users\PC\.android\PersonalPasswordAppSigning\release.jks`, with alias
`personal-password-app`. Its generated password is encrypted for the current
Windows account in the adjacent `password.dpapi` file. Neither file belongs in
Git, an APK, a shared artifact directory, or build logs.

## Build on this Windows account

From the repository root, use PowerShell:

```powershell
$signingRoot = Join-Path $env:USERPROFILE '.android\PersonalPasswordAppSigning'
$securePassword = ConvertTo-SecureString (Get-Content (Join-Path $signingRoot 'password.dpapi') -Raw)
$credential = [PSCredential]::new('signing', $securePassword)
$env:PPA_RELEASE_STORE_FILE = Join-Path $signingRoot 'release.jks'
$env:PPA_RELEASE_STORE_PASSWORD = $credential.GetNetworkCredential().Password
$env:PPA_RELEASE_KEY_ALIAS = 'personal-password-app'
$env:PPA_RELEASE_KEY_PASSWORD = $env:PPA_RELEASE_STORE_PASSWORD
try {
    Push-Location android
    try { .\gradlew.bat :app:assembleRelease --offline --no-configuration-cache --quiet }
    finally { Pop-Location }
} finally {
    Remove-Item Env:PPA_RELEASE_STORE_PASSWORD, Env:PPA_RELEASE_KEY_PASSWORD -ErrorAction SilentlyContinue
    $credential = $null
}
```

The Android SDK must already be configured and build dependencies cached for an
offline build. If the generated `android` directory is missing, regenerate it
with Expo before building; preserve any native changes and existing artifacts
first. Missing or incorrect signing credentials must be fixed before packaging
a release APK.

## Recovery and another build machine

Windows password protection is tied to the current account. Copying only
`password.dpapi` to another account or machine does not provide the password.
Before publishing, keep a secure backup of the keystore and its recoverable
password. Do not replace the key when shipping an update: Android requires the
same signing identity for an ordinary update of an installed package.

Another build machine supplies `PPA_RELEASE_STORE_FILE`,
`PPA_RELEASE_STORE_PASSWORD`, `PPA_RELEASE_KEY_ALIAS` and
`PPA_RELEASE_KEY_PASSWORD` through its private environment. Do not put passwords
in Gradle source, project properties, command-line arguments or checked-in files.

The dedicated signing key differs from the earlier Android debug certificate.
A newly signed APK cannot update those earlier test installations directly.
Use a separate disposable device for verification, or preserve the vault backup
before an explicitly approved uninstall/reinstall. Signing does not establish
clean-machine reproducibility, physical-device behavior or release acceptance.

## Verified release artifact

The newer decoder-remediation APK and its bounded recording check are recorded
in [native recording evidence](native-recording-evidence.md), with exact artifact
scope and an unprotected control.

### Updated account hint build

On 2026-09-30, the current source including the shortened account-password hint
was rebuilt offline with the existing dedicated signing key. The resulting APK
SHA-256 is `1C09ED2A4575D600EB547A7F717B691CBA4A2D9C31005A21C611363DDE79712B`.
Android apksigner verified the same certificate recorded below; aapt confirmed
the production package, version 1.1.1/code 2, minimum API 24 and target API 36.
An ordinary update installation succeeded on `ChecklistReverseApi35_20260930`.
The app opened locked. Normal unlock retained `NodeToNativeFixture35` and
`All changes saved`, proving that this signed update preserved the existing
synthetic vault. This is a cached local build and emulator update check, not
clean-machine reproducibility or physical-device acceptance. Earlier evidence
below retains its original APK hash and scope.

The same updated APK also passed a screen-off/wake check while the synthetic
vault was unlocked: Android reported `mWakefulness=Dozing` after the sleep key,
and waking returned to `Vault locked` with the fixture absent and an empty
masked master-password input. This emulator has a dismissible keyguard; this
does not establish behavior with a physical device's PIN or biometric lock.

On 2026-09-30, Expo regenerated Android without installing packages or changing
package.json. The plugin selected the dedicated release config and retained the
debug config for debug builds. MainActivity and MainApplication matched the
pre-regeneration recovery copies byte for byte. All remaining native files and
the earlier APK were backed up before the approved regeneration.

`:app:assembleRelease --offline --quiet` completed successfully using the
dedicated key. Android SDK apksigner verified one signer and a valid v2 signature;
the certificate matched the generated keystore:

- Certificate SHA-256: `8F81A5384DCB171461E2DAC29E2A29C0A1ADBEA6B7DD5D1C3467E71AEA0BAB74`.
- APK SHA-256: `2A00826FFBE1D01F551A7F3CE887D4EC743F031D34974ECCB1DA723AD14DEC2B`.
- APK size: 101,975,645 bytes.
- Package: `com.yoyodev.personalpasswordapp`, version 1.1.1/code 2.
- Minimum API 24; target/compile API 36; packaged `allowBackup=false`.
- No `.jks`, `.keystore` or `password.dpapi` files in the APK archive; no signing
  key files tracked in Git.

Packaging without the store/key passwords was also checked with
`:app:packageRelease --offline --no-configuration-cache --quiet`. It failed to
read the dedicated key rather than producing a debug-signed release. The
verified signed APK was preserved before this check and restored afterward;
its SHA-256 still matched the value above.

Artifact: `android/app/build/outputs/apk/release/app-release.apk`. This was a
local build with cached dependencies, not a clean-machine reproducibility test.
Earlier native UI evidence applies to its recorded debug-signed APKs. The new
artifact installed successfully on the fresh API 35 AVD
`ChecklistSignedApi35_20260930`. Its synthetic vault was created, a login was
saved, and Home followed by app return showed the locked vault with an empty
master-password input. Normal unlock reopened `Signed35Fixture` with
`1 records · All changes saved`. Reveal exposed a password label containing
the exact expected synthetic password, confirming recovery of the saved secret
through the native app. The app was then backgrounded. A prior final Home/app-return check showed
`Vault locked` with the fixture absent from the accessibility hierarchy.
This verifies the local save/lock/reopen path on that emulator; authenticated
sync, physical-device checks and the broader UI matrix remain open. Nothing
was published.

On the separate `ChecklistReverseApi35_20260930` AVD, Android night mode was
switched from `no` to `yes` before returning to this APK. The accessibility
hierarchy showed `Vault locked` and an empty masked master-password field.
Night mode was restored to `no` afterward. This verifies locked-state continuity
during that configuration change; it does not verify rendered dark-theme colors
or complete theme/state coverage.

## Clean-source rebuild on 2026-10-01

Committed source `600c03e6f87d6eaedc255619836c56515a380c39` was exported
with `git archive` into an isolated directory. The local runtime configuration
was supplied privately. Dependencies were installed with
`npm ci --ignore-scripts --no-audit --no-fund`, and Android was generated with
`npx expo prebuild --platform android --no-install`.

The first build under a long Windows temporary path failed with native CMake
object-path warnings and Ninja's `build.ninja` dirty-manifest error. One targeted
retry used a fresh source export and dependency installation in
`C:\ppa-clean-1001`. With the existing private signing credentials supplied only
through environment variables, the installed Gradle 9.3.1 completed
`:app:assembleRelease --offline --no-configuration-cache --no-build-cache --quiet`.
The build generated a fresh 1,401-module Android bundle.

- Clean-built APK SHA-256: `6FF119C8912821B20178A4A002834B54B8C9A868B721DAC246D073356F42D345`.
- APK size: 101,979,661 bytes.
- One signer; valid v2 signature; certificate SHA-256:
  `8F81A5384DCB171461E2DAC29E2A29C0A1ADBEA6B7DD5D1C3467E71AEA0BAB74`.
- Package `com.yoyodev.personalpasswordapp`, version 1.1.1/code 2,
  minimum API 24, target/compile API 36, `allowBackup=false`, no debuggable flag.
- No `.jks`, `.keystore` or `password.dpapi` archive entries.

Archive comparison against the previously verified APK
`4E88D97D5846977CFE8E2C85B6572B9ED089B8C0042ACDAF5786399CE9A814C4`
found identical entry names and identical contents except for 36 native shared
libraries: nine libraries across four ABIs. The embedded JavaScript bundle,
manifest and DEX entries were identical. The cause of the native binary
differences was not established; this is not a byte-identical rebuild.

This verifies a fresh-source signed build on the existing computer using its
cached Android/Gradle toolchain. It does not establish an independent
clean-machine build, byte-for-byte reproducibility, signing-key recovery or
native behavior of the new artifact. The canonical APK and installed emulator
app were preserved; prior native evidence retains its original artifact scope.
The isolated APK remains at
`C:\ppa-clean-1001\android\app\build\outputs\apk\release\app-release.apk`.

## Production update on 2026-10-02

Production source `3dcc8a9` includes the focused MFA keyboard correction.
Tracked runtime and build inputs were compared by canonical Git hashes with the
existing isolated checkout; its three differing files were updated for this
build and restored afterward. Existing dependencies were reused without
installation. Expo prebuild and offline release assembly succeeded in 8m 25s.

- APK SHA-256: `595701D30778CC23C314FA84603F3417B0920FF1B3AF0C35649791BF48385238`.
- Verified v2 signing certificate SHA-256: `8F81A5384DCB171461E2DAC29E2A29C0A1ADBEA6B7DD5D1C3467E71AEA0BAB74`.
- Package: `com.yoyodev.personalpasswordapp`, version 1.1.1/code 2.
- Minimum API 24, target API 36; backup disabled and no debuggable attribute.
- Architectures: arm64-v8a, armeabi-v7a, x86 and x86_64.
- No signing keystore or password.dpapi entries were embedded in the APK.

The signed update installed without clearing data on API 35 emulator-5558.
The app started locked, unlocked the existing synthetic vault and retained its
single Signed35Fixture record. An unlocked screen capture was visually inspected
and was entirely black. Home followed by reopening returned to Vault locked.
The app was left locked. No factor, account or vault record was changed.

The canonical release APK was replaced only after verification. Its predecessor
was preserved in the temporary production-build stage. The isolated checkout's
original APK was restored and its hash matched the recorded clean-source build.

This verifies packaging and a local-vault update regression. It does not establish
authenticated production MFA keyboard behavior, physical-phone acceptance,
clean-machine or byte-identical reproducibility, or signing-key recovery.

## Complete MFA keyboard update

Source f3db276 built offline for all four architectures in 8m34s using the existing
isolated dependencies and dedicated private signing key. No dependency was
installed. APK SHA-256:
279060CE8A3ED43A49DFC7AE57FDC96D3C5979E73B11C3D7CF9BB866645129E4.

Apksigner verified v2 signing and the unchanged certificate SHA-256
8F81A5384DCB171461E2DAC29E2A29C0A1ADBEA6B7DD5D1C3467E71AEA0BAB74.
The package remains com.yoyodev.personalpasswordapp, version 1.1.1/code 2,
minimum API 24 and target API 36. Backup is disabled, the manifest has no
debuggable attribute, and arm64-v8a, armeabi-v7a, x86 and x86_64 are packaged.
No signing-key or password.dpapi archive entries were found. A verification-script
array comparison initially rejected matching certificate output; joining the
output into one string corrected that check before any installation.

The signed update installed on API 35 without clearing data. It started locked,
unlocked the existing vault and retained Signed35Fixture. An unlocked screen
capture was visually inspected and entirely black. Home and reopening relocked
the vault. The canonical APK was updated after preserving its predecessor.
The isolated checkout and its original clean APK were restored; the original
APK hash matched the prior recorded value. Production was left locked.

The current-source synthetic fixture independently passed all four MFA fields
and persistent labels above portrait and landscape keyboards at 200% fonts.
This APK packages those corrections, but authenticated production MFA keyboard
behavior remains outside the local-vault regression. Signing recovery,
clean-machine reproducibility, TalkBack and physical-device gates remain open.

## Clean payload rebuild on 2026-10-03

The canonical APK remained unchanged at SHA-256
`279060CE8A3ED43A49DFC7AE57FDC96D3C5979E73B11C3D7CF9BB866645129E4`.
An offline rebuild in the existing isolated checkout used current `app.json`,
`app/index.tsx` and `app/mfa.tsx`, the installed toolchain and the approved
dedicated signing key. The original source inputs were preserved and restored.
No dependencies were installed and no APK was installed or published.

The first build ran `:app:clean :password-crypto:clean :app:assembleRelease`
with `--offline --no-configuration-cache --no-build-cache --rerun-tasks --quiet`.
It produced APK `0BBE1E0960A13F297096FF4EF54D4BF49DCBF735AF0CC1FAA560FC354FE606E9`.
All 96 native libraries matched the canonical APK, as did the JavaScript bundle
and manifest. Only `classes3.dex` and `assets/dexopt/baseline.prof` differed.
SDK package metadata showed one fewer MainActivity method in that rebuild.
This attempt skipped native regeneration and was not a complete reproduction
of the configured native inputs.

One targeted correction ran Expo prebuild for Android with `--no-install` and
offline mode, then assembled release with the same build flags. Native
regeneration changed MainActivity's source hash. The resulting APK was
`F7C9E5494E69805D8616795A0F6F421FBA7D8719D5C071B5439063EC02B8009A`.
Every archive entry matched the canonical APK byte for byte. Compared ZIP entry
timestamps, compressed lengths and external attributes also matched.
Apksigner verified the dedicated certificate on both rebuilt APKs.
See [exact archive comparison](release-payload-rebuild-20261003.json).

This establishes a clean local rebuild of the packaged payload after native
regeneration, including all four ABIs. The signed APK hashes still differ;
the remaining container difference has not been localized. It does not prove
byte-identical APK or clean-machine reproducibility, or signing-key recovery.
The release gate remains open. Native regeneration must precede assembly;
compiling an existing generated Android directory alone is insufficient.

The next diagnostic is signing-block metadata. AGP can store encrypted library
dependency information in that block, according to the
[official dependency documentation](https://developer.android.com/build/dependencies#dependency-information-for-play-console).
That is a candidate explanation, not a verified cause for these APKs.

## Signing-block difference confirmed on 2026-10-03

The SDK-based [metadata comparator](../scripts/ApkSigningMetadata.java) compared
the canonical APK with the regenerated payload-equivalent APK. SHA-256 hashes
of the bytes before and after the signing block matched. The v2 signature block
and verity padding also matched. Only block `0x504b4453` differed.
See [exact comparison](release-signing-metadata-comparison.txt).

Android's [signflinger source](https://android.googlesource.com/platform/tools/base/+/refs/heads/studio-master-dev/signflinger/src/com/android/signflinger/SignedApk.java)
identifies that block as SDK dependency information. The
[official Gradle dependency documentation](https://developer.android.com/build/dependencies#dependency-information-for-play-console)
describes its encrypted contents and the supported `dependenciesInfo` opt-out.
This confirms the remaining difference is dependency metadata, not application
code, resources, the certificate or the v2 signature.

A targeted APK-only opt-out was prepared in the signing plugin, leaving bundle
metadata unchanged. Its isolated regeneration failed on a locked intermediate
`classes3.dex`. Gradle reported its sole 9.3.1 daemon idle; stopping that daemon
and retrying once hit the same lock. The daemon subsequently exited. No new APK
was produced, and the unverified plugin change was reverted.

The failed regeneration partially cleared the isolated Android directory; its
Gradle wrapper is now absent. That disposable directory requires recovery
before further builds. The copied app configuration, screens and signing plugin
were restored to their original isolated-checkout contents. The primary
repository's canonical APK retains hash `279060CE8A3ED43A49DFC7AE57FDC96D3C5979E73B11C3D7CF9BB866645129E4`.
Private signing files and installed apps were not changed. Reproducibility,
clean-machine and signing recovery acceptance remain open.

## Byte-identical local APK packaging on 2026-10-03

The locked temporary Android directory was moved intact to
`C:\ppa-clean-1001\android-lock-preserved-20261003` after both paths were checked
to remain inside the isolated checkout. Fresh Android generation at the original
path then succeeded without installing dependencies or deleting the locked tree.

The persistent release-signing plugin now sets `dependenciesInfo.includeInApk`
to false. This excludes the encrypted dependency-information block responsible
for the differing APK hashes. Bundle dependency metadata is unchanged. APK
uploads consequently do not carry that optional Play Console dependency report;
the application's dependencies, code and resources are unchanged.

Current app configuration and screens plus the modified signing plugin were
supplied to the isolated checkout. Expo Android prebuild used offline mode and
`--no-install`. Gradle ran
`:app:packageRelease --rerun :app:assembleRelease --offline --no-configuration-cache --no-build-cache --quiet`
twice. The first invocation compiled the freshly generated Android project;
the second independently forced packaging without forcing compilation again.
Both APK files have SHA-256
`C8DDE62C05AC5FB3240CF9FEAB952B3C3FE203CC76F59CDF78304809F4C7D754`.
This proves byte-identical local packaging, not two independent clean-machine
compilations.

All archive entries match the previously verified canonical APK exactly. SDK
metadata inspection confirms the dependency-information block is absent.
Apksigner verified v2 signing and the existing dedicated certificate. The
previous canonical APK was preserved outside the repository before replacement.
The new canonical artifact remains at
`android/app/build/outputs/apk/release/app-release.apk`.

The signed update installed on the existing API 35 emulator without resetting
data and opened at Vault locked. No additional account or physical-device
acceptance is inferred. The isolated source inputs were restored afterward.
See [exact comparison](release-reproducibility-20261003.json) and
[signing-block inspection](release-reproducibility-signing-blocks.txt).
The local whole-file hash discrepancy is resolved. Independent clean-machine
reproduction and signing-key recovery remain unverified, so the broader release
gate stays open.
# Latest canonical artifact: linking correction

The canonical APK was updated on 2026-10-03 after source `a5913ce` was regenerated, built offline, verified with the existing release certificate and exercised on API 35. SHA-256: `B6290DE872060E35359A488453236237024D7B8820FE126B24D488817FEA80E6`. The packaged linking scheme resolves Account and its Back to vault action returns locked. Earlier hashes below are historical artifacts. See [signed linking correction and limits](release-linking-20261003.md).

## USB signing recovery verified on 2026-10-03

With the user's approved USB destination, an authenticated encrypted backup of the existing release keystore and recoverable signing password was written outside the repository. The generated 256-bit recovery password was retained in a separate private local file, not on the USB or in Git. Backup encryption uses AES-256-GCM with a random nonce and PBKDF2-HMAC-SHA256 (600,000 iterations, random salt).

Recovery from the USB backup reproduced the keystore and password. The recovered key signed a temporary copy of the canonical APK; Android SDK verification confirmed the original dedicated signing certificate. The self-contained recovery helper and instructions were also copied to the USB and verified against the same recovered keystore. Temporary plaintext signing-password files were deleted after use. The canonical APK and production signing files were preserved. See [sanitized recovery result](signing-recovery-20261003.json).

This verifies local recovery from an external encrypted backup. The recovery password must also be retained securely somewhere separate from the USB and original PC for disaster recovery. No independent second-machine recovery is claimed.

## Independent build runner blocked on 2026-10-03

The latest GitHub Actions run for source `01947be` failed before any build step ran. GitHub's check annotation states that the job was not started because recent account payments failed or the spending limit needs to be increased. This is a runner/account blocker, not evidence of a project compilation failure. No billing settings were changed. The prior byte-identical local packaging result remains valid; independent clean-machine reproduction remains unverified. See [blocked build run](https://github.com/yoyodevc/PersonalPasswordApp/actions/runs/37122066130).

## Verification signing for the hosted build

The existing GitHub workflow now creates a temporary 3072-bit RSA verification key on the runner and supplies its masked password through the job environment. Production signing material is not uploaded. Artifact names explicitly identify verification APKs; their temporary certificate differs from the production identity, so they cannot update a production-key installation. Workflow YAML and environment wiring checks passed, and the same environment-based keytool command passed locally. A hosted run remains unverified because GitHub rejected the runner before any step started.
