/**
 * Phase 1 pre-task round 2 - 10b: nextEvent / nextEventOrNull with correct snake_case event names
 * result -> /storage/emulated/0/botjs/p1/out/p1_10b_events.result.json
 */
'use strict';
var fs = require('fs');
var OUT = '/storage/emulated/0/botjs/p1/out/p1_10b_events.result.json';
var R = { test: 'p1_10b_events', time: new Date().toISOString() };
function errStr(e) { return String((e && e.message) || e); }
function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
(async function () {
  var acc = require('accessibility');
  function st() { return { pkg: acc.currentPackage(), act: acc.currentActivity() }; }
  try {
    R.before = st();
    // negative: timeout -> null
    try {
      var t0 = Date.now();
      var nv = await acc.nextEventOrNull('view_long_clicked', { timeout: 300 });
      R.neg = { value: (nv === null ? 'null' : typeof nv), ms: Date.now() - t0 };
    } catch (e) { R.neg_err = errStr(e); }

    // positive: listen window_state_changed, then press home (Settings -> launcher)
    try {
      var p = acc.nextEvent('window_state_changed', { timeout: 5000 });
      await sleep(250);
      var t1 = Date.now();
      var rh = await acc.home();
      var ev = await p;
      R.pos = {
        homeRet: rh,
        resolved: true,
        ms: Date.now() - t1,
        type: typeof ev,
        getEventType_type: ev && typeof ev.getEventType,
        string: String(ev).substring(0, 240)
      };
      await sleep(400);
      R.afterEvent = st();
    } catch (e) { R.pos_err = errStr(e); }

    // positive 2: nextEvent('window_content_changed') then open quick settings
    try {
      var p2 = acc.nextEvent('window_content_changed', { timeout: 5000 });
      await sleep(250);
      var t2 = Date.now();
      var rq = await acc.openQuickSettings();
      var ev2 = await p2;
      R.pos2 = { openQuickSettingsRet: rq, resolved: true, ms: Date.now() - t2, string: String(ev2).substring(0, 160) };
      await sleep(300);
      await acc.back();
      await sleep(300);
    } catch (e) { R.pos2_err = errStr(e); }

    // cleanup: back to launcher home
    try { await acc.home(); await sleep(300); } catch (e) {}
  } catch (e) { R.fatal = errStr(e); }
  R.final = st();
  fs.writeFileSync(OUT, JSON.stringify(R, null, 2), 'utf8');
})();