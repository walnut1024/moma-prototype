#!/usr/bin/env node
import { copyFileSync, cpSync, mkdirSync, readdirSync, readFileSync, realpathSync, rmSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { build } from "esbuild";
import {modelWorkerDataPlugin} from "./model-worker-build.mjs";

import { API_PREFIX } from "../versions/moma_5.12.0_estack/api-path.js";
import { DEMO_BASE, PLANNING_BASE } from "../versions/moma_5.12.0_estack/src/prototype-ui.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dist = path.join(root, "dist");
const client = path.join(dist, "client");
const index = path.join(root, "index.html");
const { values: { 'demo-dir': demoDirectory } } = parseArgs({
  options: { 'demo-dir': { type: 'string' } },
});
const variants = [DEMO_BASE, PLANNING_BASE].map(base => {
  const id = base.slice(1, -1);
  const directory = base === DEMO_BASE ? demoDirectory ?? path.join(dist, id) : path.join(dist, id);
  return { base, id, directory };
});
const worker = path.join(root, "worker", "index.js");
const hosting = path.join(root, ".openai", "hosting.json");

if (demoDirectory === '') throw new Error("--demo-dir requires a directory");
for (const file of [index, worker, hosting]) {
  if (!statSync(file, { throwIfNoEntry: false })?.isFile()) throw new Error("Missing Sites build input: " + file);
}
for (const { base, directory } of variants) {
  const source = realpathSync(directory);
  if (source === client || source.startsWith(client + path.sep)) throw new Error("Sites build input must be outside dist/client: " + source);
  if (readdirSync(source, { recursive: true, withFileTypes: true }).some(entry => entry.isSymbolicLink())) {
    throw new Error("Sites build input contains a symbolic link: " + source);
  }
  const html = readFileSync(path.join(source, "index.html"), "utf8");
  if (html !== readFileSync(path.join(source, "order/serviceOrder/index.html"), "utf8")) {
    throw new Error("Standalone order HTML does not match its version entry: " + source);
  }
  checkEntryAssets(source, base, html);
  const tenant = path.join(source, "tenant");
  checkEntryAssets(tenant, base + "tenant/", readFileSync(path.join(tenant, "index.html"), "utf8"));
  JSON.parse(readFileSync(path.join(tenant, "config.json"), "utf8"));
}

function checkEntryAssets(source, base, html) {
  const assets = Array.from(html.matchAll(/(?:src|href)="([^"]+\.(?:js|css))"/g), ([, asset]) => asset);
  if (!assets.some(asset => asset.endsWith('.js')) || !assets.some(asset => asset.endsWith('.css'))) {
    throw new Error("Missing JS or CSS in version entry: " + source);
  }
  for (const asset of assets) {
    if (!asset.startsWith(base + "assets/compiled/") || path.posix.normalize(asset) !== asset
      || !statSync(path.join(source, asset.slice(base.length)), { throwIfNoEntry: false })?.isFile()) {
      throw new Error("Invalid version entry asset " + asset + " in " + source);
    }
  }
}

// Rebuild dist/client from scratch so retired versions cannot linger from earlier builds.
rmSync(client, { recursive: true, force: true });
mkdirSync(client, { recursive: true });
mkdirSync(path.join(dist, "server"), { recursive: true });
mkdirSync(path.join(dist, ".openai"), { recursive: true });
copyFileSync(index, path.join(client, "index.html"));
cpSync(path.join(root, "portal"), path.join(client, "portal"), { recursive: true });
for (const { id, directory } of variants) cpSync(realpathSync(directory), path.join(client, id), { recursive: true });
for (const config of ["_redirects", "_headers"]) copyFileSync(path.join(root, config), path.join(client, config));
await build({ entryPoints: [worker], outfile: path.join(dist, 'server', 'index.js'), plugins:[modelWorkerDataPlugin],
  define: { 'import.meta.env': JSON.stringify({ VITE_MOMA_PRIVATE_SITE: process.env.VITE_MOMA_PRIVATE_SITE }) },
  bundle: true, minify: true, format: 'esm', platform: 'browser', target: 'es2022' });
copyFileSync(path.join(dist, 'server', 'index.js'), path.join(client, '_worker.js'));
writeFileSync(path.join(client, '_routes.json'), JSON.stringify({
  version: 1,
  include: [API_PREFIX, API_PREFIX + '/*', ...[DEMO_BASE, PLANNING_BASE, '/moma_5.12.0_estack/']
    .map(base => base + 'templates/supplier-offers.xlsx')],
  exclude: [],
}));
copyFileSync(hosting, path.join(dist, ".openai", "hosting.json"));

console.log("Prepared Sites build: dist/client, dist/server/index.js and dist/.openai/hosting.json");
