import { webShell } from "./scripts/web-shell.js";
import { copyFileSync } from "node:fs";
import { defineConfig } from "vite";

export default defineConfig(({ mode }) =>
  mode === "desktop" || mode === "android"
    ? {
        build: { target: ["safari15", "chrome105"], copyPublicDir: false },
        plugins: [
          {
            name: "bundle-app-artwork",
            writeBundle({ dir }) {
              for (const name of ["kit.svg", "grove.svg", "grove-red.svg", "camp.svg"])
                copyFileSync("public/" + name, dir + "/" + name);
            },
          },
        ],
      }
    : {
        build: {
          rolldownOptions: { input: ["index.html", "download/index.html"] },
        },
        plugins: [
          webShell(),
          {
            name: "web-install",
            transformIndexHtml() {
              return [
                {
                  tag: "link",
                  attrs: { rel: "manifest", href: "/manifest.webmanifest" },
                  injectTo: "head",
                },
              ];
            },
          },
        ],
      },
);
