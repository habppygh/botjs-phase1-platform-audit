/**
 * Phase 1 pre-task - 02 (Task A/B part1): accessibility + ui_selector + ui_object API surface
 * Read-only: no click / swipe / longClick / press / global action dispatched.
 * Only calls: currentPackage, currentActivity, select().firstOrNull(), rootOrNull(), windows,
 *             setText('') negative branch, performGestures([]) / performGesture([],1) for exception evidence.
 * result -> /storage/emulated/0/botjs/p1/out/p1_02_a11y_api.result.json
 */
'use strict';
var fs = require('fs');

var OUT = '/storage/emulated/0/botjs/p1/out/p1_02_a11y_api.result.json';
var R = { test: 'p1_02_a11y_api', time: new Date().toISOString(), exports: {}, notes: [] };

function errStr(e) { return String((e && e.message) || e); }
function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

(async function () {
  var acc = require('accessibility');
  var uiSel = require('ui_selector');
  var uiObj = require('ui_object');

  // ---- exports & arity ----
  Object.keys(acc).forEach(function (k) {
    var v = acc[k];
    R.exports[k] = (typeof v === 'function') ? ('function len=' + v.length) : (v === null ? 'null' : typeof v);
  });

  // ---- prototype methods ----
  R.UiSelector_proto = Object.getOwnPropertyNames(uiSel.UiSelector.prototype).filter(function (p) { return p !== 'constructor'; });
  R.UiSelector_static = Object.getOwnPropertyNames(uiSel.UiSelector).filter(function (p) { return ['length', 'name', 'prototype'].indexOf(p) < 0; });
  R.UiObject_proto = Object.getOwnPropertyNames(uiObj.UiObject.prototype).filter(function (p) { return p !== 'constructor'; });
  R.LazyUiObject_proto = Object.getOwnPropertyNames(require('lazy_ui_object').LazyUiObject.prototype).filter(function (p) { return p !== 'constructor'; });
  R.accInstance = { keys: Object.getOwnPropertyNames(Object.getPrototypeOf(acc.accessibility)).filter(function (p) { return p !== 'constructor'; }) };

  // ---- state read ----
  R.state = {};
  try { R.state.currentPackage_true = acc.currentPackage(); } catch (e) { R.state.currentPackage_err = errStr(e); }
  try { R.state.currentPackage_false = acc.currentPackage(false); } catch (e) { R.state.currentPackage_false_err = errStr(e); }
  try { R.state.currentActivity = acc.currentActivity(); } catch (e) { R.state.currentActivity_err = errStr(e); }
  try { R.state.accessibilityEnabled = acc.accessibility.enabled; } catch (e) { R.state.enabled_err = errStr(e); }

  // ---- select() returns UiSelector; query miss -> null (async Promise check) ----
  try {
    var sel = acc.select({ text: '__no_such_text_p1__' });
    R.select_isUiSelector = sel instanceof uiSel.UiSelector;
    var p = sel.firstOrNull();
    R.firstOrNull_isPromise = (p && typeof p.then === 'function');
    var t0 = Date.now();
    R.firstOrNull_miss = await p;
    R.firstOrNull_miss_ms = Date.now() - t0;
  } catch (e) { R.select_err = errStr(e); }

  // ---- root / windows ----
  try {
    var root = acc.accessibility.rootOrNull();
    if (root) {
      var b = root.boundsInScreen;
      R.root = {
        className: root.className, packageName: root.packageName, text: root.text, id: root.id, desc: root.desc,
        childCount: root.childCount, clickable: root.clickable, scrollable: root.scrollable,
        bounds: { left: b.left, top: b.top, right: b.right, bottom: b.bottom, width: b.width, height: b.height, cx: b.centerX, cy: b.centerY }
      };
    } else { R.root = null; }
  } catch (e) { R.root_err = errStr(e); }
  try {
    var ws = acc.accessibility.windows;
    R.windows_count = ws ? ws.length : ws;
    R.windows_sample = ws ? ws.slice(0, 5).map(function (w) {
      var bb = w.bounds;
      return { title: w.title, type: w.type, active: w.active, bounds: bb ? [bb.left, bb.top, bb.right, bb.bottom] : null, hasRoot: !!w.root };
    }) : null;
  } catch (e) { R.windows_err = errStr(e); }

  // ---- query capabilities (text exact / RegExp / id / editable) ----
  try {
    var allTexts = await acc.select({ text: /\S/ }).all();
    R.textNodes_count = allTexts.length;
    R.textNodes_sample = allTexts.slice(0, 12).map(function (o) { return o.text; });
  } catch (e) { R.query_text_regex_err = errStr(e); }

  try {
    var editables = await acc.select({ editable: true }).all();
    R.editable_count = editables.length;
    // negative/positive branch of setText / inputText
    if (editables.length === 0) {
      R.setText_noEditable = await acc.setText('x');
      R.inputText_noEditable = await acc.inputText('x');
      R.notes.push('no editable on current screen: setText/inputText return false branch exercised');
    }
  } catch (e) { R.editable_err = errStr(e); }

  // ---- exception paths (no dispatch happens) ----
  try { acc.performGestures([]); R.gesturesEmpty = 'no-throw'; } catch (e) { R.gesturesEmpty = errStr(e); }
  try { await acc.performGesture([], 100); R.gestureEmptyPoints = 'no-throw'; } catch (e) { R.gestureEmptyPoints = errStr(e); }
  try { var pg = acc.performGesture([], 100); R.gestureEmptyPoints_isPromise = (pg && typeof pg.then === 'function'); } catch (e) { R.gestureEmptyPoints_isPromise = 'sync-throw: ' + errStr(e); }
  try { R.click_src_head = String(acc.click).replace(/\s+/g, ' ').slice(0, 110); } catch (e) { R.click_src_err = errStr(e); }

  // ---- query by id / desc / className (Task B: by id, text, desc) ----
  try {
    var byId = await acc.select({ id: 'title' }).all();
    R.query_id_title_count = byId.length;
    R.query_id_title_sample = byId.slice(0, 3).map(function (o) { return { text: o.text, id: o.id }; });
  } catch (e) { R.query_id_err = errStr(e); }
  try {
    var byClass = await acc.select({ className: 'android.widget.TextView' }).all();
    R.query_class_textview_count = byClass.length;
  } catch (e) { R.query_class_err = errStr(e); }
  try {
    var byDesc = await acc.select({ desc: /.*/ }).all();
    R.query_desc_count = byDesc.length;
  } catch (e) { R.query_desc_err = errStr(e); }
  try {
    var byIdRegex = await acc.select({ id: /title/ }).all();
    R.query_id_regex_count = byIdRegex.length;
  } catch (e) { R.query_id_regex_err = errStr(e); }

  // ---- ui_selector where() function predicate supported? (source: typeof filter==='function') ----
  try {
    var cnt = await acc.select({}).where(function (o) { return o.clickable === true; }).all();
    R.clickable_nodes_count = cnt.length;
    R.notes.push('where(fn) predicate works: counted clickable nodes=' + cnt.length);
  } catch (e) { R.whereFn_err = errStr(e); }

  fs.writeFileSync(OUT, JSON.stringify(R, null, 2), 'utf8');
})();