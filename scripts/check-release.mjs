// Comprueba que apm.yml es coherente con CHANGELOG.md antes de publicar una versión.
import { readFileSync } from 'node:fs';

const manifest = readFileSync(new URL('../apm.yml', import.meta.url), 'utf8');
const changelog = readFileSync(new URL('../CHANGELOG.md', import.meta.url), 'utf8');
const field = (name) => manifest.match(new RegExp(`^${name}:[ \\t]*["']?([^"'#\\r\\n]+?)["']?[ \\t]*(?:#.*)?$`, 'm'))?.[1];

const errors = [];
for (const name of ['name', 'version', 'description']) {
  if (!field(name)) errors.push(`apm.yml: falta "${name}"`);
}
const version = field('version');
if (version && !/^\d+\.\d+\.\d+$/.test(version)) errors.push(`apm.yml: "${version}" no es SemVer (X.Y.Z)`);
const latest = changelog.match(/^## (\S+)/m)?.[1];
if (version && latest !== version) {
  errors.push(`CHANGELOG.md: la entrada más reciente es "${latest}", pero apm.yml declara "${version}"`);
}

if (errors.length) {
  for (const e of errors) console.error(`Error: ${e}`);
  process.exit(1);
}
console.log(`apm.yml y CHANGELOG.md coinciden en ${version}.`);
