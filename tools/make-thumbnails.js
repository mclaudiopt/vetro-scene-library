'use strict';
// node tools/make-thumbnails.js          writes scenes/<kind>/<name>/thumbnail.svg from the fictitious sample
// node tools/make-thumbnails.js --check  fails if a thumbnail is missing or out of date
// A rough picture (boxes, text, grey squares where pictures go); the TV is the only real test.
const fs = require('fs');
const path = require('path');
const lib = require('./lib.js');
const tpl = require('../schema/template.js');
const check = process.argv.indexOf('--check') >= 0;
let bad = 0;

lib.entryDirs().forEach((e) => {
    const meta = JSON.parse(fs.readFileSync(path.join(e.dir, 'meta.json'), 'utf8')), scene = JSON.parse(fs.readFileSync(path.join(e.dir, 'scene.json'), 'utf8'));
    const r = tpl.fill(lib.assemble(meta, scene), meta.sample);
    if (!r.ok) { console.error('ERROR ' + e.kind + '/' + e.name + ': ' + r.error); bad += 1; return; }
    const text = lib.thumbnail(r.scene), file = path.join(e.dir, 'thumbnail.svg');
    if (check) {
        if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n') !== text) { console.error('ERROR ' + e.kind + '/' + e.name + ': thumbnail out of date'); bad += 1; }
    } else { fs.writeFileSync(file, text); console.log('written ' + e.kind + '/' + e.name + '/thumbnail.svg'); }
});
if (check) { console.log(bad ? bad + ' error(s)' : 'OK: thumbnails up to date'); }
process.exit(bad ? 1 : 0);
