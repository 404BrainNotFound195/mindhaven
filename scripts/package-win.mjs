/**
 * Windows packaging that works on Linux without Wine:
 *   1. electron-builder --dir  → dist/win-unpacked (app.asar + Electron runtime)
 *   2. resedit (pure JS)       → embed the MindHaven icon + version info in MindHaven.exe
 *   3. makensis (native)       → dist/MindHaven-Setup-<version>.exe (installer with uninstaller)
 *   4. electron-builder portable --prepackaged → dist/MindHaven-Portable-<version>.exe
 * On Windows you can simply run `npm run dist` instead.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import * as ResEdit from 'resedit';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const version = pkg.version;
const dist = path.join(root, 'dist'), unpacked = path.join(dist, 'win-unpacked');
const run = (cmd, args, opts = {}) => execFileSync(cmd, args, { stdio: 'inherit', cwd: root, ...opts });
const skip = new Set(process.argv.slice(2).filter((a) => a.startsWith('--skip-')).map((a) => a.slice(7)));

if (!skip.has('build')) {
  run('node', ['scripts/build.mjs']);
  run('npx', ['electron-builder', '--win', '--x64', '--dir']);
}

// ---- 2. icon + version resources
const exePath = path.join(unpacked, `${pkg.build.productName}.exe`);
const exe = ResEdit.NtExecutable.from(fs.readFileSync(exePath), { ignoreCert: true });
const res = ResEdit.NtExecutableResource.from(exe);
const ico = ResEdit.Data.IconFile.from(fs.readFileSync(path.join(root, 'assets', 'icon.ico')));
const groups = ResEdit.Resource.IconGroupEntry.fromEntries(res.entries);
const gid = groups[0]?.id ?? 1, glang = groups[0]?.lang ?? 1033;
ResEdit.Resource.IconGroupEntry.replaceIconsForResource(res.entries, gid, glang, ico.icons.map((i) => i.data));
const [major, minor, patch] = version.split('.').map(Number);
const vi = ResEdit.Resource.VersionInfo.fromEntries(res.entries)[0] || ResEdit.Resource.VersionInfo.createEmpty();
const lang = vi.getAllLanguagesForStringValues()[0] || { lang: 1033, codepage: 1200 };
vi.setStringValues(lang, { ProductName: 'MindHaven', FileDescription: 'MindHaven', CompanyName: 'MindHaven', InternalName: 'MindHaven', OriginalFilename: 'MindHaven.exe', LegalCopyright: 'MindHaven', FileVersion: version, ProductVersion: version });
vi.setFileVersion(major, minor, patch, 0, lang.lang);
vi.setProductVersion(major, minor, patch, 0, lang.lang);
vi.outputToResourceEntries(res.entries);
res.outputResource(exe);
fs.writeFileSync(exePath, Buffer.from(exe.generate()));
console.log(`✔ Embedded icon and version ${version} into ${path.relative(root, exePath)}`);

// ---- 3. installer
const cache = path.join(os.homedir(), '.cache', 'electron-builder');
const nsisDir = fs.readdirSync(cache).filter((d) => d.startsWith('nsis-3')).map((d) => path.join(cache, d))
  .flatMap((d) => fs.readdirSync(d).map((s) => path.join(d, s))).find((d) => fs.existsSync(path.join(d, 'Include', 'MUI2.nsh')));
if (!nsisDir) throw new Error('NSIS not found in the electron-builder cache — run `npx electron-builder --win --dir` once first.');
const makensis = process.platform === 'win32' ? path.join(nsisDir, 'makensis.exe') : path.join(nsisDir, process.platform === 'darwin' ? 'mac' : 'linux', 'makensis');
const setup = path.join(dist, `MindHaven-Setup-${version}.exe`);
run(makensis, ['-V2', `-DVERSION=${version}`, `-DSRCDIR=${unpacked}`, `-DOUTFILE=${setup}`, `-DICON=${path.join(root, 'assets', 'icon.ico')}`, path.join(root, 'scripts', 'installer', 'mindhaven.nsi')], { env: { ...process.env, NSISDIR: nsisDir } });
console.log(`✔ Installer: ${path.relative(root, setup)}`);

// ---- 4. portable single-file exe
if (!skip.has('portable')) {
  run('npx', ['electron-builder', '--win', 'portable', '--x64', '--prepackaged', unpacked]);
  console.log('✔ Portable build done');
}
