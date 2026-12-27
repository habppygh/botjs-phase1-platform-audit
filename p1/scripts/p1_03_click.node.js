/**
 * Phase 1 pre-task - 03 (Task A real action): accessibility.click / clickText / back / UiObject.click
 * Safe target: Android Settings home (com.android.settings) -> click the harmless list row "显示" (Display) -> back.
 * No game / payment / permission dialog is touched.
 * result -> /storage/emulated/0/botjs/p1/out/p1_03_click.result.json
 */
'use strict';
var fs = require('fs');
var OUT = '/storage/emulated/0/botjs/p1/out/p1_03_click.result.json';
var R = { test: 'p1_03_click', time: new Date().toISOString(), steps: [] };

function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
function errStr(e) { return String((e && e.message) || e); }

(async function () {
  var acc = require('accessibility');
  var app = require('app');

  async function snap() {
    var o = { pkg: acc.currentPackage(), act: acc.currentActivity() };
    try {
      var t = await acc.select({ text: /\S/ }).all();
      o.texts = t.slice(0, 14).map(function (x) { return x.text; });
    } catch (e) { o.textsErr = errStr(e); }
    return o;
  }

  // ---- prepare: bring Android Settings home to foreground ----
  try { await app.startActivity({ action: 'android.settings.SETTINGS' }); } catch (e) { R.startErr = errStr(e); }
  await sleep(1600);
  var s0 = await snap();
  R.before = s0;

  // ---- locate row "显示" through UiSelector ----
  var obj = null;
  try {
    var tFind = Date.now();
    obj = await acc.select({ text: '显示' }).firstOrNull();
    R.find_ms = Date.now() - tFind;
  } catch (e) { R.findErr = errStr(e); }

  if (!obj) { R.fatal = 'row 显示 not found'; fs.writeFileSync(OUT, JSON.stringify(R, null, 2), 'utf8'); return; }
  var b = obj.boundsInScreen;
  R.found = { text: obj.text, id: obj.id, desc: obj.desc, className: obj.className, packageName: obj.packageName, clickable: obj.clickable, bounds: [b.left, b.top, b.right, b.bottom], cx: b.centerX, cy: b.centerY };

  // ---- 1) accessibility.click(x, y) ----
  try {
    var t1 = Date.now();
    var ret = await acc.click(b.centerX, b.centerY);
    R.click = { ret: ret, ms: Date.now() - t1 };
  } catch (e) { R.click = { error: errStr(e) }; }
  await sleep(1300);
  var s1 = await snap();
  R.afterClick = s1;
  R.clickNavigated = (s1.act !== s0.act) || (s1.texts.join('|').indexOf('深色主题') >= 0);

  // ---- back() via performGlobalAction('back') ----
  try {
    var rb = await acc.back();
    R.back = { ret: rb };
  } catch (e) { R.back = { error: errStr(e) }; }
  await sleep(1100);
  var s2 = await snap();
  R.afterBack = s2;
  R.backRestored = (s2.act === s0.act);

  // ---- 2) clickText('显示') : UiSelector + clickable parent + UiObject.click() ----
  try {
    var t2 = Date.now();
    var rc = await acc.clickText('显示');
    R.clickText = { ret: rc, ms: Date.now() - t2 };
  } catch (e) { R.clickText = { error: errStr(e) }; }
  await sleep(1300);
  var s3 = await snap();
  R.afterClickText = s3;
  R.clickTextNavigated = (s3.act !== s0.act);

  // ---- back to Settings home ----
  try { await acc.back(); } catch (e) { R.back2Err = errStr(e); }
  await sleep(900);
  var s4 = await snap();
  R.afterBack2 = s4;

  // ---- 3) direct UiObject.click() on the clickable ancestor of "显示" ----
  try {
    var node = await acc.select({ text: '显示' }).firstOrNull();
    var p = node; var up = 0;
    while (p && !p.clickable && up < 6) { p = p.parent; up++; }
    R.clickableAncestor = p ? { className: p.className, id: p.id, clickable: p.clickable, up: up } : null;
    if (p && typeof p.click === 'function') {
      var t3 = Date.now();
      var r3 = await p.click();
      R.uiObjectClick = { ret: r3, ms: Date.now() - t3 };
      await sleep(1200);
      var s5 = await snap();
      R.afterUiObjectClick = s5;
      R.uiObjectClickNavigated = (s5.act !== s4.act);
      await acc.back(); await sleep(800);
      var s6 = await snap();
      R.afterUiObjectClickBack = { pkg: s6.pkg, act: s6.act };
    }
  } catch (e) { R.uiObjectClickErr = errStr(e); }

  // leave device on Settings home
  try { var s7 = await snap(); R.final = { pkg: s7.pkg, act: s7.act }; } catch (e) { R.finalErr = errStr(e); }

  fs.writeFileSync(OUT, JSON.stringify(R, null, 2), 'utf8');
})();