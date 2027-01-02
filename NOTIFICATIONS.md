# Individual KIT notices

KIT 1.8 registers a signed-in installation under the account's private Firestore path
`users/{uid}/kitDevices/{deviceId}`. Use the existing KIT account UID, not an email.
Registration starts when KIT notifications are on. Android also requires system
notification permission and Google Play services. Never paste a registration token
or operator credential into a message.

## Send to one installation

Run from the repository on an operator machine with Node and the signed-in
Firebase CLI. The CLI needs permission to read and update the selected user's
device records and send FCM messages. Set FIREBASE_TOOLS_DIR to the installed
firebase-tools package directory if it isn't in npm's offline cache. Alternatively,
KIT_ACCESS_TOKEN can supply a short-lived Google OAuth access token.

1. List device IDs, platforms, versions and last registration times for the account.

   `node scripts/notify-device.mjs USER_UID`

2. Pick one device UUID from that list. Use a short plain-text message of up to
   200 characters. It can appear on the lock screen, so omit private information.

   `node scripts/notify-device.mjs USER_UID DEVICE_UUID "A KIT update is available. Open Downloads to install it."`

The sender has no broadcast mode. No browser permission, tab or extension is
needed. The result confirms submission, not display. Registration records may
outlive an installation or sign-out. A recent registration is not proof of reachability.

## Platform behavior

- Android uses Firebase Cloud Messaging with an hour of delivery time. The OS
  can delay delivery. A force-stopped app needs to be reopened. The receiver
  checks the signed-in UID and system permission before displaying a notification.
- Windows and macOS listen for updates to the selected installation's Firestore
  record. Turn on notifications and the tray option in timer settings to keep KIT
  running when closing the window. Use Quit KIT from the tray menu to exit.
  A fully quit app can only receive the latest unexpired notice after reopening.
  Desktop keeps one notice per device, so a newer notice replaces a pending one.
- App update checks continue separately for users on older versions. Chat, timer
  completion and update alerts have not been converted into automatic FCM sends.
