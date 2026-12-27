/**
 * Phase 1 pre-task round 2 - 09: real text input test on an editable field
 * Context: Android DocumentsUI (com.android.documentsui) search box = android.widget.AutoCompleteTextView (id search_src_text)
 * Tests: select({editable:true}) count, acc.setText, acc.inputText, UiObject.setText, shell.InputText
 * result -> /storage/emulated/0/botjs/p1/out/p1_09_input.result.json
 */
'use strict';
var fs = require('fs');
var OUT = '/storage/emulated/0/botjs/p1/out/p1_09_input.result.json';
var R = { test: 'p1_09_input', time: new Date().toISOString(), steps: [] };
function errStr(e) { return String((e && e.message) || e); }
function state() {
  var acc = require('accessibility');
  return { pkg: acc.currentPackage(), act: acc.currentActivity() };
}
async function nodeInfo() {
  var acc = require('accessibility');
  var all = await acc.select({ editable: true }).all();
  var clsAll = await acc.select({ className: 'android.widget.AutoCompleteTextView' }).all();
  return {
    editableCount: all.length,
    editableClasses: all.slice(0, 5).map(function (o) { return o.className; }),
    acCount: clsAll.length,
    acText: clsAll.length ? clsAll[0].text : null,
    acEditable: clsAll.length ? clsAll[0].editable : null
  };
}
(async function () {
  var acc, shell;
  try { acc = require('accessibility'); } catch (e) { R.fatal = 'require accessibility: ' + errStr(e); }
  try { shell = require('shell'); } catch (e) { R.shell_require_err = errStr(e); }
  if (!acc) { fs.writeFileSync(OUT, JSON.stringify(R, null, 2), 'utf8'); return; }
  try {
    R.stateBefore = state();
    R.infoBefore = await nodeInfo();

    // ---- A: accessibility.setText('hello123') ----
    try {
      var t0 = Date.now();
      var ret = await acc.setText('hello123');
      R.setText = { ret: ret, ms: Date.now() - t0 };
      await new Promise(function (r) { setTimeout(r, 300); });
      R.afterSetText = await nodeInfo();
    } catch (e) { R.setText_err = errStr(e); }

    // ---- B: accessibility.inputText('_world') (appends to existing text per source) ----
    try {
      var t0b = Date.now();
      var retb = await acc.inputText('_world');
      R.inputText = { ret: retb, ms: Date.now() - t0b };
      await new Promise(function (r) { setTimeout(r, 300); });
      R.afterInputText = await nodeInfo();
    } catch (e) { R.inputText_err = errStr(e); }

    // ---- C: UiObject.setText('via_node') on the AutoCompleteTextView ----
    try {
      var node = await acc.select({ className: 'android.widget.AutoCompleteTextView' }).firstOrNull();
      if (node) {
        var t0c = Date.now();
        var retc = node.setText('via_node');
        R.uiObjectSetText = { ret: retc, ms: Date.now() - t0c };
        await new Promise(function (r) { setTimeout(r, 300); });
        var node2 = await acc.select({ className: 'android.widget.AutoCompleteTextView' }).firstOrNull();
        R.afterUiObjectSetText = node2 ? node2.text : null;
      } else { R.uiObjectSetText_err = 'no AutoCompleteTextView node'; }
    } catch (e) { R.uiObjectSetText_err = errStr(e); }

    // ---- D: shell.InputText('SH_abc123') after focusing field by click ----
    try {
      if (shell) {
        var node3 = await acc.select({ className: 'android.widget.AutoCompleteTextView' }).firstOrNull();
        var b = node3 ? node3.boundsInScreen : null;
        R.fieldBounds = b ? { cx: b.centerX, cy: b.centerY, left: b.left, top: b.top, right: b.right, bottom: b.bottom } : null;
        if (b) { await acc.click(b.centerX, b.centerY); await new Promise(function (r) { setTimeout(r, 600); }); }
        var t0d = Date.now();
        var rShell = await shell.InputText('SH_abc123');
        R.shellInputText = { ret: (typeof rShell === 'undefined' ? 'undefined' : rShell), ms: Date.now() - t0d };
        await new Promise(function (r) { setTimeout(r, 500); });
        R.afterShellInputText = await nodeInfo();
      } else { R.shellInputText_err = 'no shell'; }
    } catch (e) { R.shellInputText_err = errStr(e); }

    // ---- E: clear via acc.setText('') ----
    try {
      var retE = await acc.setText('');
      await new Promise(function (r) { setTimeout(r, 300); });
      R.clearSetText = { ret: retE };
      R.afterClear = await nodeInfo();
    } catch (e) { R.clear_err = errStr(e); }

    R.stateAfter = state();
  } catch (e) { R.fatal = errStr(e); }
  fs.writeFileSync(OUT, JSON.stringify(R, null, 2), 'utf8');
})();