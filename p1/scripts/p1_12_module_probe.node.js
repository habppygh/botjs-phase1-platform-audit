/**
 * Phase 1 pre-task round 2 - 12: DOC-ONLY modules probe (floating_window / settings / ui / @autojs/opencv / opencv / color / fs.promises)
 * result -> /storage/emulated/0/botjs/p1/out/p1_12_module_probe.result.json
 */
'use strict';
var fs = require('fs');
var OUT = '/storage/emulated/0/botjs/p1/out/p1_12_module_probe.result.json';
var R = { test: 'p1_12_module_probe', time: new Date().toISOString() };
function errStr(e) { return String((e && e.message) || e); }
function safe(name, fn) { try { R[name] = fn(); } catch (e) { R[name] = { err: errStr(e) }; } }
async function safeAsync(name, fn) { try { R[name] = await fn(); } catch (e) { R[name] = { err: errStr(e) }; } }

(async function () {
  // floating_window
  safe('floating_exports', function () {
    var fw = require('floating_window');
    return { keys: Object.keys(fw), canDrawOverlaysType: typeof fw.canDrawOverlays, createWindowType: typeof fw.createWindow };
  });
  await safeAsync('floating_canDrawOverlays', async function () {
    var fw = require('floating_window');
    return await fw.canDrawOverlays();
  });
  await safeAsync('floating_createWindow', async function () {
    var fw = require('floating_window');
    var w = fw.createWindow();
    return { created: !!w, keys: w ? Object.keys(w).slice(0, 12) : [], state: w && w.state };
  });

  // settings (read only)
  safe('settings_values', function () {
    var st = require('settings');
    return {
      stableMode: st.stableMode.value,
      enableAccessibilityServiceByRoot: st.enableAccessibilityServiceByRoot.value,
      stopAllOnVolumeUp: st.stopAllOnVolumeUp.value,
      noConsoleOnLaunch: st.noConsoleOnLaunch.value,
      foregroundService: st.foregroundService.value
    };
  });

  // ui module
  safe('ui_module', function () {
    var ui = require('ui');
    return { keys: Object.keys(ui), ActivityType: typeof ui.Activity, setMainActivityType: typeof ui.setMainActivity };
  });

  // opencv variants
  safe('opencv_plain', function () { var m = require('opencv'); return { keys: Object.keys(m).slice(0, 20), count: Object.keys(m).length }; });
  safe('opencv_autojs', function () { var m = require('@autojs/opencv'); return { keys: Object.keys(m).slice(0, 20), count: Object.keys(m).length }; });

  // color constructions
  safe('color_build', function () {
    var color = require('color');
    var c1 = color.Color.parse('#FF0000');
    var c2 = color.Color.fromRGB(255, 0, 0);
    var c3 = color.toColorInt(c2);
    return {
      parse: { type: c1 && c1.constructor && c1.constructor.name, value: c1 && c1.value },
      fromRGB: { type: c2 && c2.constructor && c2.constructor.name, value: c2 && c2.value },
      toColorInt: c3
    };
  });

  // fs/promises real write/read/unlink
  await safeAsync('fs_promises', async function () {
    var fsp = require('fs/promises');
    var p = '/storage/emulated/0/botjs/p1/out/fs_test/promise.txt';
    await fsp.writeFile(p, 'promise-write-ok', 'utf8');
    var txt = await fsp.readFile(p, 'utf8');
    await fsp.unlink(p);
    return { readBack: txt, deleted: !fs.existsSync(p) };
  });

  fs.writeFileSync(OUT, JSON.stringify(R, null, 2), 'utf8');
})();