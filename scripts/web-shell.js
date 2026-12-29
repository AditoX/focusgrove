import { readFileSync, writeFileSync, mkdirSync, copyFileSync } from "node:fs";
import { createHash } from "node:crypto";

export function webShell() {
  return {
    name: "offline-web-shell",
    writeBundle({ dir }, bundle) {
      mkdirSync(dir + "/app", { recursive: true });
      copyFileSync(dir + "/index.html", dir + "/app/index.html");
      const files = [
        "/",
        "/app/",
        "/grove.svg",
        "/camp.svg",
        "/grove-red.svg",
        "/icon-192.png",
        "/icon-512.png",
        "/manifest.webmanifest",
        ...Object.keys(bundle)
          .filter((file) => file.startsWith("assets/"))
          .map((file) => "/" + file),
      ];
      const worker = readFileSync("scripts/service-worker.js", "utf8");
      const hash = createHash("sha256").update(worker);
      for (const file of files)
        hash.update(
          readFileSync(
            dir + (file === "/" || file === "/app/" ? "/index.html" : file),
          ),
        );
      const version = hash.digest("hex").slice(0, 16);
      writeFileSync(
        dir + "/sw.js",
        `const CACHE = "focusgrove-shell-${version}", FILES = ${JSON.stringify(files)};\n${worker}`,
      );
    },
  };
}
