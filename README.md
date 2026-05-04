# Texas Holdem Private

Private mobile-first Texas Hold'em simulation app using virtual chips only.

## How to run locally

Open `index.html` in a browser for quick local UI checks.

For Android WebView testing, use Capacitor so the app runs from packaged local web assets instead of `file://`:

```powershell
npm install
npm run build
npm run cap:sync
npm run android:open
```

## How to deploy to Netlify

The current web app is static. Netlify builds the `www` folder from the root files.

```powershell
npm install
npm run build
npx netlify deploy --dir=www
```

In Netlify, use the included `netlify.toml`:

- Build command: `npm run build`
- Publish directory: `www`

## How to build Android APK

First-time Capacitor setup has already been applied with:

```powershell
npm install @capacitor/core @capacitor/cli @capacitor/android
npx cap init "Texas Holdem Private" "com.privateapp.texasholdem" --web-dir www
npx cap add android
```

Build a debug APK:

```powershell
npm install
npm run build
npm run android:debug
```

This Capacitor Android 8 project builds with JDK 21 and Android SDK API 35.

The debug APK is created at:

```text
android\app\build\outputs\apk\debug\app-debug.apk
```

Open the native project in Android Studio:

```powershell
npm run android:open
```

Android permissions configured:

- `RECORD_AUDIO` for microphone access
- `MODIFY_AUDIO_SETTINGS` for voice/audio control
- `POST_NOTIFICATIONS` for Android notification prompts
- `INTERNET` for WebView/network features
