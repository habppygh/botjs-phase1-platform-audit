/**
 * Phase 1 pre-task round 2 - 11d: lockScreen() verification using root shell for dumpsys + wake/unlock
 * result -> /storage/emulated/0/botjs/p1/out/p1_11d_keyguard_root.result.json
 */
'use strict';
var fs = require('fs');
var OUT = '/storage/emulated/0/botjs/p1/out/p1_11d_keyguard_root.result.json';
var R = { test: 'p1_11d_keyguard_root', time: new Date().toISOString() };
function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
(async function () {
  var acc = require('accessibility');
  var shell = require('shell');
  async function dump(label) {
    try {
      var r = await shell.exec("dumpsys power | grep -E 'mWakefulness=' ; dumpsys window | grep -i -E 'mDreamingLockscreen|showingLockscreen|isStatusBarKeyguard|mCurrentFocus' | head -5", { root: true });
      R[label] = { code: r.code, out: String(r.stdout || '').trim().replace(/\s+/g, ' ').substring(0, 600) };
    } catch (e) { R[label] = { err: String(e && e.message || e) }; }
  }
  try {
    R.pkgBefore = acc.currentPackage();
    await dump('before');
    var ret = await acc.lockScreen();
    R.lockRet = ret;
    await sleep(1500);
    await dump('afterLock');
    R.pkgAfterLock = acc.currentPackage();
    var w = await shell.exec('input keyevent KEYCODE_WAKEUP', { root: true });
    R.wake = { code: w.code };
    await sleep(800);
    await dump('afterWake');
    var sw = await shell.exec('input swipe 360 1150 360 300 250', { root: true });
    R.swipe = { code: sw.code };
    await sleep(1000);
    await dump('afterSwipe');
    R.pkgAfter = acc.currentPackage();
    R.actAfter = acc.currentActivity();
  } catch (e) { R.fatal = String(e && e.message || e); }
  fs.writeFileSync(OUT, JSON.stringify(R, null, 2), 'utf8');
})();