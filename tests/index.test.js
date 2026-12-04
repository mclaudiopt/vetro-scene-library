'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const h = require('./helpers.js');
const lib = h.lib;

test('index.json on disk matches the files and the sums', () => {
    const idx = JSON.parse(fs.readFileSync(path.join(lib.ROOT, 'index.json'), 'utf8'));
    assert.deepStrictEqual(lib.verifyIndex(idx), []);
    assert.strictEqual(idx.count, idx.entries.length);
    assert.strictEqual(idx.sceneFormat, lib.FORMAT.version);
});

test('every entry has a sha256 per file and for the entry', () => {
    lib.buildIndex().entries.forEach((x) => {
        assert.match(x.sha256, /^[0-9a-f]{64}$/);
        lib.ENTRY_FILES.forEach((f) => assert.match(x.files[f], /^[0-9a-f]{64}$/, x.id + '/' + f));
    });
});

test('the index is deterministic (same files, same bytes, no dates)', () => {
    assert.strictEqual(lib.indexText(lib.buildIndex()), lib.indexText(lib.buildIndex()));
    assert.ok(!/20\d\d-\d\d-\d\d/.test(lib.indexText(lib.buildIndex())));
});

test('the sums do not depend on the line ends', () => {
    const root = h.tmpRepo(), scenes = path.join(root, 'scenes');
    try {
        const before = lib.buildIndex(scenes), p = path.join(scenes, 'golo', 'canto-classico', 'scene.json');
        fs.writeFileSync(p, fs.readFileSync(p, 'utf8').replace(/\n/g, '\r\n'));
        assert.deepStrictEqual(lib.buildIndex(scenes), before);
    } finally { h.cleanup(root); }
});

test('a changed file is caught by the sums', () => {
    const root = h.tmpRepo(), scenes = path.join(root, 'scenes');
    try {
        const idx = lib.buildIndex(scenes);
        assert.deepStrictEqual(lib.verifyIndex(idx, scenes), []);
        const e = h.entry(root, 'golo', 'canto-classico');
        h.edit(e, 'meta.json', (m) => { m.version = '9.9.9'; });
        const errors = lib.verifyIndex(idx, scenes);
        assert.ok(h.has(errors, 'golo/canto-classico/meta.json sum does not match'), JSON.stringify(errors));
        assert.ok(h.has(errors, 'entry sum does not match'));
    } finally { h.cleanup(root); }
});

test('a tampered sum in the index is caught', () => {
    const idx = lib.buildIndex();
    idx.entries[0].files['scene.json'] = '0'.repeat(64);
    assert.ok(h.has(lib.verifyIndex(idx), 'scene.json sum does not match'));
    const idx2 = lib.buildIndex();
    idx2.entries[0].sha256 = 'f'.repeat(64);
    assert.ok(h.has(lib.verifyIndex(idx2), 'entry sum does not match'));
});

test('an entry missing from the index, or an index entry with no folder, is caught', () => {
    const idx = lib.buildIndex();
    const dropped = idx.entries.shift();
    assert.ok(h.has(lib.verifyIndex(idx), 'missing entry ' + dropped.id));
    const idx2 = lib.buildIndex();
    idx2.entries.push(Object.assign({}, idx2.entries[0], { id: 'golo/does-not-exist' }));
    assert.ok(h.has(lib.verifyIndex(idx2), 'has no folder'));
});

test('a new entry makes an old index stale; rebuilding fixes it', () => {
    const root = h.tmpRepo(), scenes = path.join(root, 'scenes');
    try {
        const old = lib.buildIndex(scenes);
        fs.cpSync(path.join(scenes, 'noticias', 'faixa-simples'), path.join(scenes, 'noticias', 'faixa-copia'), { recursive: true });
        h.edit(h.entry(root, 'noticias', 'faixa-copia'), 'meta.json', (m) => { m.name = 'faixa-copia'; });
        assert.ok(h.has(lib.verifyIndex(old, scenes), 'missing entry noticias/faixa-copia'));
        assert.deepStrictEqual(lib.verifyIndex(lib.buildIndex(scenes), scenes), []);
    } finally { h.cleanup(root); }
});

test('the generator: build-index --check passes on the real library', () => {
    const cp = require('child_process'), script = path.join(lib.ROOT, 'tools', 'build-index.js');
    assert.strictEqual(cp.spawnSync(process.execPath, [script, '--check'], { cwd: lib.ROOT }).status, 0);
});

test('the thumbnails are text (svg) with no external pictures or scripts', () => {
    lib.entryDirs().forEach((e) => {
        const svg = fs.readFileSync(path.join(e.dir, 'thumbnail.svg'), 'utf8');
        assert.ok(svg.startsWith('<svg '));
        assert.ok(!/<image|<script|href=|xlink|https:/i.test(svg), e.kind + '/' + e.name);
    });
});
