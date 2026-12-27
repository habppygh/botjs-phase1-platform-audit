/**
 * Phase 1 pre-task - 04c (Task A real action): scroll verification on a LONG scrollable list
 * Target: Android Settings -> Apps (android.settings.APPLICATION_SETTINGS) - read-only viewing, no toggle changed.
 * Compare visible texts before/after swipe & scrollForward/scrollBackward.
 * result -> /storage/emulated/0/botjs/p1/out/p1_04c_scroll_apps.result.json
 */
'use strict';
var fs = require('fs');
var OUT = '/storage/emulated/0/botjs/p1/out/p1_04c_scroll_apps.result.json';
var R = { test: 'p1_04c_scroll_apps', time: new Date().toISOString() };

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
    return { added: added.slice(0, 10), removed: removed.slice(0, 10), changed: added.length + removed.length > 0 };
  }

  try { await app.startActivity({ action: 'android.settings.APPLICATION_SETTINGS' }); } catch (e) { R.startErr = errStr(e); }
  await sleep(2000);
  R.page = { pkg: acc.currentPackage(), act: acc.currentActivity() };
  var t0 = await texts();
  R.t0 = { count: t0.length, texts: t0.slice(0, 30) };

  // swipe up
  try { R.swipeUp = { ret: await acc.swipe(360, 1050, 360, 300, 500) }; } catch (e) { R.swipeUp = { error: errStr(e) }; }
  await sleep(1200);
  var t1 = await texts();
  R.t1 = { count: t1.length, texts: t1.slice(0, 30) };
  R.swipeUpDiff = diff(t0, t1);

  // swipe down
  try { R.swipeDown = { ret: await acc.swipe(360, 300, 360, 1050, 500) }; } catch (e) { R.swipeDown = { error: errStr(e) }; }
  await sleep(1200);
  var t2 = await texts();
  R.t2 = { count: t2.length, texts: t2.slice(0, 30) };
  R.swipeDownDiff = diff(t0, t2);

  // scrollForward (scrollable view)
  try { R.scrollForward = { ret: await acc.scrollForward() }; } catch (e) { R.scrollForward = { error: errStr(e) }; }
  await sleep(1200);
  var t3 = await texts();
  R.t3 = { count: t3.length, texts: t3.slice(0, 30) };
  R.scrollForwardDiff = diff(t2, t3);

  // scrollBackward
  try { R.scrollBackward = { ret: await acc.scrollBackward() }; } catch (e) { R.scrollBackward = { error: errStr(e) }; }
  await sleep(1200);
  var t4 = await texts();
  R.t4 = { count: t4.length, texts: t4.slice(0, 30) };
  R.scrollBackwardDiff = diff(t2, t4);

  // back to Settings home, leave clean
  try { await acc.back(); await sleep(900); } catch (e) {}
  try { await app.startActivity({ action: 'android.settings.SETTINGS' }); await sleep(1000); } catch (e) {}
  R.final = { pkg: acc.currentPackage(), act: acc.currentActivity() };

  fs.writeFileSync(OUT, JSON.stringify(R, null, 2), 'utf8');
})();