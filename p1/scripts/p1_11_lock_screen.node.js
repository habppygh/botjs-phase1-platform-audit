/**
 * Phase 1 pre-task round 2 - 11: lockScreen() real test + self-unlock via shell
 * result -> /storage/emulated/0/botjs/p1/out/p1_11_lock_screen.result.json
 */
'use strict';
var fs = require('fs');
var OUT = '/storage/emulated/0/botjs/p1/out/p1_11_lock_screen.result.json';
var R = { test: 'p1_11_lock_screen', time: new Date().toISOString() };
function errStr(e) { return String((e && e.message) || e); }
function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
(async function () {
  var acc = require('accessibility');
  var shell = require('shell');
  function wake() {
    try {
      var r = shell.exec("dumpsys power | grep -E 'mWakefulness|mScreenOn'", { root: true });
      return String(r.stdout || '').trim().replace(/\s+/g, ' ');
    } catch (e) { return 'ERR ' + errStr(e); }
  }
  R.before = { pkg: acc.currentPackage(), act: acc.currentActivity(), power: wake() };
  try {
    var t0 = Date.now();
    var ret = await acc.lockScreen();
    R.lockScreen = { ret: ret, ms: Date.now() - t0 };
  } catch (e) { R.lockScreen_err = errStr(e); }
  await sleep(1200);
  R.afterLock = { pkg: acc.currentPackage(), act: acc.currentActivity(), power: wake() };
  // wake + swipe up to unlock (MuMu has no secure lock by default)
  try {
    var t1 = Date.now();
    shell.exec('input keyevent KEYCODE_WAKEUP', { root: true });
    await sleep(700);
    R.afterWake = { power: wake(), ms: Date.now() - t1 };
    shell.exec('input swipe 360 1150 360 300 250', { root: true });
    await sleep(900);
    R.afterSwipe = { pkg: acc.currentPackage(), act: acc.currentActivity(), power: wake() };
    if (!/lawnchair|botjs|settings/.test(String(acc.currentPackage()))) {
      // try pressing menu/back once more
      shell.exec('input keyevent KEYCODE_MENU', { root: true });
      await sleep(600);
      R.afterMenu = { pkg: acc.currentPackage(), act: acc.currentActivity(), power: wake() };
    }
  } catch (e) { R.unlock_err = errStr(e); }
  R.final = { pkg: acc.currentPackage(), act: acc.currentActivity(), power: wake() };
  fs.writeFileSync(OUT, JSON.stringify(R, null, 2), 'utf8');
})();