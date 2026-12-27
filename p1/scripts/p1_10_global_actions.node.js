/**
 * Phase 1 pre-task round 2 - 10: remaining performGlobalAction variants + nextEvent / nextEventOrNull
 * result -> /storage/emulated/0/botjs/p1/out/p1_10_global_actions.result.json
 */
'use strict';
var fs = require('fs');
var OUT = '/storage/emulated/0/botjs/p1/out/p1_10_global_actions.result.json';
var R = { test: 'p1_10_global_actions', time: new Date().toISOString(), actions: [] };
function errStr(e) { return String((e && e.message) || e); }
function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
async function snap(acc) {
  var texts = [];
  try {
    var all = await acc.select({ className: 'android.widget.TextView' }).all();
    texts = all.slice(0, 8).map(function (o) { return o.text; }).filter(Boolean);
  } catch (e) { texts = ['ERR ' + errStr(e)]; }
  return { pkg: acc.currentPackage(), act: acc.currentActivity(), texts: texts };
}
(async function () {
  var acc;
  try { acc = require('accessibility'); } catch (e) { R.fatal = 'require accessibility: ' + errStr(e); fs.writeFileSync(OUT, JSON.stringify(R, null, 2), 'utf8'); return; }

  R.before = await snap(acc);

  // ---- performGlobalAction variants ----
  var actions = ['toggleRecents', 'openNotifications', 'openQuickSettings', 'showLauncherAllApps', 'togglePowerDialog', 'toggleSplitScreen'];
  for (var i = 0; i < actions.length; i++) {
    var name = actions[i];
    var item = { name: name };
    try {
      var t0 = Date.now();
      var ret = await acc[name]();
      item.ret = ret;
      item.ms = Date.now() - t0;
      await sleep(700);
      item.after = await snap(acc);
      // try to recover to the starting page with back (up to 2 times)
      for (var k = 0; k < 2; k++) {
        var cur = acc.currentActivity();
        if (cur && /SettingsHomepageActivity/.test(cur)) break;
        try { await acc.back(); } catch (e2) { item.backErr = errStr(e2); }
        await sleep(500);
      }
      item.afterBack = await snap(acc);
    } catch (e) { item.err = errStr(e); }
    R.actions.push(item);
  }

  // ---- misc global functions ----
  R.misc = {};
  var miscNames = ['sendKeyCodeHeadsethook', 'triggerAccessibilityButton', 'triggerAccessibilityShortcut'];
  for (var m = 0; m < miscNames.length; m++) {
    var mn = miscNames[m];
    try {
      var t1 = Date.now();
      var rm = await acc[mn]();
      R.misc[mn] = { ret: rm, ms: Date.now() - t1 };
    } catch (e) { R.misc[mn] = { err: errStr(e) }; }
    await sleep(300);
  }
  R.misc.after = await snap(acc);

  // ---- nextEventOrNull negative (timeout -> null) ----
  try {
    var t2 = Date.now();
    var nv = await acc.nextEventOrNull('viewlongclicked', { timeout: 300 });
    R.nextEventOrNull_timeout = { value: (nv === null ? 'null' : typeof nv), ms: Date.now() - t2 };
  } catch (e) { R.nextEventOrNull_timeout_err = errStr(e); }

  // ---- nextEvent positive: listen 'windowstatechanged', then press home ----
  try {
    var p = acc.nextEvent('windowstatechanged', { timeout: 5000 });
    await sleep(200);
    var t3 = Date.now();
    await acc.home();
    var ev = await p;
    R.nextEvent_positive = {
      resolved: true,
      ms: Date.now() - t3,
      type: typeof ev,
      getEventType_type: ev && typeof ev.getEventType,
      value: String(ev).substring(0, 200)
    };
    await sleep(500);
    R.afterNextEvent = await snap(acc);
    await acc.back();
    await sleep(500);
  } catch (e) { R.nextEvent_positive_err = errStr(e); }

  R.final = await snap(acc);
  fs.writeFileSync(OUT, JSON.stringify(R, null, 2), 'utf8');
})();