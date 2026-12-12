import { readFileSync } from "node:fs";
import { svelte } from "@sveltejs/vite-plugin-svelte";
import { defineConfig, type Plugin } from "vite";

const DATA = new URL("../dist/", import.meta.url);

/** Fichiers publiés par le Data Builder : le manifeste et ce qu'il cite, rien d'autre. */
function files(): string[] {
  const manifest = JSON.parse(readFileSync(new URL("manifest.json", DATA), "utf8")) as Record<"packs" | "catalogue", { file: string }[]> & { vault?: { file: string }[]; activities?: { file: string }[] };
  return ["manifest.json", ...manifest.packs.map((x) => x.file), ...manifest.catalogue.map((x) => x.file), ...(manifest.vault ?? []).map((x) => x.file), ...(manifest.activities ?? []).map((x) => x.file)];
}

function data(): Plugin {
  return {
    name: "data",
    configureServer(server) {
      server.middlewares.use("/data/", (req, res, next) => {
        const name = (req.url ?? "").split("?")[0]!.replace(/^\//, "");
        if (!files().includes(name)) return next();
        res.setHeader("Content-Type", "application/json");
        res.end(readFileSync(new URL(name, DATA)));
      });
    },
    generateBundle() {
      for (const name of files()) this.emitFile({ type: "asset", fileName: `data/${name}`, source: readFileSync(new URL(name, DATA)) });
    },
  };
}

// docs/CLIENT.md §7. Absente en développement : Vite y injecte ses propres scripts.
const CSP = "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' https://render.guildwars2.com https://tiles.guildwars2.com; connect-src 'self' https://api.guildwars2.com; base-uri 'none'; form-action 'none'";

function csp(): Plugin {
  return {
    name: "csp",
    apply: "build",
    transformIndexHtml: () => [{ tag: "meta", attrs: { "http-equiv": "Content-Security-Policy", content: CSP }, injectTo: "head-prepend" }],
  };
}

export default defineConfig({
  base: "./",
  plugins: [svelte(), data(), csp()],
  build: { target: "es2022", modulePreload: false, assetsInlineLimit: 0 },
  // Le moteur est à côté de client/.
  server: { fs: { allow: [".", "../engine/src"] } },
});
