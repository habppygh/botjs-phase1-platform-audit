/**
 * Phase 1 pre-task - 04 (Task A real action): swipe / longClick / press / home / back / global action
 * Safe targets:
 *  - Android Settings home list: swipe up/down (verify visible texts change), then restore
 *  - Launcher home screen blank area: longClick(free point) -> observe popup via UI tree -> back to dismiss
 *  - press(free point, 200ms) on launcher blank area
 *  - accessibility.home() -> currentPackage becomes launcher
 * result -> /storage/emulated/0/botjs/p1/out/p1_04_gestures.result.json
 */
'use strict';
var fs = require('fs');
var OUT = '/storage/emulated/0/botjs/p1/out/p1_04_gestures.result.json';
var R = { test: 'p1_04_gestures', time: new Date().toISOString() };

function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
function errStr(e) { return String((e && e.message) || e); }

(async function () {
  var acc = require('accessibility');
  var app = require('app');

  async function snap(n) {
    var o = { pkg: acc.currentPackage(), act: acc.currentActivity() };
    try {
      var t = await acc.select({ text: /\S/ }).all();
      o.texts = t.slice(0, n || 16).map(function (x) { return x.text; });
      o.textCount = t.length;
    } catch (e) { o.textsErr = errStr(e); }
    return o;
  }

  // ============ 1) swipe on Settings list ============
  try { await app.startActivity({ action: 'android.settings.SETTINGS' }); } catch (e) { R.startErr = errStr(e); }
  await sleep(1600);
  var s0 = await snap(20);
  R.beforeSwipe = s0;

  try {
    var t1 = Date.now();
    var r1 = await acc.swipe(360, 1050, 360, 350, 400);
    R.swipeUp = { ret: r1, ms: Date.now() - t1 };
  } catch (e) { R.swipeUp = { error: errStr(e) }; }
  await sleep(1000);
  var s1 = await snap(20);
  R.afterSwipeUp = s1;
  R.swipeChangedTexts = JSON.stringify(s0.texts) !== JSON.stringify(s1.texts);

  try {
    var t2 = Date.now();
    var r2 = await acc.swipe(360, 350, 360, 1050, 400);
    R.swipeDown = { ret: r2, ms: Date.now() - t2 };
  } catch (e) { R.swipeDown = { error: errStr(e) }; }
  await sleep(1000);
  var s2 = await snap(20);
  R.afterSwipeDown = s2;
  R.swipeDownRestoredLike = JSON.stringify(s0.texts) === JSON.stringify(s2.texts);

  // ============ 2) go home, verify currentPackage ============
  try {
    var tH = Date.now();
    var rh = await acc.home();
    R.home = { ret: rh, ms: Date.now() - tH };
  } catch (e) { R.home = { error: errStr(e) }; }
  await sleep(1200);
  var sHome = await snap(20);
  R.afterHome = { pkg: sHome.pkg, act: sHome.act, textCount: sHome.textCount };

  // find a free (non-interactive) point on launcher for longClick / press
  function findFreePoint(nodes, sx, sy, ex, ey) {
    for (var y = sy; y <= ey; y += 40) {
      for (var x = sx; x <= ex; x += 40) {
        var hit = false;
        for (var i = 0; i < nodes.length; i++) {
          var b = nodes[i].boundsInScreen;
          if (!b) continue;
          if (x >= b.left - 8 && x <= b.right + 8 && y >= b.top - 8 && y <= b.bottom + 8) { hit = true; break; }
        }
        if (!hit) return { x: x, y: y };
      }
    }
    return null;
  }
  var allNodes = [];
  try { allNodes = await acc.select({}).all(); } catch (e) { R.allNodesErr = errStr(e); }
  var clickables = [];
  try { clickables = await acc.select({ clickable: true }).all(); } catch (e) { R.clickablesErr = errStr(e); }
  // use clickable + text nodes (allNodes too coarse: root covers screen) -> filter nodes with area < 0.5 screen and (text or clickable or desc)
  var blockers = allNodes.filter(function (o) {
    var b = o.boundsInScreen; if (!b) return false;
    var area = b.width * b.height;
    return area > 0 && area < 720 * 1280 * 0.5 && (o.clickable || o.text || o.desc);
  });
  var pt = findFreePoint(blockers, 120, 420, 600, 1120);
  R.freePoint = pt;
  R.blockersCount = blockers.length;

  if (pt) {
    // ---- longClick ----
    var beforeLong = await snap(20);
    try {
      var tL = Date.now();
      var rl = await acc.longClick(pt.x, pt.y);
      R.longClick = { ret: rl, ms: Date.now() - tL };
    } catch (e) { R.longClick = { error: errStr(e) }; }
    await sleep(1200);
    var sL = await snap(20);
    R.afterLongClick = sL;
    R.longClickOpenedPopup = JSON.stringify(beforeLong.texts) !== JSON.stringify(sL.texts);
    try { await acc.back(); } catch (e) { R.longBackErr = errStr(e); }
    await sleep(800);
    R.afterLongClickBack = (await snap(4));

    // ---- press(200ms) ----
    try {
      var tP = Date.now();
      var rp = await acc.press(pt.x, pt.y, 200);
      R.press = { ret: rp, ms: Date.now() - tP };
    } catch (e) { R.press = { error: errStr(e) }; }
    await sleep(700);
    var sP = await snap(6);
    R.afterPress = { pkg: sP.pkg, act: sP.act };

    // ---- performGlobalAction('recents') & back ----
    try {
      var rr = await acc.performGlobalAction('recents');
      R.recents = { ret: rr };
      await sleep(1000);
      var sR = await snap(8);
      R.afterRecents = { pkg: sR.pkg, act: sR.act, texts: sR.texts.slice(0, 6) };
      await acc.back();
      await sleep(600);
    } catch (e) { R.recents = { error: errStr(e) }; }
  }

  // ---- return to Settings home so later scripts start clean ----
  try { await app.startActivity({ action: 'android.settings.SETTINGS' }); await sleep(1200); } catch (e) { R.reopenErr = errStr(e); }
  var sEnd = await snap(4);
  R.final = { pkg: sEnd.pkg, act: sEnd.act };

  fs.writeFileSync(OUT, JSON.stringify(R, null, 2), 'utf8');
})();