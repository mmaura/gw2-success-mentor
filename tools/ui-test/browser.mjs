/** Firefox sans fenêtre, piloté par WebDriver BiDi ; sert `client/dist/`. Aucune dépendance. */
import { spawn } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { extname, join, normalize } from "node:path";

const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml" };
export const pause = (ms) => new Promise((ok) => setTimeout(ok, ms));

const listen = (server) => new Promise((ok) => server.listen(0, "127.0.0.1", () => ok(server.address().port)));

async function freePort() {
  const s = createServer();
  const port = await listen(s);
  await new Promise((ok) => s.close(ok));
  return port;
}

/** `preload` : code exécuté avant la page. */
export async function open(root, preload) {
  const server = createServer((req, res) => {
    const path = normalize(decodeURIComponent(new URL(req.url, "http://x").pathname));
    try {
      const body = readFileSync(join(root, path === "/" ? "index.html" : path));
      res.writeHead(200, { "Content-Type": TYPES[extname(path)] ?? "text/html" }).end(body);
    } catch {
      res.writeHead(404).end();
    }
  });
  const port = await listen(server);
  const profile = mkdtempSync(join(tmpdir(), "gw2-ui-"));
  const debug = await freePort();
  const firefox = spawn("firefox", ["--headless", "--no-remote", "--profile", profile, "--remote-debugging-port", String(debug)], { stdio: "ignore" });
  let ws;
  for (let i = 0; i < 60 && !ws; i++) {
    ws = await new Promise((ok) => {
      const w = new WebSocket(`ws://127.0.0.1:${debug}/session`);
      w.onopen = () => ok(w);
      w.onerror = () => ok(undefined);
    });
    if (!ws) await pause(500);
  }
  if (!ws) throw new Error("Firefox ne répond pas");
  let last = 0;
  const waiting = new Map();
  const errors = [];
  ws.onmessage = ({ data }) => {
    const m = JSON.parse(data);
    if (m.method === "log.entryAdded" && m.params.level === "error") errors.push(m.params.text);
    const [ok, no] = waiting.get(m.id) ?? [];
    waiting.delete(m.id);
    if (m.type === "error") no?.(new Error(`${m.error} : ${m.message}`));
    else ok?.(m.result);
  };
  const send = (method, params = {}) => new Promise((ok, no) => {
    waiting.set(++last, [ok, no]);
    ws.send(JSON.stringify({ id: last, method, params }));
  });
  await send("session.new", { capabilities: {} });
  await send("session.subscribe", { events: ["log.entryAdded"] });
  const { context } = await send("browsingContext.create", { type: "tab" });
  if (preload) await send("script.addPreloadScript", { functionDeclaration: `()=>{${preload}}` });

  const run = async (code) => {
    const r = await send("script.evaluate", { expression: `(async()=>{${code}})()`, awaitPromise: true, userActivation: true, target: { context } });
    if (r.type === "exception") throw new Error(r.exceptionDetails.text);
    return r.result.value;
  };
  const q = JSON.stringify;
  return {
    errors, run,
    load: () => send("browsingContext.navigate", { context, url: `http://localhost:${port}/`, wait: "complete" }),
    size: (width, height) => send("browsingContext.setViewport", { context, viewport: { width, height } }),
    /** Texte d'un élément ; vide s'il est absent. */
    text: (selector) => run(`return document.querySelector(${q(selector)})?.innerText ?? ""`),
    until: async (code) => {
      for (let i = 0; i < 60; i++) {
        if (await run(`return !!(${code})`)) return;
        await pause(150);
      }
      throw new Error(`jamais vrai : ${code}`);
    },
    /** Bouton, par son texte ou son nom accessible. */
    click: (label) => run(`const b=[...document.querySelectorAll("button")].find(b=>b.innerText===${q(label)}||b.ariaLabel===${q(label)});if(!b)throw Error("bouton absent : "+${q(label)});b.click()`),
    fill: (selector, value) => run(`const i=document.querySelector(${q(selector)});i.value=${q(value)};i.dispatchEvent(new Event(i.tagName==="SELECT"?"change":"input",{bubbles:true}))`),
    // Avec un sélecteur : cet élément seulement, même s'il dépasse de l'écran.
    shot: async (file, selector) => {
      const box = selector && (await run(`const r=document.querySelector(${q(selector)})?.getBoundingClientRect();if(!r)throw new Error("absent");return JSON.stringify([r.x+scrollX,r.y+scrollY,r.width,r.height])`));
      const [x, y, width, height] = box ? JSON.parse(box) : [];
      const clip = box ? { origin: "document", clip: { type: "box", x, y, width, height } } : {};
      writeFileSync(file, Buffer.from((await send("browsingContext.captureScreenshot", { context, ...clip })).data, "base64"));
    },
    close: async () => {
      await send("browser.close").catch(() => {});
      server.close();
      firefox.kill();
      await pause(500);
      rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 });
    },
  };
}
