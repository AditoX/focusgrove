# FocusGrove

[Open FocusGrove](https://focusgrove-aditox.vercel.app) · [Firebase console](https://console.firebase.google.com/project/focusgrove-aditox/overview)

FocusGrove uses React, Vite, Firebase Authentication and Cloud Firestore. The dashboard works as a guest. Signing in imports guest sessions and uses the guest target if the account has no existing target. Use a separate browser profile on a shared device because Firestore caches data on disk.

## Study

- Set a daily target in hours, using decimals for partial hours (e.g. 1.5 for 90 minutes). Targets are rounded to the nearest minute. The starting target is two hours.
- Pomodoro defaults to 25 minutes, with a five-minute break and a 15-minute break after every fourth round. Start breaks and subsequent sessions manually. Focus timer is a standalone 50-minute countdown. Use the sliders button to set hours and minutes for each timer and minutes for breaks.
- Refreshing the page restores the countdown on that device. Pause and break time do not count. The dashboard includes unsaved focus time. Finish a timer or save a partial session to post results to your groups.
- Each week starts Sunday at midnight in Asia/Kolkata, anchored to December 27, 2026. Scores reset without removing past sessions. The chart compares each day to your current target.
- Sign up with an email and password. Create a group and privately share its 12-character code. Anyone with the code and an account can join. Members see display names, weekly scores and the latest 80 messages. Delete your messages before leaving if needed. Rankings use self-reported time and are intended for friendly competition.

## Desktop shield

Download the ZIP in Focus shield. Extract it, enable developer mode on the extensions page and use Load unpacked. Enable private access separately for automatic closure of newly opened private windows visible to the extension. Save work and close existing private windows first. Reload the deployed site to connect.

Focus Shield blocks Instagram during focus and can close new Incognito or Private windows. It also checks domains against a bundled HaGeZi blocklist, distributed with its license in extension/LIST-LICENSE.txt. Other websites, including WhatsApp and YouTube, stay accessible. Domain lists can miss or misclassify sites. It checks tab URLs locally to redirect attention from existing tabs. It cannot filter content within allowed domains, other browser profiles, mobile apps or other devices. Pauses and breaks release the filter. If the site closes, the scheduled end still releases it. This is voluntary focus support.

Brave Tor needs [separate administrator setup](https://focusgrove-aditox.vercel.app/brave.html) and a browser restart. This policy affects the device independently of the timer.

## Development

Use Node 22.12 or later and npm. Run npm ci, then npm run dev. Run npm test for timer tests and npm run build for production. The Firebase client configuration in src/firebase.json is public by design. Firestore rules enforce access. Never put service account credentials in the frontend.

The integration scripts use /usr/bin/chromium. Run node tests/look.mjs with the dev server running for visual checks. Run node tests/extension.mjs for an isolated extension check. The optional tests/browser.mjs script creates actual disposable accounts and a group in the configured Firebase project. Use a test project for repeat runs.

Deploy rules with firebase deploy --only firestore:rules. Publish the app with vercel --prod. If changing the production domain, update Firebase authorized domains, both extension files referencing the host and run node scripts/shield.mjs to refresh the bundled filter and rebuild public/focus-shield.zip (requires zip).
