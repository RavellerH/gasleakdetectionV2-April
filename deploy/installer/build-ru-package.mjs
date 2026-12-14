#!/usr/bin/env node
// Builds the offline Windows installer for an RU site PC:
//   release/GasGuard-GLD-RU-Site-<version>-win-x64.zip
// Run on a Windows build machine with internet, from the repo root:
//   node deploy/installer/build-ru-package.mjs
// Stop any running backend first (Prisma locks its engine DLL on Windows).
import { execSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..');
const HERE = join(ROOT, 'deploy/installer');
const VERSION = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')).version;
const NODE_VERSION = process.version;
const NAME = `GasGuard-GLD-RU-Site-${VERSION}-win-x64`;
const OUT = join(ROOT, 'release');
const PKG = join(OUT, NAME);
const APP = join(PKG, 'app');
const CACHE = join(OUT, 'cache');
const TAR = join(process.env.SystemRoot || 'C:/Windows', 'System32/tar.exe');

const run = (cmd, cwd = ROOT, env = {}) => {
  console.log(`> ${cmd}`);
  execSync(cmd, { cwd, stdio: 'inherit', env: { ...process.env, ...env } });
};
const version = dep => JSON.parse(readFileSync(join(ROOT, 'node_modules', dep, 'package.json'), 'utf8')).version;

rmSync(PKG, { recursive: true, force: true });
rmSync(`${PKG}.zip`, { force: true });
mkdirSync(APP, { recursive: true });
mkdirSync(CACHE, { recursive: true });

// 1. Portable Node.js (same version as the build machine, so native modules match)
const nodeZip = join(CACHE, `node-${NODE_VERSION}-win-x64.zip`);
if (!existsSync(nodeZip)) run(`curl -fL -o "${nodeZip}" https://nodejs.org/dist/${NODE_VERSION}/node-${NODE_VERSION}-win-x64.zip`);
run(`"${TAR}" -xf "${nodeZip}" -C "${CACHE}" node-${NODE_VERSION}-win-x64/node.exe node-${NODE_VERSION}-win-x64/LICENSE`);
mkdirSync(join(APP, 'node'));
cpSync(join(CACHE, `node-${NODE_VERSION}-win-x64`), join(APP, 'node'), { recursive: true });

// 2. Backend: build, then a production-only node_modules next to it
run('npm run build --workspace @gas-leak/backend');
const BE = join(APP, 'backend');
mkdirSync(join(BE, 'prisma'), { recursive: true });
cpSync(join(ROOT, 'apps/backend/dist'), join(BE, 'dist'), { recursive: true });
rmSync(join(BE, 'dist/schema.gql'), { force: true });
cpSync(join(ROOT, 'apps/backend/generated'), join(BE, 'generated'), { recursive: true });
cpSync(join(ROOT, 'apps/backend/prisma/schema.prisma'), join(BE, 'prisma/schema.prisma'));
cpSync(join(ROOT, 'apps/backend/prisma/migrations'), join(BE, 'prisma/migrations'), { recursive: true });
cpSync(join(ROOT, 'apps/backend/prisma/seed-ru4-cilacap.js'), join(BE, 'prisma/import-register.js'));
const bePkg = JSON.parse(readFileSync(join(ROOT, 'apps/backend/package.json'), 'utf8'));
const deps = Object.fromEntries(Object.keys(bePkg.dependencies).filter(d => !d.startsWith('@types/')).map(d => [d, version(d)]));
deps.prisma = version('prisma');
writeFileSync(join(BE, 'package.json'), JSON.stringify({ name: 'gasguard-backend', version: VERSION, private: true, main: 'dist/main.js', dependencies: deps }, null, 2));
run('npm install --omit=dev --no-audit --no-fund --no-package-lock', BE);

// 3. RU dashboard: Next.js standalone server. The API address is worked out in the browser, so nothing site-specific is baked in.
run('npm run build --workspace @gas-leak/ru-frontend', ROOT, { NEXT_PUBLIC_GRAPHQL_URL: '', NEXT_PUBLIC_MAPBOX_TOKEN: '', NEXT_PUBLIC_RU_ID: '' });
const FE = join(APP, 'dashboard');
cpSync(join(ROOT, 'apps/ru-frontend/.next/standalone'), FE, { recursive: true });
cpSync(join(ROOT, 'apps/ru-frontend/.next/static'), join(FE, 'apps/ru-frontend/.next/static'), { recursive: true });
cpSync(join(ROOT, 'apps/ru-frontend/public'), join(FE, 'apps/ru-frontend/public'), { recursive: true });

// 4. Installer scripts, device register templates, user guide
for (const f of ['Install.cmd', 'install.ps1', 'Uninstall.cmd', 'uninstall.ps1', 'README.txt', 'Change-Settings.cmd', 'Restart-GasGuard.cmd', 'Check-Connections.cmd']) cpSync(join(HERE, f), join(PKG, f));
for (const f of ['run-backend.cmd', 'run-dashboard.cmd', 'create-admin.js', 'Import-Devices.cmd', 'Set-GasGuardConfig.ps1']) cpSync(join(HERE, f), join(APP, f));
mkdirSync(join(PKG, 'device-registers'));
for (const ru of ['ru2', 'ru3', 'ru4', 'ru5', 'ru6', 'ru7']) cpSync(join(ROOT, `deploy/${ru}/devices.${ru}.example.json`), join(PKG, 'device-registers', `devices.${ru}.example.json`));
cpSync(join(ROOT, 'docs/user-guide/GasGuard-GLD-User-Guide.pdf'), join(PKG, 'GasGuard-GLD-User-Guide.pdf'));
writeFileSync(join(APP, 'VERSION'), `${VERSION}\n`);

// 5. Nothing private may ship: no env files, no databases
const walk = d => readdirSync(d).flatMap(n => { const p = join(d, n); return statSync(p).isDirectory() ? walk(p) : [p]; });
const bad = walk(PKG).filter(p => /(^|[\\/])\.env(\.|$)|\.db(-journal)?$/i.test(p));
if (bad.length) throw new Error(`private files in package:\n${bad.join('\n')}`);

run(`"${TAR}" -a -c -f "${NAME}.zip" "${NAME}"`, OUT);
const sha = createHash('sha256').update(readFileSync(`${PKG}.zip`)).digest('hex');
writeFileSync(`${PKG}.zip.sha256`, `${sha}  ${NAME}.zip\n`);
console.log(`\nBuilt ${join(OUT, NAME)}.zip\nSHA-256 ${sha}`);
