# FocusGrove

[Open FocusGrove](https://focusgrove-aditox.vercel.app) · [Firebase console](https://console.firebase.google.com/project/focusgrove-aditox/overview)

FocusGrove uses React, Vite, Firebase Authentication and Cloud Firestore. The dashboard works as a guest. Signing in imports guest sessions and uses the guest target if the account has no existing target. Use a separate browser profile on a shared device because Firestore caches data on disk.

## Study

- Set a daily target in hours, using decimals for partial hours (e.g. 1.5 for 90 minutes). Targets are rounded to the nearest minute. The starting target is two hours.
- Pomodoro defaults to 25 minutes, with a five-minute break and a 15-minute break after every fourth round. Start breaks and subsequent sessions manually. Focus timer is a standalone 50-minute countdown. Use the sliders button to set hours and minutes for each timer and minutes for breaks.
- Refreshing the page restores the countdown on that device. Pause and break time do not count. The dashboard includes unsaved focus time. Finish a timer or save a partial session to post results to your groups.
- Each week starts Sunday at midnight in Asia/Kolkata, anchored to December 27, 2026. Scores reset without removing past sessions. The chart compares each day to your current target.
- Sign up with an email and password. Create a group and privately share its 12-character code. Anyone with the code and an account can join. Members see display names, weekly scores and the latest 80 messages. Delete your messages before leaving if needed. Rankings use self-reported time and are intended for friendly competition.

## Desktop downloads

[Download FocusGrove](https://focusgrove-aditox.vercel.app/download/) for Android, Windows x64 or macOS on Intel or Apple silicon. Windows installers are unsigned. The Mac app is ad hoc signed and has no Apple notarization. Use the web version if the operating system blocks installation.

The Tauri app bundles the interface, timer and artwork. Use the pin in the header to keep the window on top. The app requests attention when a timer completes in the background. Your active countdown, guest sessions and timer settings stay on that device. Sign in with the same email to sync saved sessions, your profile, daily target and study groups. Internet access is required for authentication and live updates.

For Focus Shield, open the web version in Chrome or Brave in the profile with the extension installed. You can install the web app from the browser menu. The web app caches the interface for offline startup after the first online visit. It never caches installer files or Firebase API responses in the service worker.

## Desktop shield

Download the ZIP in Focus shield. Extract it, enable developer mode on the extensions page and use Load unpacked. Enable private access separately for automatic closure of newly opened private windows visible to the extension. Save work and close existing private windows first. Reload the deployed site to connect.

Focus Shield blocks Instagram during focus and can close new Incognito or Private windows. It also checks domains against a bundled HaGeZi blocklist, distributed with its license in extension/LIST-LICENSE.txt. Other websites, including WhatsApp and YouTube, stay accessible. Domain lists can miss or misclassify sites. It checks tab URLs locally to redirect attention from existing tabs. It cannot filter content within allowed domains, other browser profiles, mobile apps or other devices. Pauses and breaks release the filter. If the site closes, the scheduled end still releases it. This is voluntary focus support.

Brave Tor needs [separate administrator setup](https://focusgrove-aditox.vercel.app/brave.html) and a browser restart. This policy affects the device independently of the timer.

## Development

Use Node 22.12 or later and npm. Run npm ci, then npm run dev. Run npm test for timer tests and npm run build for production. The Firebase client configuration in src/firebase.json is public by design. Firestore rules enforce access. Never put service account credentials in the frontend.

The integration scripts use /usr/bin/chromium. Run node tests/look.mjs with the dev server running for visual checks. Run node tests/extension.mjs for an isolated extension check. The optional tests/browser.mjs script creates actual disposable accounts and a group in the configured Firebase project. Use a test project for repeat runs.

Deploy rules with firebase deploy --only firestore:rules. Publish the app with vercel --prod. If changing the production domain, update Firebase authorized domains, both extension files referencing the host and run node scripts/shield.mjs to refresh the bundled filter and rebuild public/focus-shield.zip (requires zip).

## Building desktop releases

Use Rust stable, Node.js and the [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/). Run `npm ci` and `npm run desktop -- dev` for development. Run `npm run desktop -- build --ci` to bundle on your host. The desktop build copies only the app artwork from public so existing installers stay out of subsequent builds.

1. Keep versions aligned in package.json, src-tauri/Cargo.toml, src-tauri/tauri.conf.json and download/index.html, including release links. Refresh lockfiles.
2. Run **Desktop installers** in GitHub Actions. Select all platforms or a runner to rebuild one. On macOS the workflow checks the two architectures, signature and startup before verifying the DMG. Run **Test Windows installer** with the Windows build run ID to test installation and launch.
3. Run `gh run download RUN_ID --dir /tmp/fg-packages` with a fresh destination. For separate runs, use `-n FocusGrove-macOS --dir /tmp/fg-packages/FocusGrove-macOS` or the equivalent Windows artifact name.
4. On Linux run `scripts/package-downloads.sh /tmp/fg-packages` to assemble the Windows and macOS downloads and checksums. Review the release files before publishing. The public website serves these files without requiring a GitHub account.
5. Run `npm test`, `npm run build`, then `npx vite preview --port 4217`. In another terminal, run `node tests/download.mjs` to check responsive layouts, offline restart and all five hashes. Use the URL environment variable to repeat on production.

### Group chat moderation

Clients atomically reserve a 30-second account-wide cooldown and enqueue a private Firestore document. The Vercel endpoint checks the caller's Firebase token and claims that document once. Set NVIDIA_API_KEY and CHAT_WORKER_ACCOUNT as production secrets. The latter contains the email and password of the restricted worker identity named in firestore.rules.

Only messages composed of recognized study vocabulary pass the local privacy screen. Other languages, names and unknown words require manual review. Unavailable moderation also leaves the message private. Administrators can review chatReview in Firebase Console, discard entries, or manually publish an approved message with its original uid, text and a Firestore timestamp. Older installed clients need an update to submit messages.
