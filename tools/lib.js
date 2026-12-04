'use strict';
// Shared code of the library tools: reading entries, the contribution rules, thumbnails and the index.
// Data only: nothing here runs code that comes from an entry.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const tpl = require('../schema/template.js');

const ROOT = path.join(__dirname, '..');
const SCENES = path.join(ROOT, 'scenes');
const FORMAT = JSON.parse(fs.readFileSync(path.join(ROOT, 'schema', 'FORMAT.json'), 'utf8'));
const DENY = JSON.parse(fs.readFileSync(path.join(__dirname, 'denylist.json'), 'utf8')).words;

const KINDS = ['golo', 'noticias', 'tempo', 'portao', 'lembrete', 'geral'];
const LICENSES = ['CC0-1.0', 'MIT'];
const ENTRY_FILES = ['meta.json', 'scene.json', 'thumbnail.svg'];
const META_KEYS = ['name', 'kind', 'author', 'version', 'license', 'description', 'formatVersion', 'placeholders', 'sampleFictional', 'sample'];
const MAX_FILE = 16384;       // bytes, any file in an entry
const MAX_REPO_FILE = 65536;  // bytes, any file in the repository

function lf(buf) { return Buffer.from(buf.toString('utf8').replace(/\r\n/g, '\n'), 'utf8'); }
function sha(buf) { return crypto.createHash('sha256').update(lf(buf)).digest('hex'); }
function read(file) { return fs.readFileSync(file); }

// ---- listing ----
function entryDirs(root) {
    const out = [], base = root || SCENES;
    if (!fs.existsSync(base)) { return out; }
    for (const kind of fs.readdirSync(base).sort()) {
        const kd = path.join(base, kind);
        if (!fs.statSync(kd).isDirectory()) { continue; }
        for (const name of fs.readdirSync(kd).sort()) {
            if (fs.statSync(path.join(kd, name)).isDirectory()) { out.push({ kind, name, dir: path.join(kd, name) }); }
        }
    }
    return out;
}

// ---- helpers for the rules ----
function strings(node, out, keyPath) {
    out = out || []; keyPath = keyPath || '';
    if (typeof node === 'string') { out.push({ at: keyPath, v: node }); }
    else if (Array.isArray(node)) { node.forEach((n, i) => strings(n, out, keyPath + '[' + i + ']')); }
    else if (node && typeof node === 'object') { for (const k of Object.keys(node)) { strings(node[k], out, keyPath ? keyPath + '.' + k : k); } }
    return out;
}
function keysOf(node, out) {
    out = out || [];
    if (Array.isArray(node)) { node.forEach((n) => keysOf(n, out)); }
    else if (node && typeof node === 'object') { for (const k of Object.keys(node)) { out.push(k); keysOf(node[k], out); } }
    return out;
}
function fold(s) { return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(); }

const BAD_STRING = [
    [/[a-z][a-z0-9+.-]*:\/\//i, 'an address (URL)'], [/(^|[^:])\/\//, 'an address (//)'], [/\\/, 'a backslash (a local path?)'],
    [/\b[a-z]:[\\/]/i, 'a drive path'], [/^\s*(file|data|javascript|vbscript):/i, 'file:, data: or javascript:'], [/<\s*\/?\s*(script|iframe|object|embed|img|svg)/i, 'markup'],
    [/\.(png|jpe?g|gif|svg|webp|bmp|ico|js|cjs|mjs|sh|bat|ps1|exe|dll)\b/i, 'a file name'], [/base64/i, 'base64 data'], [/(^|\/)\.\.(\/|$)/, 'a parent path']
];
const PERSONAL = [
    [/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i, 'an email address'], [/(\+|00)\d[\d ]{7,}/, 'a phone number'], [/\b\d{9,}\b/, 'a long number (phone, tax or card number?)'],
    [/\b\d{1,3}(\.\d{1,3}){3}\b/, 'an IP address'], [/\b(?:\d[ -]?){13,19}\b/, 'a card-like number']
];

function checkStrings(list, label, errors) {
    for (const s of list) {
        for (const [re, what] of BAD_STRING) { if (re.test(s.v)) { errors.push(label + ' ' + s.at + ': contains ' + what); } }
        for (const [re, what] of PERSONAL) { if (re.test(s.v)) { errors.push(label + ' ' + s.at + ': looks like ' + what + ' (no personal data)'); } }
        const f = ' ' + fold(s.v).replace(/[^a-z0-9]+/g, ' ') + ' ';
        for (const w of DENY) { if (f.indexOf(' ' + fold(w) + ' ') >= 0) { errors.push(label + ' ' + s.at + ': "' + w + '" is a real club, league, channel or brand (fictitious data only)'); } }
    }
}

function placeholdersOf(scene) {
    const found = {}, text = JSON.stringify(scene), re = /\{\{\s*([A-Za-z0-9_.]+)\s*(?:\|\s*\d{1,2}\s*)?\}\}/g;
    let m;
    while ((m = re.exec(text))) { found[m[1]] = true; }
    (function walk(n) {
        if (Array.isArray(n)) { n.forEach(walk); }
        else if (n && typeof n === 'object') {
            if (typeof n['if'] === 'string') { const mm = /^!?([A-Za-z0-9_.]+)$/.exec(n['if']); if (mm) { found[mm[1]] = true; } }
            Object.keys(n).forEach((k) => walk(n[k]));
        }
    })(scene);
    return Object.keys(found).sort();
}

function parse(file, errors, label) {
    const buf = read(file);
    if (buf.length > MAX_FILE) { errors.push(label + ': over ' + MAX_FILE + ' bytes'); return null; }
    if (buf.length >= 3 && buf[0] === 0xef && buf[1] === 0xbb && buf[2] === 0xbf) { errors.push(label + ': remove the BOM'); return null; }
    try { return JSON.parse(buf.toString('utf8')); } catch (e) { errors.push(label + ': not valid JSON (' + e.message + ')'); return null; }
}

// ---- thumbnail (SVG, text only, from the fictitious sample) ----
function esc(v) { return String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
function thumbnail(scene) {
    const a = scene.area, m = a.margin === undefined ? 60 : a.margin, op = (scene.opacity === undefined ? 55 : scene.opacity) / 100;
    const left = a.anchor === 'bc' ? (1920 - a.w) / 2 : a.anchor && a.anchor.charAt(1) === 'r' ? 1920 - m - a.w : m;
    const top = a.anchor && a.anchor.charAt(0) === 'b' ? 1080 - m - a.h : m;
    const out = [];
    out.push('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1920 1080" width="480" height="270" role="img" aria-label="Preview with fictitious data">');
    out.push('<defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#27405a"/><stop offset="0.6" stop-color="#10202e"/><stop offset="1" stop-color="#3a5a3a"/></linearGradient></defs>');
    out.push('<rect width="1920" height="1080" fill="url(#bg)"/>');
    out.push('<g transform="translate(' + left + ' ' + top + ')">');
    scene.els.forEach((e) => {
        if (e.t === 'box') { out.push('<rect x="' + e.x + '" y="' + e.y + '" width="' + e.w + '" height="' + e.h + '" fill="#' + e.c + '" fill-opacity="' + op + '"/>'); }
        else if (e.t === 'img') {
            out.push('<rect x="' + e.x + '" y="' + e.y + '" width="' + e.w + '" height="' + e.h + '" rx="' + Math.round(Math.min(e.w, e.h) / 5) + '" fill="#8895a7" fill-opacity="0.85"/>');
            out.push('<text x="' + (e.x + e.w / 2) + '" y="' + (e.y + e.h / 2 + 6) + '" font-family="sans-serif" font-size="' + Math.max(10, Math.min(24, Math.round(e.h / 3))) + '" fill="#10202e" text-anchor="middle">' + esc(e.src) + '</text>');
        } else {
            const al = e.al || 'c', anchor = al === 'l' ? 'start' : al === 'r' ? 'end' : 'middle', x = al === 'l' ? e.x : al === 'r' ? e.x + e.w : e.x + e.w / 2, s = e.s || 24;
            out.push('<text x="' + x + '" y="' + Math.round(e.y + e.h / 2 + s * 0.35) + '" font-family="sans-serif" font-size="' + s + '" fill="#' + e.c + '" text-anchor="' + anchor + '">' + esc(e.v) + '</text>');
        }
    });
    out.push('</g></svg>');
    return out.join('\n') + '\n';
}

// ---- one entry ----
function assemble(meta, scene) {
    return { format: 'vetro-scene-template', v: 1, name: meta.name, kind: meta.kind, author: meta.author, license: meta.license, description: meta.description, sample: meta.sample, scene: scene };
}

function checkEntry(e) {
    const errors = [], label = e.kind + '/' + e.name;
    const files = fs.readdirSync(e.dir).sort();
    for (const f of files) { if (ENTRY_FILES.indexOf(f) < 0) { errors.push(label + ': file not allowed here: ' + f + ' (only ' + ENTRY_FILES.join(', ') + ')'); } }
    for (const f of ENTRY_FILES) { if (files.indexOf(f) < 0) { errors.push(label + ': missing ' + f); } }
    if (!/^[a-z0-9-]{3,40}$/.test(e.name)) { errors.push(label + ': folder name must be 3-40 of a-z 0-9 -'); }
    if (KINDS.indexOf(e.kind) < 0) { errors.push(label + ': kind folder must be one of ' + KINDS.join(', ')); }
    if (errors.length) { return errors; }
    const meta = parse(path.join(e.dir, 'meta.json'), errors, label + '/meta.json');
    const scene = parse(path.join(e.dir, 'scene.json'), errors, label + '/scene.json');
    if (!meta || !scene) { return errors; }
    if (typeof meta !== 'object' || Array.isArray(meta)) { return errors.concat(label + '/meta.json: must be an object'); }
    for (const k of Object.keys(meta)) { if (META_KEYS.indexOf(k) < 0) { errors.push(label + '/meta.json: unknown key ' + k); } }
    for (const k of META_KEYS) { if (!(k in meta)) { errors.push(label + '/meta.json: missing ' + k); } }
    if (errors.length) { return errors; }
    if (meta.name !== e.name) { errors.push(label + ': meta.name must equal the folder name'); }
    if (meta.kind !== e.kind) { errors.push(label + ': meta.kind must equal the parent folder'); }
    if (typeof meta.author !== 'string' || meta.author.trim().length < 1 || meta.author.length > 40) { errors.push(label + ': author is required (1-40 characters)'); }
    if (LICENSES.indexOf(meta.license) < 0) { errors.push(label + ': license must be ' + LICENSES.join(' or ')); }
    if (typeof meta.version !== 'string' || !/^\d+\.\d+\.\d+$/.test(meta.version)) { errors.push(label + ': version must be x.y.z'); }
    if (typeof meta.description !== 'string' || meta.description.length < 1 || meta.description.length > 200) { errors.push(label + ': description is required (1-200 characters)'); }
    if (meta.formatVersion !== FORMAT.version) { errors.push(label + ': formatVersion must be ' + FORMAT.version); }
    if (meta.sampleFictional !== true) { errors.push(label + ': sampleFictional must be true (the sample holds invented data only)'); }
    if (!meta.sample || typeof meta.sample !== 'object' || Array.isArray(meta.sample)) { errors.push(label + ': sample must be an object'); }
    if (!Array.isArray(meta.placeholders)) { errors.push(label + ': placeholders must be a list'); }
    if (errors.length) { return errors; }

    if (!scene || typeof scene !== 'object' || scene.v !== FORMAT.version) { errors.push(label + '/scene.json: "v" must be ' + FORMAT.version); }
    const bad = keysOf(meta.sample).filter((k) => /^(image\d?|img|logo|badge|crest|photo|picture|url|src|href|path|file)$/i.test(k));
    if (bad.length) { errors.push(label + ': the sample has image or address keys (' + bad.join(', ') + '): images come at run time through image, image2, image3'); }

    // data-only rules on every string
    checkStrings(strings(scene), label + '/scene.json', errors);
    checkStrings(strings({ name: meta.name, author: meta.author, description: meta.description }), label + '/meta.json', errors);
    checkStrings(strings(meta.sample), label + '/meta.json sample', errors);

    // placeholders list is exact
    const used = placeholdersOf(scene), listed = meta.placeholders.slice().sort();
    if (JSON.stringify(used) !== JSON.stringify(listed)) { errors.push(label + ': meta.placeholders must be exactly ' + JSON.stringify(used) + ' (found ' + JSON.stringify(listed) + ')'); }

    // elements with "if" vanish when the sample is filled in, so the raw list is limited too
    if (Array.isArray(scene.els) && scene.els.length > FORMAT.limits.elements) { errors.push(label + '/scene.json: more than ' + FORMAT.limits.elements + ' elements'); }
    // the scene limits (same checker as the hub) on the sample filled in
    const r = tpl.checkTemplate(assemble(meta, scene));
    if (!r.ok) { errors.push(label + ': ' + r.error); }
    if (r.ok) {
        const flat = [];
        (function walk(n, p) { if (typeof n === 'string' || typeof n === 'number') { flat.push(p); } else if (n && typeof n === 'object') { Object.keys(n).forEach((k) => walk(n[k], p ? p + '.' + k : k)); } })(meta.sample, '');
        for (const p of flat) { if (used.indexOf(p) < 0) { errors.push(label + ': the sample has "' + p + '" that the scene never uses'); } }
        const t = fs.readFileSync(path.join(e.dir, 'thumbnail.svg'), 'utf8').replace(/\r\n/g, '\n');
        if (t !== thumbnail(r.scene)) { errors.push(label + ': thumbnail.svg is out of date (run: node tools/make-thumbnails.js)'); }
    }
    return errors;
}

// ---- whole repository rules (no logos, no binaries, no code) ----
function walkFiles(dir, out) {
    for (const n of fs.readdirSync(dir)) {
        if (n === '.git' || n === 'node_modules' || n === '.claude') { continue; } // .claude: local tool state, in .gitignore
        const p = path.join(dir, n);
        if (fs.statSync(p).isDirectory()) { walkFiles(p, out); } else { out.push(p); }
    }
    return out;
}
const TEXT_OK = ['.json', '.md', '.yml', '.svg', '.js', '.txt', '', '.gitattributes', '.gitignore'];
function checkRepo(root) {
    const errors = [], base = root || ROOT;
    for (const p of walkFiles(base, [])) {
        const rel = path.relative(base, p).split(path.sep).join('/'), ext = path.extname(p).toLowerCase(), size = fs.statSync(p).size;
        if (size > MAX_REPO_FILE) { errors.push(rel + ': over ' + MAX_REPO_FILE + ' bytes'); }
        if (/^scenes\//.test(rel)) {
            if (!/^scenes\/[a-z0-9-]+\/[a-z0-9-]+\/(meta\.json|scene\.json|thumbnail\.svg)$/.test(rel)) { errors.push(rel + ': not allowed under scenes/ (entries are scenes/<kind>/<name>/ with meta.json, scene.json, thumbnail.svg)'); }
            continue;
        }
        if (/\.(png|jpe?g|gif|webp|bmp|ico|tiff?|psd|ai|eps|pdf|zip|gz|7z|exe|dll|bin)$/i.test(rel)) { errors.push(rel + ': images and binaries are not allowed (no logos, photos or marks in the repository)'); }
        else if (ext === '.svg') { errors.push(rel + ': svg only as scenes/<kind>/<name>/thumbnail.svg'); }
        else if (TEXT_OK.indexOf(ext) < 0) { errors.push(rel + ': file type not expected'); }
    }
    return errors;
}

// ---- index ----
function buildIndex(root) {
    const entries = [];
    for (const e of entryDirs(root)) {
        const meta = JSON.parse(read(path.join(e.dir, 'meta.json')).toString('utf8')), files = {};
        for (const f of ENTRY_FILES) { files[f] = sha(read(path.join(e.dir, f))); }
        const sum = sha(Buffer.from(ENTRY_FILES.map((f) => f + ':' + files[f]).join('\n') + '\n', 'utf8'));
        entries.push({ id: e.kind + '/' + e.name, path: 'scenes/' + e.kind + '/' + e.name, name: e.name, kind: e.kind, version: meta.version, author: meta.author, license: meta.license, description: meta.description, placeholders: meta.placeholders, files: files, sha256: sum });
    }
    return { format: 'vetro-scene-library-index', v: 1, sceneFormat: FORMAT.version, count: entries.length, note: 'sha256 = hash of the three file hashes of the entry (line ends normalised to LF); signing the index like the Vetro catalogue is still to be decided', entries: entries };
}
function indexText(idx) { return JSON.stringify(idx, null, 1) + '\n'; }

// verifies an index against the files on disk (used by CI and the tests)
function verifyIndex(idx, root) {
    const errors = [], want = buildIndex(root);
    if (!idx || typeof idx !== 'object' || !Array.isArray(idx.entries)) { return ['index.json: not an index']; }
    const have = {};
    idx.entries.forEach((x) => { have[x.id] = x; });
    want.entries.forEach((w) => {
        const x = have[w.id];
        if (!x) { errors.push('index.json: missing entry ' + w.id); return; }
        for (const f of ENTRY_FILES) { if (!x.files || x.files[f] !== w.files[f]) { errors.push('index.json: ' + w.id + '/' + f + ' sum does not match the file'); } }
        if (x.sha256 !== w.sha256) { errors.push('index.json: ' + w.id + ' entry sum does not match'); }
    });
    idx.entries.forEach((x) => { if (!want.entries.some((w) => w.id === x.id)) { errors.push('index.json: entry ' + x.id + ' has no folder'); } });
    if (!errors.length && indexText(idx) !== indexText(want)) { errors.push('index.json: out of date (run: node tools/build-index.js)'); }
    return errors;
}

module.exports = { ROOT, SCENES, FORMAT, KINDS, LICENSES, ENTRY_FILES, entryDirs, checkEntry, checkRepo, thumbnail, assemble, buildIndex, indexText, verifyIndex, placeholdersOf, sha, lf };
