'use strict';
// A scene template: a scene with {{placeholders}}, plus data about it, so it can live in a public library (data only, no code).
//   { "format": "vetro-scene-template", "v": 1, "name", "kind", "author", "license", "description", "sample": {...fictitious data...}, "scene": {... "v":1 ...} }
// Placeholders are in text (`v`) and colours (`c`, `pulse.c`): {{left.short}}, {{label|24}} (cut to 24 characters). Data values are strings or numbers.
// An element may carry "if": "left.hl" (kept only when that value is not empty, 0 or false) or "if": "!left.hl" (the other way round); "if" is removed when the template is filled.
// fill() gives the scene the hub draws (checked with scene.js); checkTemplate() is what a library accepts: the metadata is right and the sample fills it into a valid scene.
var checker = require('./scene.js');
var META = ['format', 'v', 'name', 'kind', 'author', 'license', 'description', 'sample', 'scene'], PLACE = /\{\{\s*([A-Za-z0-9_.]+)\s*(?:\|\s*(\d{1,2})\s*)?\}\}/g;

function lookup(data, p) {
    var parts = p.split('.'), i, v = data;
    for (i = 0; i < parts.length; i += 1) { if (v === null || typeof v !== 'object' || !Object.prototype.hasOwnProperty.call(v, parts[i])) { return undefined; } v = v[parts[i]]; }
    return typeof v === 'string' || typeof v === 'number' ? v : undefined;
}
function truthy(v) { return v !== undefined && v !== '' && v !== 0 && v !== '0' && v !== 'false'; }
function stripIf(o) { var r = {}, k; for (k in o) { if (k !== 'if' && Object.prototype.hasOwnProperty.call(o, k)) { r[k] = o[k]; } } return r; }

// Fills every string; reports the first unknown placeholder.
function walk(node, data, used, st) {
    var out, k, i, m;
    if (typeof node === 'string') {
        return node.replace(PLACE, function (all, path, cut) {
            var v = lookup(data, path);
            used[path] = true;
            if (v === undefined) { st.error = st.error || 'no value for {{' + path + '}}'; return ''; }
            v = String(v);
            return cut ? v.slice(0, parseInt(cut, 10)) : v;
        });
    }
    if (Array.isArray(node)) {
        out = [];
        for (i = 0; i < node.length; i += 1) {
            if (node[i] && typeof node[i] === 'object' && typeof node[i]['if'] === 'string') {
                m = /^(!?)([A-Za-z0-9_.]+)$/.exec(node[i]['if']);
                if (!m) { st.error = st.error || 'bad "if"'; continue; }
                used[m[2]] = true;
                if (truthy(lookup(data, m[2])) === (m[1] !== '!')) { out.push(walk(stripIf(node[i]), data, used, st)); }
            } else { out.push(walk(node[i], data, used, st)); }
        }
        return out;
    }
    if (node && typeof node === 'object') { out = {}; for (k in node) { if (Object.prototype.hasOwnProperty.call(node, k)) { out[k] = walk(node[k], data, used, st); } } return out; }
    return node;
}

function fill(template, data, used) {
    var st = { error: '' }, scene = walk(template.scene, data || {}, used || {}, st), r;
    if (st.error) { return { ok: false, error: st.error }; }
    r = checker.validate(scene);
    return r.ok ? { ok: true, scene: scene, bytes: r.bytes } : { ok: false, error: r.error };
}

function checkTemplate(t) {
    var k, used = {}, r, p;
    if (!t || typeof t !== 'object' || Array.isArray(t)) { return { ok: false, error: 'template must be an object' }; }
    for (k in t) { if (META.indexOf(k) < 0) { return { ok: false, error: 'unknown key ' + k }; } }
    if (t.format !== 'vetro-scene-template' || t.v !== 1) { return { ok: false, error: 'format must be vetro-scene-template, v 1' }; }
    if (typeof t.name !== 'string' || !/^[a-z0-9-]{3,40}$/.test(t.name)) { return { ok: false, error: 'name: 3-40 of a-z 0-9 -' }; }
    if (typeof t.author !== 'string' || t.author.length < 1 || t.author.length > 40) { return { ok: false, error: 'author' }; }
    if (['MIT', 'CC0-1.0', 'Apache-2.0'].indexOf(t.license) < 0) { return { ok: false, error: 'license must be MIT, CC0-1.0 or Apache-2.0' }; }
    if (typeof t.kind !== 'string' || !/^[a-z0-9-]{2,20}$/.test(t.kind)) { return { ok: false, error: 'kind' }; }
    if (t.description !== undefined && (typeof t.description !== 'string' || t.description.length > 200)) { return { ok: false, error: 'description' }; }
    if (!t.sample || typeof t.sample !== 'object' || !t.scene) { return { ok: false, error: 'needs sample and scene' }; }
    if (/https?:|file:|\/\//.test(JSON.stringify(t.scene))) { return { ok: false, error: 'a template holds no URL or path' }; }
    r = fill(t, t.sample, used);
    if (!r.ok) { return r; }
    for (p in used) { if (lookup(t.sample, p) === undefined) { return { ok: false, error: 'the sample has no value for ' + p }; } }
    return { ok: true, scene: r.scene, bytes: r.bytes };
}

module.exports = { fill: fill, checkTemplate: checkTemplate };
