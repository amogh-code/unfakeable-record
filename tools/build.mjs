// node tools/build.mjs: makes unfakeable.js from src/.
import fs from 'node:fs';
import { gzipSync } from 'node:zlib';
import { build } from 'esbuild';
const root = new URL('..', import.meta.url).pathname, version = JSON.parse(fs.readFileSync(root + 'package.json')).version;
const js = (await build({ entryPoints: [root + 'src/unfakeable.js'], bundle: true, write: false, minify: true, target: 'es2021', legalComments: 'none', charset: 'utf8', format: 'iife', globalName: 'made', define: { __VERSION__: JSON.stringify(version) } })).outputFiles[0].text;
fs.writeFileSync(root + 'unfakeable.js', `/*! Unfakeable Record ${version}. A record where any edit to history shows.
 *  https://amogh-code.github.io/unfakeable-record/
 *  MIT. Inside: @noble/curves 2.5.2 and @noble/hashes 2.5.1 by Paul Miller (MIT), which do the Ed25519
 *  signatures and SHA-256. This file as a whole has not been audited. Read what it can't do first:
 *  https://amogh-code.github.io/unfakeable-record/use.html#limits
 */
(function(root){"use strict";
${js}
var Unfakeable=made.default;
if(typeof module==="object"&&module.exports)module.exports=Unfakeable;else root.Unfakeable=Unfakeable;
})(typeof globalThis!=="undefined"?globalThis:this);
`);
const f = fs.readFileSync(root + 'unfakeable.js'); console.log('unfakeable.js', (f.length / 1024).toFixed(0), 'KB,', (gzipSync(f).length / 1024).toFixed(0), 'KB sent');
