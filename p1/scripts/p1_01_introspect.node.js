/**
 * Phase 1 pre-task - 01: Node.js module surface introspection (NO risky calls)
 * - lists exports / arity of accessibility, ui_selector, ui_object, shell, media_projection, media, root_automator, ui, floating_window
 * - does NOT call requestScreenCapture / takeScreenshot / any gesture
 * result -> /storage/emulated/0/botjs/p1/out/p1_01_introspect.result.json
 */
'use strict';
var fs = require('fs');
var path = require('path');

var OUT = '/storage/emulated/0/botjs/p1/out/p1_01_introspect.result.json';
var R = { test: 'p1_01_introspect', time: new Date().toISOString(), modules: {}, errors: [] };

function desc(v) {
  var t = typeof v;
  if (t === 'function') return 'function(len=' + v.length + ')';
  if (v === null) return 'null';
  if (t === 'object') return 'object';
  return t + (t === 'string' ? '(' + String(v).slice(0, 40) + ')' : '(' + String(v) + ')');
}

var names = ['accessibility', 'ui_selector', 'ui_object', 'lazy_ui_object', 'shell', 'media_projection', 'media',
  'root_automator', 'ui', 'ui_activity', 'ui_layout', 'ui_view', 'ui_selector', 'floating_window', 'engines',
  'lang', 'device', 'image', 'color', 'settings', 'storage', 'screen', 'legacy_camera', 'android', 'rhino'];

names.forEach(function (n) {
  try {
    var m = require(n);
    var exp = {};
    Object.keys(m).forEach(function (k) {
      var d = desc(m[k]);
      exp[k] = d;
      if (typeof m[k] === 'function' && m[k].prototype) {
        var proto = Object.getOwnPropertyNames(m[k].prototype).filter(function (p) { return p !== 'constructor'; });
        if (proto.length) exp[k] += ' proto[' + proto.slice(0, 30).join(',') + ']';
      }
    });
    R.modules[n] = { ok: true, keys: Object.keys(m), exports: exp };
  } catch (e) {
    R.modules[n] = { ok: false, error: String(e && e.message || e) };
  }
});

// dump ui / @autojs / node_modules dir listings + small ui files source
var BASE = '/data/data/org.botjs.app/files/v8/built_in_modules';
var DST = '/storage/emulated/0/botjs/p1/src';
['ui', '@autojs', 'node_modules'].forEach(function (sub) {
  var p = path.join(BASE, sub);
  try {
    var list = fs.readdirSync(p);
    R['dir_' + sub] = list.slice(0, 100);
    list.forEach(function (f) {
      var fp = path.join(p, f);
      try {
        var st = fs.statSync(fp);
        if (st.isFile() && st.size < 400000) {
          var outDir = path.join(DST, sub.replace('@', 'at_'));
          try { fs.mkdirSync(outDir, { recursive: true }); } catch (e2) {}
          fs.writeFileSync(path.join(outDir, f + '.txt'), fs.readFileSync(fp));
        }
      } catch (e3) {}
    });
  } catch (e) {
    R['dir_' + sub] = { error: String(e && e.message || e) };
  }
});

fs.writeFileSync(OUT, JSON.stringify(R, null, 2), 'utf8');