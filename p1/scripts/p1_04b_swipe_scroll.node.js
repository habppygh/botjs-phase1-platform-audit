/**
 * Phase 1 pre-task - 04b (Task A real action): scroll verification on Settings list
 * Uses FULL text list before/after to detect real scrolling (04 only compared first 20 texts).
 * Tests: swipe(), scrollForward(), scrollBackward(), performGesture()
 * result -> /storage/emulated/0/botjs/p1/out/p1_04b_swipe_scroll.result.json
 */
'use strict';
var fs = require('fs');
var OUT = '/storage/emulated/0/botjs/p1/out/p1_04b_swipe_scroll.result.json';
var R = { test: 'p1_04b_swipe_scroll', time: new Date().toISOString() };

function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
function errStr(e) { return String((e && e.message) || e); }

(async function () {
  var acc = require('accessibility');
  var app = require('app');

  async function texts() {
    var t = await acc.select({ text: /\S/ }).all();
    return t.map(function (x) { return x.text; });
  }
  function diff(a, b) {
    var added = b.filter(function (x) { return a.indexOf(x) < 0; });
    var removed = a.filter(function (x) { return b.indexOf(x) < 0; });
    return { added: added.slice(0, 12), removed: removed.slice(0, 12), changed: added.length + removed.length > 0 };
  }

  try { await app.startActivity({ action: 'android.settings.SETTINGS' }); } catch (e) { R.startErr = errStr(e); }
  await sleep(1600);
  var t0 = await texts();
  R.t0 = { count: t0.length, texts: t0 };

  // --- swipe up ---
  try { var r = await acc.swipe(360, 1050, 360, 300, 500); R.swipeUp = { ret: r }; } catch (e) { R.swipeUp = { error: errStr(e) }; }
  await sleep(1000);
  var t1 = await texts();
  R.t1 = { count: t1.length, texts: t1 };
  R.swipeUpDiff = diff(t0, t1);

  // --- swipe back down ---
  try { var r2 = await acc.swipe(360, 300, 360, 1050, 500); R.swipeDown = { ret: r2 }; } catch (e) { R.swipeDown = { error: errStr(e) }; }
  await sleep(1000);
  var t2 = await texts();
  R.t2 = { count: t2.length, texts: t2 };
  R.swipeDownDiff = diff(t0, t2);

  // --- scrollForward() ---
  try { var r3 = await acc.scrollForward(); R.scrollForward = { ret: r3 }; } catch (e) { R.scrollForward = { error: errStr(e) }; }
  await sleep(1000);
  var t3 = await texts();
  R.t3 = { count: t3.length, texts: t3 };
  R.scrollForwardDiff = diff(t0, t3);

  // --- scrollBackward() ---
  try { var r4 = await acc.scrollBackward(); R.scrollBackward = { ret: r4 }; } catch (e) { R.scrollBackward = { error: errStr(e) }; }
  await sleep(1000);
  var t4 = await texts();
  R.t4 = { count: t4.length, texts: t4 };
  R.scrollBackwardDiff = diff(t0, t4);

  // --- performGesture(points, duration, delay) ---
  try {
    var r5 = await acc.performGesture([{ x: 360, y: 1050 }, { x: 360, y: 300 }], 500, 0);
    R.performGesture = { ret: r5 };
  } catch (e) { R.performGesture = { error: errStr(e) }; }
  await sleep(1000);
  var t5 = await texts();
  R.t5 = { count: t5.length, texts: t5 };
  R.performGestureDiff = diff(t0, t5);

  try { var r6 = await acc.swipe(360, 300, 360, 1050, 500); R.restore = { ret: r6 }; } catch (e) { R.restoreErr = errStr(e); }

  fs.writeFileSync(OUT, JSON.stringify(R, null, 2), 'utf8');
})();