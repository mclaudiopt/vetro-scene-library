'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const h = require('./helpers.js');
const lib = h.lib;

const E = ['golo', 'canto-classico'], N = ['noticias', 'faixa-simples'];

test('the real library is valid (entries and repository rules)', () => {
    assert.deepStrictEqual(lib.checkRepo(), []);
    const all = lib.entryDirs();
    assert.ok(all.length >= 4 && all.length <= 6, 'between 4 and 6 examples');
    all.forEach((e) => assert.deepStrictEqual(lib.checkEntry(e), [], e.kind + '/' + e.name));
});

test('the examples cover the kinds asked for', () => {
    const ids = lib.entryDirs().map((e) => e.kind + '/' + e.name);
    ['golo/canto-classico', 'golo/barra-intervalo'].forEach((x) => assert.ok(ids.indexOf(x) >= 0, x));
    assert.ok(ids.some((x) => /^noticias\//.test(x)));
    assert.ok(ids.some((x) => /^(lembrete|tempo)\//.test(x)));
});

// every bad case starts from a good entry and breaks exactly one rule
function bad(title, edits, expect, from) {
    test('refused: ' + title, () => {
        const root = h.tmpRepo(), k = from || E, e = h.entry(root, k[0], k[1]);
        try {
            edits(e, root);
            if (!/thumbnail/.test(title)) { h.rethumb(e); }
            const errors = lib.checkEntry(e);
            assert.ok(errors.length > 0, 'should be refused');
            assert.ok(h.has(errors, expect), 'expected "' + expect + '" in ' + JSON.stringify(errors));
        } finally { h.cleanup(root); }
    });
}

bad('a web address in the scene text', (e) => h.edit(e, 'scene.json', (s) => { s.els[4].v = 'http://x.test/a'; }), 'address');
bad('a local path in the scene text', (e) => h.edit(e, 'scene.json', (s) => { s.els[4].v = 'C:\\logos\\a'; }), 'path');
bad('a file name in the scene text', (e) => h.edit(e, 'scene.json', (s) => { s.els[4].v = 'logo.png'; }), 'file name');
bad('a script key in the scene', (e) => h.edit(e, 'scene.json', (s) => { s.els[0].onload = 'alert(1)'; }), 'unknown key');
bad('an unknown key at the top of the scene', (e) => h.edit(e, 'scene.json', (s) => { s.script = 'x'; }), 'unknown key');
bad('an image given by address in an element', (e) => h.edit(e, 'scene.json', (s) => { const i = s.els.findIndex((x) => x.t === 'img'); s.els[i].src = 'https://x.test/a.png'; }), 'src');
bad('more than 3 images', (e) => h.edit(e, 'scene.json', (s) => { for (let i = 0; i < 2; i += 1) { s.els.push({ t: 'img', x: 0, y: 0, w: 10, h: 10, src: 'image' }); } }), 'more than 3 images');
bad('more than 40 elements', (e) => h.edit(e, 'scene.json', (s) => { while (s.els.length < 41) { s.els.push({ t: 'box', x: 0, y: 0, w: 5, h: 5, c: '000000' }); } }), 'more than 40');
bad('a scene over 4096 bytes', (e) => h.edit(e, 'scene.json', (s) => { while (s.els.length < 40) { s.els.push({ t: 'text', x: 0, y: 0, w: 100, h: 40, c: 'ffffff', s: 20, v: 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa', al: 'l', until: 5, pulse: { c: 'ffffff', p: 2, n: 8 } }); } }), 'bytes', N);
bad('an element outside the area', (e) => h.edit(e, 'scene.json', (s) => { s.els[0].x = 5000; }), 'x');
bad('a missing author', (e) => h.edit(e, 'meta.json', (m) => { delete m.author; }), 'missing author');
bad('an empty author', (e) => h.edit(e, 'meta.json', (m) => { m.author = ' '; }), 'author is required');
bad('a missing license', (e) => h.edit(e, 'meta.json', (m) => { delete m.license; }), 'missing license');
bad('a licence that is not permissive', (e) => h.edit(e, 'meta.json', (m) => { m.license = 'GPL-3.0'; }), 'license must be');
bad('a real club in the sample', (e) => h.edit(e, 'meta.json', (m) => { m.sample.left.short = 'Benfica'; }), 'real club');
bad('a real league in the description', (e) => h.edit(e, 'meta.json', (m) => { m.description = 'Marcador da Premier League'; }), 'real club');
bad('a real channel in a news sample', (e) => h.edit(e, 'meta.json', (m) => { m.sample.title = 'Direto na SIC'; }), 'real club', N);
bad('an email address in the sample', (e) => h.edit(e, 'meta.json', (m) => { m.sample.label = 'ana@example.org'; }), 'email');
bad('a phone number in the sample', (e) => h.edit(e, 'meta.json', (m) => { m.sample.label = '+351 912 345 678'; }), 'phone');
bad('an image key in the sample', (e) => h.edit(e, 'meta.json', (m) => { m.sample.logo = 'x'; }), 'image or address keys');
bad('a sample that says it is real', (e) => h.edit(e, 'meta.json', (m) => { m.sampleFictional = false; }), 'sampleFictional');
bad('a placeholders list that does not match the scene', (e) => h.edit(e, 'meta.json', (m) => { m.placeholders.pop(); }), 'placeholders');
bad('a sample value that nothing uses', (e) => h.edit(e, 'meta.json', (m) => { m.sample.extra = 'x'; }), 'never uses');
bad('a sample missing a value', (e) => h.edit(e, 'meta.json', (m) => { delete m.sample.clock; }), 'clock');
bad('a wrong format version', (e) => h.edit(e, 'meta.json', (m) => { m.formatVersion = 2; }), 'formatVersion');
bad('a scene without the format version', (e) => h.edit(e, 'scene.json', (s) => { delete s.v; }), '"v"');
bad('a name different from the folder', (e) => h.edit(e, 'meta.json', (m) => { m.name = 'other-name'; }), 'folder name');
bad('a kind different from the folder', (e) => h.edit(e, 'meta.json', (m) => { m.kind = 'tempo'; }), 'parent folder');
bad('a version that is not x.y.z', (e) => h.edit(e, 'meta.json', (m) => { m.version = 'one'; }), 'version');
bad('an unknown key in meta', (e) => h.edit(e, 'meta.json', (m) => { m.homepage = 'x'; }), 'unknown key');
bad('a thumbnail that is out of date', (e) => fs.writeFileSync(path.join(e.dir, 'thumbnail.svg'), '<svg xmlns="http://www.w3.org/2000/svg"/>\n'), 'thumbnail');
bad('a picture inside the entry', (e) => fs.writeFileSync(path.join(e.dir, 'logo.png'), Buffer.from([137, 80, 78, 71])), 'not allowed');
bad('a script inside the entry', (e) => fs.writeFileSync(path.join(e.dir, 'run.js'), 'x'), 'not allowed');
bad('a missing thumbnail', (e) => fs.rmSync(path.join(e.dir, 'thumbnail.svg')), 'missing thumbnail.svg');
bad('a BOM at the start of a file', (e) => { const p = path.join(e.dir, 'meta.json'); fs.writeFileSync(p, Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), fs.readFileSync(p)])); }, 'BOM');
bad('a file that is not JSON', (e) => fs.writeFileSync(path.join(e.dir, 'scene.json'), '{ not json'), 'not valid JSON');

test('repository: images, binaries and stray svg files are refused', () => {
    const root = h.tmpRepo();
    try {
        assert.deepStrictEqual(lib.checkRepo(root), []);
        fs.writeFileSync(path.join(root, 'logo.png'), Buffer.from([137, 80, 78, 71]));
        fs.mkdirSync(path.join(root, 'assets'));
        fs.writeFileSync(path.join(root, 'assets', 'crest.svg'), '<svg/>');
        fs.writeFileSync(path.join(root, 'big.json'), 'x'.repeat(70000));
        fs.writeFileSync(path.join(root, 'scenes', 'golo', 'extra.json'), '{}');
        const errors = lib.checkRepo(root);
        assert.ok(h.has(errors, 'logo.png: images and binaries'));
        assert.ok(h.has(errors, 'assets/crest.svg: svg only'));
        assert.ok(h.has(errors, 'big.json: over'));
        assert.ok(h.has(errors, 'scenes/golo/extra.json: not allowed'));
    } finally { h.cleanup(root); }
});

test('the scene checker is the hub one: a scene outside its limits is refused, nothing is clamped', () => {
    const scene = require('../schema/scene.js');
    assert.strictEqual(scene.LIMITS.elements, 40);
    assert.strictEqual(scene.LIMITS.images, 3);
    assert.strictEqual(scene.LIMITS.bytes, 4096);
    assert.strictEqual(scene.validate({ area: { w: 10, h: 10 }, els: [{ t: 'box', x: 0, y: 0, w: 11, h: 5, c: '000000' }] }).ok, false);
});
