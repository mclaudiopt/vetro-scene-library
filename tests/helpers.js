'use strict';
// Test helpers: a temporary copy of the repository's scenes that a test may damage.
const fs = require('fs');
const os = require('os');
const path = require('path');
const lib = require('../tools/lib.js');

function tmpRepo() {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'scene-lib-'));
    fs.cpSync(lib.SCENES, path.join(root, 'scenes'), { recursive: true });
    return root;
}
function entry(root, kind, name) { return { kind: kind, name: name, dir: path.join(root, 'scenes', kind, name) }; }
function edit(e, file, fn) {
    const p = path.join(e.dir, file), data = JSON.parse(fs.readFileSync(p, 'utf8'));
    const out = fn(data) || data;
    fs.writeFileSync(p, JSON.stringify(out, null, 1) + '\n');
}
// regenerates the thumbnail so that a test of another rule is not hidden by "thumbnail out of date"
function rethumb(e) {
  try {
    const tpl = require('../schema/template.js');
    const meta = JSON.parse(fs.readFileSync(path.join(e.dir, 'meta.json'), 'utf8')), scene = JSON.parse(fs.readFileSync(path.join(e.dir, 'scene.json'), 'utf8'));
    const r = tpl.fill(lib.assemble(meta, scene), meta.sample);
    if (r.ok) { fs.writeFileSync(path.join(e.dir, "thumbnail.svg"), lib.thumbnail(r.scene)); }
  } catch (err) { /* the test broke the files on purpose */ }
}
function cleanup(root) { fs.rmSync(root, { recursive: true, force: true }); }
function has(errors, text) { return errors.some((e) => e.indexOf(text) >= 0); }

module.exports = { tmpRepo, entry, edit, rethumb, cleanup, has, lib };
