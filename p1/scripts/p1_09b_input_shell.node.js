/**
 * Phase 1 pre-task round 2 - 09b: verify shell.InputText on the focused editable field (DocumentsUI search box)
 * result -> /storage/emulated/0/botjs/p1/out/p1_09b_input_shell.result.json
 */
'use strict';
var fs = require('fs');
var OUT = '/storage/emulated/0/botjs/p1/out/p1_09b_input_shell.result.json';
var R = { test: 'p1_09b_input_shell', time: new Date().toISOString() };
function errStr(e) { return String((e && e.message) || e); }
function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
(async function () {
  var acc = require('accessibility');
  var shell = require('shell');
  async function eds() {
    var all = await acc.select({ editable: true }).all();
    return all.map(function (o) {
      var b = o.boundsInScreen;
      return { cls: o.className, text: o.text, focused: o.focused, cx: b.centerX, cy: b.centerY };
    });
  }
  try {
    R.stateBefore = { pkg: acc.currentPackage(), act: acc.currentActivity() };
    R.editables0 = await eds();
    var first = R.editables0[0];
    if (first) {
      var t0 = Date.now();
      var rclick = await acc.click(first.cx, first.cy);
      R.clickField = { ret: rclick, ms: Date.now() - t0 };
      await sleep(900);
      R.editables1 = await eds();
      var t1 = Date.now();
      var r = await shell.InputText('SH_abc123');
      R.shellInputText = { ret: (typeof r === 'undefined' ? 'undefined' : r), ms: Date.now() - t1 };
      await sleep(700);
      R.editables2 = await eds();
      R.stateAfterType = { pkg: acc.currentPackage(), act: acc.currentActivity() };
      // clear via UiObject.setText('') on first editable
      var cur = (await acc.select({ editable: true }).all())[0];
      if (cur) {
        var t2 = Date.now();
        var rclear = cur.setText('');
        R.clear = { ret: rclear, ms: Date.now() - t2 };
        await sleep(400);
        R.editables3 = await eds();
      }
    }
  } catch (e) { R.fatal = errStr(e); }
  fs.writeFileSync(OUT, JSON.stringify(R, null, 2), 'utf8');
})();