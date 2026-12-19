// node build.mjs  ->  LastFlight.html (one self-contained file: Three.js + the game, no outside downloads)
import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import { fileURLToPath } from 'url';

const here = path.dirname(fileURLToPath(import.meta.url));
const src = path.join(here, 'src');
const three = fs.readFileSync(path.join(here, 'vendor', 'three.cjs'), 'utf8');
const files = fs.readdirSync(src).filter(f => /^\d.*\.js$/.test(f)).sort();
const game = files.map(f => `// ---- ${f}\n` + fs.readFileSync(path.join(src, f), 'utf8')).join('\n');
// every build gets its own id; the live game compares it with version.txt and jumps to a newer build
const BUILD_ID = new Date().toISOString().replace(/\D/g, '').slice(0, 14);
let js = `const BUILD_ID = '${BUILD_ID}';\nconst THREE = (function () { const exports = {}; const module = { exports };\n${three}\nreturn exports; })();\n(() => {\n'use strict';\n${game}\n})();\n`;
js = js.replace(/<\/script/gi, '<\\/script');

// syntax check before writing anything: a syntax error would ship a black screen
const tmp = path.join(here, '_check.js');
fs.writeFileSync(tmp, js);
try { execFileSync(process.execPath, ['--check', tmp], { stdio: 'inherit' }); }
catch (e) { console.error('BUILD FAILED: syntax error above'); process.exit(1); }
finally { fs.unlinkSync(tmp); }

const css = fs.readFileSync(path.join(src, 'style.css'), 'utf8');
const head = fs.readFileSync(path.join(src, '00_head.html'), 'utf8').replace('/*__STYLE__*/', () => css);
const out = head + '<script>\n' + js + '</script>\n</body>\n</html>\n';
fs.writeFileSync(path.join(here, 'LastFlight.html'), out);
fs.writeFileSync(path.join(here, 'version.txt'), BUILD_ID + '\n');
console.log(`Built LastFlight.html (build ${BUILD_ID})  ${(out.length / 1024).toFixed(0)} KB  (${files.length} modules)`);
