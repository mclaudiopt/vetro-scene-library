'use strict';
// node tools/validate.js   checks every entry and the repository rules; exit 1 on any error.
const lib = require('./lib.js');

function run() {
    const errors = lib.checkRepo();
    const entries = lib.entryDirs();
    entries.forEach((e) => { lib.checkEntry(e).forEach((x) => errors.push(x)); });
    return { entries: entries.length, errors: errors };
}

module.exports = { run: run };
if (require.main === module) {
    const r = run();
    r.errors.forEach((e) => console.error('ERROR ' + e));
    console.log(r.errors.length ? r.errors.length + ' error(s) in ' + r.entries + ' entries' : 'OK: ' + r.entries + ' entries valid');
    process.exit(r.errors.length ? 1 : 0);
}
