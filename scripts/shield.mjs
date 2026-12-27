import { writeFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
process.chdir(fileURLToPath(new URL("../extension/", import.meta.url)));
const base = "https://raw.githubusercontent.com/hagezi/dns-blocklists/main/";
const path = "wildcard/nsfw-onlydomains.txt";
async function get(file) {
  const res = await fetch(base + file);
  if (!res.ok) throw Error("Unable to load " + file);
  return res.text();
}
const [text, license] = await Promise.all([get(path), get("LICENSE")]);
const domains = text.split(/\r?\n/).filter((d) => d && !d.startsWith("#"));
if (
  !license.includes("GNU GENERAL PUBLIC LICENSE") ||
  domains.length < 10000 ||
  domains.some((d) => !/^[a-z0-9.-]+$/.test(d))
)
  throw Error("Unexpected list format");
const keep = [
  "whatsapp.com",
  "whatsapp.net",
  "wa.me",
  "youtube.com",
  "youtu.be",
  "ytimg.com",
  "googlevideo.com",
  "youtube-nocookie.com",
];
if (
  domains.some((d) =>
    keep.some((k) => k === d || k.endsWith("." + d) || d.endsWith("." + k)),
  )
)
  throw Error("Review list before publishing");
const rules = [];
for (let i = 0; i < domains.length; i += 10000)
  rules.push({
    id: rules.length + 1,
    action: { type: "block" },
    condition: {
      requestDomains: domains.slice(i, i + 10000),
      resourceTypes: ["main_frame", "sub_frame"],
    },
  });
await writeFile("adult-rules.json", JSON.stringify(rules));
await writeFile(
  "LIST-LICENSE.txt",
  text
    .split("\n")
    .filter((l) => l.startsWith("#"))
    .join("\n") +
    "\nSource: " +
    base +
    path +
    "\nFocusGrove grouped the domain list into frame blocking rules. The list and its conversion are licensed under GPL-3.0.\n\n" +
    license,
);
execFileSync("zip", [
  "-q",
  "-FS",
  "../public/focus-shield.zip",
  "manifest.json",
  "worker.js",
  "bridge.js",
  "adult-rules.json",
  "LIST-LICENSE.txt",
]);
console.log("Packaged", domains.length, "domain entries");
