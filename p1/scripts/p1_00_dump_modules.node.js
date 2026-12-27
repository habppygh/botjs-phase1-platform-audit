/**
 * Phase 1 pre-task - 00: dump Bot.js built-in module sources (evidence for API investigation)
 * Read-only copy: /data/data/org.botjs.app/files/v8/built_in_modules -> /storage/emulated/0/botjs/p1/src
 */
'use strict';
var fs = require('fs');
var path = require('path');

var SRC = '/data/data/org.botjs.app/files/v8/built_in_modules';
var DST = '/storage/emulated/0/botjs/p1/src';
var OUT = '/storage/emulated/0/botjs/p1/out/p1_00_modules.result.json';

var R = { test: 'p1_00_dump_modules', time: new Date().toISOString(), dir: SRC, dst: DST, count: 0, files: [], errors: [] };

try {
  try { fs.mkdirSync(DST, { recursive: true }); } catch (e) { R.errors.push('mkdir ' + e.message); }
  var names = fs.readdirSync(SRC);
  R.count = names.length;
  names.forEach(function (n) {
    var s = path.join(SRC, n);
    try {
      var st = fs.statSync(s);
      if (st.isDirectory()) {
        R.files.push({ name: n, dir: true });
        return;
      }
      if (!/\.(js|json|txt)$/i.test(n)) { R.files.push({ name: n, size: st.size, skipped: true }); return; }
      var buf = fs.readFileSync(s);
      fs.writeFileSync(path.join(DST, n + '.txt'), buf);
      R.files.push({ name: n, size: st.size });
    } catch (e) {
      R.errors.push(n + ': ' + e.message);
    }
  });
  R.files.sort(function (a, b) { return a.name < b.name ? -1 : 1; });
} catch (e) {
  R.errors.push('main: ' + e.message);
}
fs.writeFileSync(OUT, JSON.stringify(R, null, 2), 'utf8');