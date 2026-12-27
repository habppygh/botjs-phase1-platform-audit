/**
 * Phase 1 pre-task round 2 - 11b: lockScreen() verification (dump power/keyguard state, then wake+unlock)
 * result -> /storage/emulated/0/botjs/p1/out/p1_11b_keyguard_check.result.json
 */
'use strict';
var fs = require('fs');
var OUT = '/storage/emulated/0/botjs/p1/out/p1_11b_keyguard_check.result.json';
var R = { test: 'p1_11b_keyguard_check', time: new Date().toISOString() };
function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
(async function () {
  var acc = require('accessibility');
  var shell = require('shell');
  function dump(label) {
    try {
      var r = shell.exec("dumpsys window | grep -E 'mCurrentFocus|isStatusBarKeyguard|mShowingLockscreen' ; dumpsys power | grep -E 'mWakefulness='", {});
      var s = (r.stdout || r.output || '') + '';
      R[label] = { code: r.code, out: s.trim().replace(/\s+/g, ' ').substring(0, 500), rawKeys: Object.keys(r) };
    } catch (e) { R[label] = { err: String(e && e.message || e) }; }
  }
  try {
    R.pkgBefore = acc.currentPackage();
    dump('before');
    var ret = await acc.lockScreen();
    R.lockRet = ret;
    await sleep(1200);
    dump('afterLock');
    R.pkgAfterLock = acc.currentPackage();
    R.actAfterLock = acc.currentActivity();
    // wake + unlock
    var w = shell.exec('input keyevent KEYCODE_WAKEUP', {});
    R.wake = { code: w.code };
    await sleep(800);
    dump('afterWake');
    var sw = shell.exec('input swipe 360 1150 360 300 250', {});
    R.swipe = { code: sw.code };
    await sleep(900);
    dump('afterSwipe');
    R.pkgAfter = acc.currentPackage();
    R.actAfter = acc.currentActivity();
  } catch (e) { R.fatal = String(e && e.message || e); }
  fs.writeFileSync(OUT, JSON.stringify(R, null, 2), 'utf8');
})();