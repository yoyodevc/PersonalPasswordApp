set -euo pipefail
mkdir -p /workspace/app
cd /workspace/app
tar -xf /input/source.tar
cp /input/.env.local .env.local
npm ci --ignore-scripts --no-audit --no-fund --maxsockets=4 --fetch-retries=4 --fetch-retry-mintimeout=20000 --fetch-timeout=300000 > /workspace/npm-install.log 2>&1
sdkmanager 'build-tools;35.0.0' > /workspace/sdk35-install.log 2>&1
npx expo prebuild --platform android --no-install > /workspace/prebuild.log 2>&1
export PPA_RELEASE_STORE_FILE="$(mktemp -d /workspace/verification-signing.XXXXXX)/release.jks"
export PPA_RELEASE_STORE_PASSWORD="$(openssl rand -hex 32)"
export PPA_RELEASE_KEY_PASSWORD="$PPA_RELEASE_STORE_PASSWORD"
keytool -genkeypair -noprompt -keystore "$PPA_RELEASE_STORE_FILE" -alias personal-password-app -keyalg RSA -keysize 3072 -validity 30 -dname 'CN=PersonalPasswordApp isolated verification' -storepass:env PPA_RELEASE_STORE_PASSWORD -keypass:env PPA_RELEASE_KEY_PASSWORD > /workspace/keytool.log 2>&1
chmod +x android/gradlew
./android/gradlew -p android app:assembleRelease --no-daemon --console=plain --max-workers=2 > /workspace/gradle-build.log 2>&1
cp android/app/build/outputs/apk/release/app-release.apk /output/linux-verification.apk
sha256sum /output/linux-verification.apk > /output/linux-verification.sha256
printf 'FreshLinuxReleaseBuildPassed=True\n'
