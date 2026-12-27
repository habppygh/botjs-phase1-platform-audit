/**
 * Phase 1 pre-task - 06 (Task A/C): root-shell input & screenshot routes
 *  A) shell.exec('screencap -p ...', {root:true}) x3 timing + verify with image.readImageSync
 *  B) shell.Tap(x,y) on Settings row "显示", shell.SendKey('BACK') to return
 *  C) shell.Swipe on Apps list (long list) + verify texts changed
 *  D) root_automator.createRootAutomator() tap + exit
 * SAFE: only Android Settings UI; no media_projection.requestScreenCapture / takeScreenshot calls.
 * result -> /storage/emulated/0/botjs/p1/out/p1_06_shell_ops.result.json
 */
'use strict';
var fs = require('fs');
var OUT = '/storage/emulated/0/botjs/p1/out/p1_06_shell_ops.result.json';
var R = { test: 'p1_06_shell_ops', time: new Date().toISOString() };

function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
function errStr(e) { return String((e && e.message) || e); }

(async function () {
  var acc = require('accessibility');
  var app = require('app');
  var shell = require('shell');
  var image = require('image');

  async function snap() {
    var o = { pkg: acc.currentPackage(), act: acc.currentActivity() };
    try {
      var t = await acc.select({ text: /\S/ }).all();
      o.texts = t.map(function (x) { return x.text; });
    } catch (e) { o.err = errStr(e); }
    return o;
  }

  // ---- A) root screencap timing x3 ----
  R.screencap = [];
  for (var i = 1; i <= 3; i++) {
    var p = '/storage/emulated/0/botjs/p1/out/shot_root_' + i + '.png';
    try {
      var t0 = Date.now();
      var r = await shell.exec('screencap -p ' + p, { root: true });
      var dt = Date.now() - t0;
      var st = fs.statSync(p);
      var it = { i: i, code: r.code, ms: dt, bytes: st.size };
      if (i === 1) { var im = image.readImageSync(p); it.w = im.width; it.h = im.height; }
      R.screencap.push(it);
    } catch (e) { R.screencap.push({ i: i, error: errStr(e) }); }
  }

  // ---- B) shell.Tap / SendKey ----
  try { await app.startActivity({ action: 'android.settings.SETTINGS' }); } catch (e) { R.startErr = errStr(e); }
  await sleep(1600);
  var s0 = await snap();
  R.beforeTap = { act: s0.act, n: s0.texts ? s0.texts.length : 0 };
  var row = await acc.select({ text: '显示' }).firstOrNull();
  if (row) {
    var b = row.boundsInScreen;
    R.tapTarget = { text: row.text, cx: b.centerX, cy: b.centerY };
    try {
      var tt = Date.now();
      await shell.Tap(b.centerX, b.centerY);
      R.shellTap = { ms: Date.now() - tt };
    } catch (e) { R.shellTap = { error: errStr(e) }; }
    await sleep(1300);
    var s1 = await snap();
    R.afterShellTap = { act: s1.act, has深色主题: (s1.texts || []).indexOf('深色主题') >= 0, texts: (s1.texts || []).slice(0, 8) };
    R.shellTapNavigated = s1.act !== s0.act;
    try {
      var ts = Date.now();
      await shell.SendKey('BACK');
      R.shellSendKey = { ms: Date.now() - ts };
    } catch (e) { R.shellSendKey = { error: errStr(e) }; }
    await sleep(1100);
    var s2 = await snap();
    R.afterSendKeyBack = { act: s2.act };
    R.shellSendKeyRestored = s2.act === s0.act;
  } else { R.tapTarget = null; }

  // ---- C) shell.Swipe on Apps list ----
  try { await app.startActivity({ action: 'android.settings.APPLICATION_SETTINGS' }); } catch (e) { R.appsErr = errStr(e); }
  await sleep(2000);
  var a0 = await snap();
  try {
    var tw = Date.now();
    await shell.Swipe(360, 1050, 360, 300, 500);
    R.shellSwipe = { ms: Date.now() - tw };
  } catch (e) { R.shellSwipe = { error: errStr(e) }; }
  await sleep(1300);
  var a1 = await snap();
  R.shellSwipeChanged = JSON.stringify(a0.texts) !== JSON.stringify(a1.texts);
  R.shellSwipeBefore = (a0.texts || []).slice(0, 10);
  R.shellSwipeAfter = (a1.texts || []).slice(0, 10);

  // ---- D) root_automator ----
  try {
    var raMod = require('root_automator');
    var ra = await raMod.createRootAutomator();
    R.rootAutomator = { created: !!ra, keys: ra ? Object.keys(ra).slice(0, 20) : null };
    if (ra) {
      // tap on apps list row near top: just tap a blank title bar area (720 wide, title "所有应用" at y~60) -> harmless
      try {
        await ra.tap(360, 60);
        R.rootAutomator.tap60 = 'called';
      } catch (e) { R.rootAutomator.tapErr = errStr(e); }
      try { if (typeof ra.exit === 'function') { await ra.exit(); R.rootAutomator.exit = 'ok'; } } catch (e) { R.rootAutomator.exitErr = errStr(e); }
    }
  } catch (e) { R.rootAutomator = { error: errStr(e) }; }

  // ---- E) accessibility service info capabilities (read-only) ----
  try {
    var svc = acc.accessibility.service;
    if (svc) {
      try {
        var info = (typeof svc.getServiceInfo === 'function') ? svc.getServiceInfo() : svc.serviceInfo;
        if (info) { R.serviceInfo = { capabilities: info.capabilities, eventTypes: info.eventTypes }; }
        else R.serviceInfo = 'no serviceInfo';
      } catch (e) { R.serviceInfoErr = errStr(e); }
    } else { R.serviceInfo = 'service null'; }
  } catch (e) { R.serviceInfoErr2 = errStr(e); }

  // ---- back to settings home ----
  try { await app.startActivity({ action: 'android.settings.SETTINGS' }); await sleep(900); } catch (e) {}
  R.final = { pkg: acc.currentPackage(), act: acc.currentActivity() };

  fs.writeFileSync(OUT, JSON.stringify(R, null, 2), 'utf8');
})();