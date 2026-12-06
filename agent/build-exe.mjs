/**
 * Builds a standalone Windows PrintFlow-Agent.exe using Node.js Single Executable Applications (SEA).
 * Usage: npm run agent:build-exe
 */
import fs from "fs";
import os from "os";
import path from "path";
import { execSync } from "child_process";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const srcPath = path.join(__dirname, "printflow-agent.mjs");
const outExePath = path.join(__dirname, "PrintFlow-Agent.exe");
const buildDir = fs.mkdtempSync(path.join(os.tmpdir(), "printflow-sea-"));

try {
  let code = fs.readFileSync(srcPath, "utf8");

  // Transform pure-builtin ESM imports into CJS requires for Node SEA compatibility
  code = code
    .replace(/^import\s+(\w+)\s+from\s+["']([^"']+)["'];/gm, 'const $1 = require("$2");')
    .replace(/^import\s+\{([^}]+)\}\s+from\s+["']([^"']+)["'];/gm, 'const {$1} = require("$2");')
    .replace(/const __filename = fileURLToPath\(import\.meta\.url\);\r?\nconst __dirnameResolved = path\.dirname\(__filename\);/, "const __dirnameResolved = typeof __dirname !== 'undefined' ? __dirname : process.cwd();");

  const cjsEntry = path.join(buildDir, "printflow-agent.cjs");
  const seaConfig = path.join(buildDir, "sea-config.json");
  const seaBlob = path.join(buildDir, "sea-prep.blob");

  fs.writeFileSync(cjsEntry, code, "utf8");
  fs.writeFileSync(
    seaConfig,
    JSON.stringify({
      main: cjsEntry,
      output: seaBlob,
      disableExperimentalSEAWarning: true,
    }),
    "utf8"
  );

  console.log("1. Generating SEA blob...");
  execSync(`node --experimental-sea-config "${seaConfig}"`, { stdio: "inherit" });

  console.log("2. Copying Node runtime binary to PrintFlow-Agent.exe...");
  fs.copyFileSync(process.execPath, outExePath);

  console.log("3. Injecting SEA blob with postject...");
  execSync(
    `npx --yes postject "${outExePath}" NODE_SEA_BLOB "${seaBlob}" --sentinel-fuse NODE_SEA_FUSE_fce680ab2cc467b6e072b8b5df1996b2`,
    { stdio: "inherit" }
  );

  console.log(`Built standalone Windows agent: ${outExePath}`);
} finally {
  fs.rmSync(buildDir, { recursive: true, force: true });
}
