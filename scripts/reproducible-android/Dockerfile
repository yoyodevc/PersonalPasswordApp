FROM eclipse-temurin:17-jdk-jammy AS java
FROM node:24-slim
COPY --from=java /opt/java/openjdk /opt/java/openjdk
ENV JAVA_HOME=/opt/java/openjdk
ENV ANDROID_HOME=/opt/android-sdk
ENV ANDROID_SDK_ROOT=/opt/android-sdk
ENV PATH=/opt/java/openjdk/bin:/opt/android-sdk/cmdline-tools/latest/bin:/opt/android-sdk/platform-tools:$PATH
RUN apt-get update -qq && apt-get install -y -qq --no-install-recommends ca-certificates curl unzip git openssl python3 build-essential > /tmp/apt.log && apt-get clean
RUN curl -fsSL https://dl.google.com/android/repository/commandlinetools-linux-15859902_latest.zip -o /tmp/tools.zip && echo '4e4c464f145a7512b57d088ac6c278c03c9eea610886b35a5e0804e74eedf583  /tmp/tools.zip' | sha256sum -c - && mkdir -p /opt/android-sdk/cmdline-tools && unzip -q /tmp/tools.zip -d /opt/android-sdk/cmdline-tools && mv /opt/android-sdk/cmdline-tools/cmdline-tools /opt/android-sdk/cmdline-tools/latest && rm /tmp/tools.zip
RUN yes | sdkmanager --licenses > /tmp/licenses.log
RUN sdkmanager 'platforms;android-36' 'build-tools;36.0.0' 'platform-tools' 'ndk;27.1.12297006' 'ndk;28.2.13676358' 'cmake;3.22.1' > /tmp/sdk-install.log 2>&1
WORKDIR /workspace
