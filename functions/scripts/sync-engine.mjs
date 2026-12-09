// Cloud Functions deploys only the functions/ folder, so copy the built engine into vendor/.
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const functionsDir = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const engineDir = resolve(functionsDir, '..', 'packages', 'engine');
const vendor = resolve(functionsDir, 'vendor', 'engine');
const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
execFileSync(npm, ['run', 'build'], { cwd: engineDir, stdio: 'inherit', shell: process.platform === 'win32' });
if (existsSync(vendor)) rmSync(vendor, { recursive: true, force: true });
mkdirSync(vendor, { recursive: true });
cpSync(resolve(engineDir, 'package.json'), resolve(vendor, 'package.json'));
cpSync(resolve(engineDir, 'dist'), resolve(vendor, 'dist'), { recursive: true });
console.log('Engine synced into functions/vendor/engine');
