'use strict';
// The scene format (see the top of Scene.cs for the description) and its strict checker, in ES5. The helper checks again with the same rules.
// validate(scene) -> { ok: true, scene, bytes } | { ok: false, error }. Nothing is changed or clamped: a scene outside the limits is refused.
var LIMITS = { version: 1, animated: 12, elements: 40, images: 3, bytes: 4096, text: 32, screenW: 1920, screenH: 1080, margin: 200 };
var ANCHORS = ['tl', 'tr', 'bl', 'br', 'bc'], ALIGNS = ['l', 'c', 'r'], SRCS = ['image', 'image2', 'image3'];

function isInt(v, lo, hi) { return typeof v === 'number' && v % 1 === 0 && v >= lo && v <= hi; }
function isNum(v, lo, hi) { return typeof v === 'number' && v === v && v >= lo && v <= hi; }
function isHex(v) { return typeof v === 'string' && /^[0-9a-fA-F]{6}$/.test(v); }
function isObj(v) { return v !== null && typeof v === 'object' && !Array.isArray(v); }
function only(o, keys) { var k; for (k in o) { if (Object.prototype.hasOwnProperty.call(o, k) && keys.indexOf(k) < 0) { return k; } } return ''; }

// anim: pop (grows to amp and back; not for text), bounce (jumps), slide (comes in from a side). d x n at most 10 s.
function anim(a, t) {
    var k, kind;
    if (!isObj(a)) { return 'anim must be an object'; }
    kind = a.t;
    if (kind !== 'pop' && kind !== 'slide' && kind !== 'bounce') { return 'anim.t must be pop, slide or bounce'; }
    if (kind === 'pop' && t === 'text') { return 'pop is not for text'; }
    if ((k = only(a, kind === 'slide' ? ['t', 'd', 'at', 'from', 'dist', 'out'] : kind === 'pop' ? ['t', 'd', 'at', 'n', 'amp', 'lift'] : ['t', 'd', 'at', 'n', 'amp']))) { return 'anim.' + k; }
    if (a.lift !== undefined && !isNum(a.lift, 0, 60)) { return 'anim.lift'; }
    if (a.out !== undefined && typeof a.out !== 'boolean') { return 'anim.out'; }
    if (a.d !== undefined && !isNum(a.d, 0.2, 3)) { return 'anim.d'; }
    if (a.at !== undefined && !isNum(a.at, 0, 60)) { return 'anim.at'; }
    if (a.n !== undefined && !isInt(a.n, 1, 5)) { return 'anim.n'; }
    if (a.amp !== undefined && !(kind === 'pop' ? isNum(a.amp, 1.05, 2) : isNum(a.amp, 4, 100))) { return 'anim.amp'; }
    if (a.from !== undefined && ['l', 'r', 't', 'b'].indexOf(a.from) < 0) { return 'anim.from'; }
    if (a.dist !== undefined && !isNum(a.dist, 10, 400)) { return 'anim.dist'; }
    if ((a.d === undefined ? 0.6 : a.d) * (a.n === undefined ? 1 : a.n) > 10) { return 'anim longer than 10 s'; }
    return '';
}

function element(e, area, state) {
    var k, t;
    if (!isObj(e)) { return 'must be an object'; }
    t = e.t;
    if (t !== 'box' && t !== 'text' && t !== 'img') { return 't must be box, text or img'; }
    k = only(e, t === 'box' ? ['t', 'x', 'y', 'w', 'h', 'c', 'until', 'pulse', 'anim'] : t === 'text' ? ['t', 'x', 'y', 'w', 'h', 'c', 's', 'v', 'al', 'until', 'pulse', 'anim'] : ['t', 'x', 'y', 'w', 'h', 'src', 'until', 'anim']);
    if (k) { return 'unknown key ' + k; }
    if (!isInt(e.x, 0, LIMITS.screenW)) { return 'x'; }
    if (!isInt(e.y, 0, LIMITS.screenH)) { return 'y'; }
    if (!isInt(e.w, 1, LIMITS.screenW)) { return 'w'; }
    if (!isInt(e.h, 1, LIMITS.screenH)) { return 'h'; }
    if (e.x + e.w > area.w || e.y + e.h > area.h) { return 'outside the area'; }
    if (t !== 'img' && !isHex(e.c)) { return 'c must be 6 hex digits'; }
    if (e.until !== undefined && !isNum(e.until, 0.5, 3600)) { return 'until'; }
    if (e.anim !== undefined) { k = anim(e.anim, t); if (k) { return k; } state.animated += 1; if (state.animated > LIMITS.animated) { return 'more than ' + LIMITS.animated + ' animated elements'; } if (e.anim.out === true && !(e.until >= (e.anim.at === undefined ? 0 : e.anim.at) + 2 * (e.anim.d === undefined ? 0.6 : e.anim.d))) { return 'anim.out needs until after the slide in'; } }
    if (e.pulse !== undefined) {
        if (!isObj(e.pulse)) { return 'pulse must be an object'; }
        if ((k = only(e.pulse, ['c', 'p', 'n']))) { return 'unknown key pulse.' + k; }
        if (!isHex(e.pulse.c)) { return 'pulse.c'; }
        if (e.pulse.p !== undefined && !isNum(e.pulse.p, 0.5, 10)) { return 'pulse.p'; }
        if (e.pulse.n !== undefined && !isNum(e.pulse.n, 0.5, 3600)) { return 'pulse.n'; }
    }
    if (t === 'text') {
        if (typeof e.v !== 'string' || e.v.length < 1 || e.v.length > LIMITS.text) { return 'v must be 1-' + LIMITS.text + ' characters'; }
        if (/[\x00-\x1f\x7f]/.test(e.v)) { return 'v has a control character'; }
        if (e.s !== undefined && !isInt(e.s, 8, 120)) { return 's'; }
        if (e.al !== undefined && ALIGNS.indexOf(e.al) < 0) { return 'al'; }
    }
    if (t === 'img') {
        if (SRCS.indexOf(e.src) < 0) { return 'src must be image, image2 or image3'; }
        state.images += 1;
        if (state.images > LIMITS.images) { return 'more than ' + LIMITS.images + ' images'; }
    }
    return '';
}

function validate(scene) {
    var k, i, bytes, area, bc, err, margin;
    var state = { images: 0, animated: 0 };
    if (!isObj(scene)) { return { ok: false, error: 'scene must be an object' }; }
    try { bytes = Buffer.byteLength(JSON.stringify(scene), 'utf8'); } catch (e) { return { ok: false, error: 'not JSON' }; }
    if (bytes > LIMITS.bytes) { return { ok: false, error: 'scene over ' + LIMITS.bytes + ' bytes' }; }
    if ((k = only(scene, ['v', 'area', 'opacity', 'hold', 'els']))) { return { ok: false, error: 'unknown key ' + k }; }
    area = scene.area;
    if (!isObj(area)) { return { ok: false, error: 'scene needs area and els' }; }
    if ((k = only(area, ['w', 'h', 'anchor', 'margin']))) { return { ok: false, error: 'unknown key area.' + k }; }
    if (!isInt(area.w, 1, LIMITS.screenW)) { return { ok: false, error: 'area.w' }; }
    if (!isInt(area.h, 1, LIMITS.screenH)) { return { ok: false, error: 'area.h' }; }
    if (area.margin !== undefined && !isInt(area.margin, 0, LIMITS.margin)) { return { ok: false, error: 'area.margin' }; }
    if (area.anchor !== undefined && ANCHORS.indexOf(area.anchor) < 0) { return { ok: false, error: 'area.anchor' }; }
    if (scene.v !== undefined && scene.v !== LIMITS.version) { return { ok: false, error: 'v (format version) must be 1' }; }
    if (scene.opacity !== undefined && !isInt(scene.opacity, 20, 100)) { return { ok: false, error: 'opacity' }; }
    if (scene.hold !== undefined && !isInt(scene.hold, 0, 3600)) { return { ok: false, error: 'hold' }; }
    if (!Array.isArray(scene.els)) { return { ok: false, error: 'scene needs area and els' }; }
    bc = area.anchor === 'bc';
    margin = area.margin === undefined ? 60 : area.margin;
    if ((bc ? area.w : area.w + margin) > LIMITS.screenW || area.h + margin > LIMITS.screenH) { return { ok: false, error: 'area outside the screen' }; }
    if (scene.els.length === 0) { return { ok: false, error: 'els is empty' }; }
    if (scene.els.length > LIMITS.elements) { return { ok: false, error: 'more than ' + LIMITS.elements + ' elements' }; }
    for (i = 0; i < scene.els.length; i += 1) {
        err = element(scene.els[i], area, state);
        if (err) { return { ok: false, error: 'els[' + i + ']: ' + err }; }
    }
    return { ok: true, scene: scene, bytes: bytes };
}

module.exports = { LIMITS: LIMITS, validate: validate };
