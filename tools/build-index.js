'use strict';
// node tools/build-index.js          writes index.json (sha256 per entry)
// node tools/build-index.js --check  verifies index.json against the files (CI); exit 1 on a difference
const fs = require('fs');
const path = require('path');
const lib = require('./lib.js');
const file = path.join(lib.ROOT, 'index.json');

if (process.argv.indexOf('--check') >= 0) {
    let idx;
    try { idx = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { console.error('ERROR index.json missing or not JSON'); process.exit(1); }
    const errors = lib.verifyIndex(idx);
    errors.forEach((e) => console.error('ERROR ' + e));
    console.log(errors.length ? errors.length + ' error(s)' : 'OK: index.json matches ' + idx.entries.length + ' entries');
    process.exit(errors.length ? 1 : 0);
}
const idx = lib.buildIndex();
fs.writeFileSync(file, lib.indexText(idx));
console.log('written index.json (' + idx.count + ' entries)');
