import { build } from "esbuild";
import { readFileSync } from "node:fs";
const { version } = JSON.parse(readFileSync("package.json"));
await build({ entryPoints: ["src/card.js"], outfile: "dist/ha-simple-status.js", bundle: true, minify: true, format: "esm", target: "es2022", legalComments: "none", define: { __VERSION__: JSON.stringify(version) }, banner: { js: `/*! Simple Status ${version} | MIT License */` } });
await build({ entryPoints: ["app/main.js"], outfile: "simple_status/status.mjs", bundle: true, minify: false, platform: "node", format: "esm", target: "node22", legalComments: "none", define: { __VERSION__: JSON.stringify(version) }, banner: { js: `// Simple Status ${version} | MIT License | built from app/ and src/: do not edit` } });
