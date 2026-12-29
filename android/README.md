# FocusGrove for Android

The Android build bundles the dashboard, offline artwork and Firebase client. It uses the phone's Android System WebView, so keep WebView updated. Android 8 or newer is required.

## Build

Install Android SDK platform 36, build tools 36.0.0, a JDK, Node.js, OpenSSL and zip. Set ANDROID_HOME to the SDK directory and run these commands at the repository root.

```sh
npm ci
npm run apk
```

The signed artifact is `android/build/FocusGrove.apk`. The first build creates the signing key and password under `~/.local/share/focusgrove-android` unless FOCUSGROVE_KEYS specifies another directory. Back up both files privately. Updates need the same key and a higher versionCode in AndroidManifest.xml.

## Try the blocker

1. Open App blocking below the timer, choose apps and save the selection.
2. Select FocusGrove under Usage access and Display over other apps in Android Settings. Both permissions are optional for using the study timer.
3. Start a Pomodoro or Focus timer. Opening a chosen app displays a return card. If Android prevents automatic return, tap the card.
4. Pause the timer, end the session, start a break, or clear the selection to stop blocking.

The selected package names stay in local app preferences. The native service processes app transitions in memory while a focus interval runs and keeps no usage history. It leaves the launcher, settings and dialer available. Removing the task from recents, force stopping the app, revoked permissions and manufacturer background limits can interrupt blocking. This is a voluntary focus aid.

For the UI smoke test, serve dist-android on localhost port 4187 and run `node tests/android.mjs`. This test simulates the Android bridge. Test the native permissions and return prompt separately on a device.
