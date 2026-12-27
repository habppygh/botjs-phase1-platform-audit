/**
 * Phase 1 pre-task - 05 (Task C): shell module privilege & screenshot route via shell
 * Tests: checkAccess('root'/'adb'), isRootAvailable(), exec default sh (app uid), exec root (su), screencap via shell.
 * SAFE: does not call media_projection.requestScreenCapture / accessibility.takeScreenshot.
 * result -> /storage/emulated/0/botjs/p1/out/p1_05_shell.result.json
 */
'use strict';
var fs = require('fs');
var OUT = '/storage/emulated/0/botjs/p1/out/p1_05_shell.result.json';
var R = { test: 'p1_05_shell', time: new Date().toISOString() };

function errStr(e) { return String((e && e.message) || e); }
function withTimeout(p, ms, label) {
  return Promise.race([
    Promise.resolve(p).then(function (v) { return { ok: true, value: v }; }, function (e) { return { ok: false, error: errStr(e) }; }),
    new Promise(function (res) { setTimeout(function () { res({ ok: false, timeout: true, label: label }); }, ms); })
  ]);
}
function res(r) { return r ? { code: r.code, stdout: String(r.stdout || '').slice(0, 400), stderr: String(r.stderr || '').slice(0, 400) } : r; }

(async function () {
  var shell = require('shell');
  var image = require('image');

  R.exports = {};
  Object.keys(shell).forEach(function (k) { R.exports[k] = (typeof shell[k] === 'function') ? 'function len=' + shell[k].length : typeof shell[k]; });
  try { R.defaultOptions = shell.getDefaultShellOptions(); } catch (e) { R.defaultOptionsErr = errStr(e); }

  // ---- privilege checks ----
  R.checkAccess = {};
  for (var i = 0; i < 2; i++) {
    var t = i === 0 ? 'root' : 'adb';
    var r = await withTimeout(shell.checkAccess(t), 8000, 'checkAccess ' + t);
    R.checkAccess[t] = r.timeout ? 'TIMEOUT' : (r.ok ? r.value : 'ERR ' + r.error);
  }
  var rr = await withTimeout(shell.isRootAvailable(), 8000, 'isRootAvailable');
  R.isRootAvailable = rr.timeout ? 'TIMEOUT' : (rr.ok ? rr.value : 'ERR ' + rr.error);

  // ---- default sh (app uid) ----
  var e1 = await withTimeout(shell.exec('id'), 8000, 'exec sh id');
  R.execDefault = e1.timeout ? 'TIMEOUT' : (e1.ok ? res(e1.value) : 'ERR ' + e1.error);

  // ---- non-root screencap (as app uid) ----
  var shotSh = '/storage/emulated/0/botjs/p1/out/shot_sh_shell.png';
  var e2 = await withTimeout(shell.exec('screencap -p ' + shotSh), 10000, 'exec sh screencap');
  R.screencapAsApp = e2.timeout ? 'TIMEOUT' : (e2.ok ? res(e2.value) : 'ERR ' + e2.error);
  try { R.screencapAsAppFile = fs.existsSync(shotSh) ? { size: fs.statSync(shotSh).size } : 'NO FILE'; } catch (e) { R.screencapAsAppErr = errStr(e); }

  // ---- root sh (su) ----
  var e3 = await withTimeout(shell.exec('id', { root: true }), 10000, 'exec su id');
  R.execRoot = e3.timeout ? 'TIMEOUT' : (e3.ok ? res(e3.value) : 'ERR ' + e3.error);
  var rootOk = !e3.timeout && e3.ok && e3.value && e3.value.code === 0 && /uid=0/.test(String(e3.value.stdout || ''));

  if (rootOk) {
    var shotRoot = '/storage/emulated/0/botjs/p1/out/shot_root_shell.png';
    var e4 = await withTimeout(shell.exec('screencap -p ' + shotRoot, { root: true }), 15000, 'su screencap');
    R.screencapAsRoot = e4.timeout ? 'TIMEOUT' : (e4.ok ? res(e4.value) : 'ERR ' + e4.error);
    try {
      var st = fs.statSync(shotRoot);
      var im = image.readImageSync(shotRoot);
      R.screencapRootFile = { size: st.size, width: im.width, height: im.height };
    } catch (e) { R.screencapRootVerifyErr = errStr(e); }
    // root input test (harmless KEYCODE_NONE? use 'input --help' instead to avoid side effect)
    var e5 = await withTimeout(shell.exec('input --help', { root: true }), 8000, 'su input help');
    R.rootInputHelp = e5.timeout ? 'TIMEOUT' : (e5.ok ? { code: e5.value.code, head: String(e5.value.stdout || '').slice(0, 160) } : 'ERR ' + e5.error);
  }

  fs.writeFileSync(OUT, JSON.stringify(R, null, 2), 'utf8');
})();