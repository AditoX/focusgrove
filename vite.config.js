import { copyFileSync } from "node:fs";
import { defineConfig } from "vite";

export default defineConfig(({ mode }) =>
  mode === "desktop"
    ? {
        build: { target: ["safari15", "chrome105"], copyPublicDir: false },
        plugins: [
          {
            name: "bundle-desktop-artwork",
            writeBundle({ dir }) {
              for (const name of ["valley.webp", "grove.svg", "camp.svg"])
                copyFileSync("public/" + name, dir + "/" + name);
            },
          },
        ],
      }
    : {},
);
