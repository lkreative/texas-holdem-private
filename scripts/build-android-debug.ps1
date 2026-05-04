$ErrorActionPreference = "Stop"

$jdkHome = "C:\Program Files\Eclipse Adoptium\jdk-21.0.11.10-hotspot"
$sdkHome = Join-Path $env:LOCALAPPDATA "Android\Sdk"

if (-not (Test-Path (Join-Path $jdkHome "bin\java.exe"))) {
  throw "JDK 21 not found at $jdkHome"
}

if (-not (Test-Path (Join-Path $sdkHome "platforms\android-35"))) {
  throw "Android SDK API 35 not found at $sdkHome"
}

$env:JAVA_HOME = $jdkHome
$env:ANDROID_HOME = $sdkHome
$env:ANDROID_SDK_ROOT = $sdkHome
$env:Path = "$env:JAVA_HOME\bin;$env:ANDROID_HOME\platform-tools;$env:ANDROID_HOME\cmdline-tools\latest\bin;$env:Path"

npm run copy:web
npx cap sync android

Push-Location android
try {
  .\gradlew.bat assembleDebug
}
finally {
  Pop-Location
}
