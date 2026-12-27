/**
 * Phase 1 pre-task round 2 - 09c: shell.InputText on an ALREADY-FOCUSED editable (no click; avoids the Bot.js floating MCP status card at ~(384,96))
 * result -> /storage/emulated/0/botjs/p1/out/p1_09c_input_shell2.result.json
 */
'use strict';
var fs = require('fs');
var OUT = '/storage/emulated/0/botjs/p1/out/p1_09c_input_shell2.result.json';
var R = { test: 'p1_09c_input_shell2', time: new Date().toISOString() };
function errStr(e) { return String((e && e.message) || e); }
function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
(async function () {
  var acc = require('accessibility');
  var shell = require('shell');
  async function eds() {
    var all = await acc.select({ editable: true }).all();
    return all.map(function (o) {
      return { cls: o.className, text: o.text, focused: o.focused };
    });
  }
  try {
    R.stateBefore = { pkg: acc.currentPackage(), act: acc.currentActivity() };
    R.info0 = await eds();
    var f = (await acc.select({ editable: true }).all())[0];
    if (f && f.focused) {
      var t0 = Date.now();
      var r = await shell.InputText('SH_abc123');
      R.shellInputText = { ret: (typeof r === 'undefined' ? 'undefined' : r), ms: Date.now() - t0 };
      await sleep(700);
      R.afterInput = await eds();
      R.stateAfter = { pkg: acc.currentPackage(), act: acc.currentActivity() };
      var f2 = (await acc.select({ editable: true }).all())[0];
      if (f2) { R.clear = { ret: f2.setText('') }; await sleep(300); R.afterClear = await eds(); }
    } else {
      R.skip = 'editable not focused; focused=' + (f && f.focused);
    }
  } catch (e) { R.fatal = errStr(e); }
  fs.writeFileSync(OUT, JSON.stringify(R, null, 2), 'utf8');
})();