// Operator-only CLI. Uses the signed-in Firebase CLI or a short-lived Google access token.
import { createRequire } from "node:module";
import { randomUUID } from "node:crypto";
const [uid, device, body] = process.argv.slice(2);
if (
  !/^[A-Za-z0-9_-]{1,128}$/.test(uid || "") ||
  (device && !/^[a-f0-9-]{36}$/i.test(device)) ||
  (device && (!body?.trim() || body.length > 200))
) {
  console.error(
    'Usage: node scripts/notify-device.mjs USER_UID [DEVICE_UUID "message up to 200 characters"]',
  );
  process.exit(1);
}
let token = process.env.KIT_ACCESS_TOKEN;
if (!token) {
  const require = createRequire(import.meta.url);
  const { execFileSync } = require("node:child_process");
  const { dirname } = require("node:path");
  const cli =
    process.env.FIREBASE_TOOLS_DIR ||
    dirname(
      execFileSync(
        "npm",
        [
          "exec",
          "--offline",
          "--package=firebase-tools",
          "--",
          "which",
          "firebase",
        ],
        { encoding: "utf8" },
      ).trim(),
    ) + "/../firebase-tools";
  const auth = require(cli + "/lib/auth.js");
  const account = auth.getGlobalDefaultAccount();
  if (!account) throw Error("Sign into Firebase CLI first");
  token = (
    await auth.getAccessToken(account.tokens.refresh_token, [
      "https://www.googleapis.com/auth/cloud-platform",
    ])
  ).access_token;
}
const project = "focusgrove-aditox";
const base =
  "https://firestore.googleapis.com/v1/projects/" +
  project +
  "/databases/(default)/documents/users/" +
  uid +
  "/kitDevices";
async function request(url, method = "GET", data) {
  const response = await fetch(url, {
    method,
    headers: {
      authorization: "Bearer " + token,
      "content-type": "application/json",
    },
    body: JSON.stringify(data),
  });
  if (!response.ok)
    throw Error(
      "Provider returned " +
        response.status +
        " " +
        (await response.json()).error?.status,
    );
  return response.json();
}
if (!device) {
  let cursor = "";
  do {
    const page = await request(
      base + "?pageSize=100&pageToken=" + encodeURIComponent(cursor),
    );
    for (const { name, fields: f } of page.documents || [])
      console.log(
        name.split("/").pop(),
        f.platform?.stringValue,
        f.version?.stringValue,
        f.seen?.timestampValue,
      );
    cursor = page.nextPageToken;
  } while (cursor);
} else {
  const url = base + "/" + device;
  const { fields, updateTime } = await request(url);
  const platform = fields.platform?.stringValue;
  if (platform === "android") {
    const target = fields.token?.stringValue;
    if (!target) throw Error("No registered Android token");
    await request(
      "https://fcm.googleapis.com/v1/projects/" + project + "/messages:send",
      "POST",
      {
        message: {
          token: target,
          data: { uid, body },
          android: {
            priority: "HIGH",
            ttl: "3600s",
            restricted_package_name: "app.focusgrove.mobile",
          },
        },
      },
    );
    console.log("Accepted by FCM");
  } else if (["windows", "macos"].includes(platform)) {
    await request(
      url +
        "?updateMask.fieldPaths=notice&currentDocument.updateTime=" +
        encodeURIComponent(updateTime),
      "PATCH",
      {
        fields: {
          notice: {
            mapValue: {
              fields: {
                id: { stringValue: randomUUID() },
                body: { stringValue: body },
                expires: { integerValue: String(Date.now() + 3600000) },
              },
            },
          },
        },
      },
    );
    console.log("Posted to selected desktop device");
  } else throw Error("Unknown device platform");
}
