import { build } from "vite";
import { mkdirSync, writeFileSync } from "node:fs";

// Package a standalone temporary browser page with each native app.
const result = await build({
  configFile: false,
  publicDir: false,
  logLevel: "error",
  build: {
    write: false,
    lib: {
      entry: "src/login-browser.js",
      formats: ["iife"],
      name: "FocusGroveLogin",
    },
  },
});
const script = [result]
  .flat()[0]
  .output.find((item) => item.type === "chunk").code;
mkdirSync(process.argv[2], { recursive: true });
writeFileSync(
  process.argv[2] + "/login.html",
  `<!DOCTYPE html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="referrer" content="no-referrer"><title>Sign in to FocusGrove</title>
<style>
body{margin:0;background:#f6f8f3;color:#163f2e;font:16px/1.5 system-ui;display:grid;min-height:95vh;place-items:center}
main{box-shadow:0 8px 38px #163f2e0d;background:white;padding:32px;border:1px solid #d3dfd3;border-radius:24px;max-width:380px;margin:14px}
h1{line-height:1.1;letter-spacing:-1px}p{color:#4c6258}b{color:#205d42}
button{cursor:pointer;color:white;background:#205d42;border:none;padding:14px 20px;border-radius:30px;font:600 16px system-ui;width:100%}
button:disabled{opacity:.55}button+button{color:#205d42;background:none;margin-top:6px}
</style>
<main><b>FocusGrove</b><h1>Sign in to the app</h1>
<p role="status">Continue only if you opened this page from FocusGrove on this device. Your Google sign-in will be shared with that app.</p>
<button id="login">Continue with Google</button><button id="cancel">Cancel</button></main>
<script>${script.replace(/<\/script/gi, "<\\/script")}</script></html>`,
);
