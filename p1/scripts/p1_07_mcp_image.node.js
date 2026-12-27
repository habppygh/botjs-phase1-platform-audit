/**
 * Phase 1 pre-task - 07 (Task C): can an MCP-captured screenshot be handed to a Node script?
 * Pipeline: MCP screen op=capture -> PC saves jpg -> adb push -> Node image.readImageSync + findColor/detectsColor.
 * result -> /storage/emulated/0/botjs/p1/out/p1_07_mcp_image.result.json
 */
'use strict';
var fs = require('fs');
var OUT = '/storage/emulated/0/botjs/p1/out/p1_07_mcp_image.result.json';
var IMG = '/storage/emulated/0/botjs/p1/out/mcp_shot.jpg';
var R = { test: 'p1_07_mcp_image', time: new Date().toISOString(), file: IMG };

try {
  var st = fs.statSync(IMG);
  R.bytes = st.size;
  var image = require('image');
  var t0 = Date.now();
  var img = image.readImageSync(IMG);
  R.read_ms = Date.now() - t0;
  R.width = img.width;
  R.height = img.height;

  // sample a pixel at center + try findColor with that color object
  var px = img.pixel(Math.floor(img.width / 2), Math.floor(img.height / 2));
  R.centerPixel = { type: px && px.constructor && px.constructor.name, value: px && px.value };
  var t1 = Date.now();
  var loc = image.findColorSync(img, px, { threshold: 16 });
  R.findColor_ms = Date.now() - t1;
  R.findColor = loc ? { x: loc.x, y: loc.y } : null;
  R.detectsCenter = image.detectsColor(img, px, Math.floor(img.width / 2), Math.floor(img.height / 2), { threshold: 16 });

  // also: does img have toPng/ toBase64? record quick pixel row sample (5 pixels)
  R.samples = [];
  for (var i = 0; i < 5; i++) {
    var q = img.pixel(Math.floor(img.width * (0.1 + i * 0.2)), Math.floor(img.height * 0.9));
    R.samples.push(q ? q.value : null);
  }
} catch (e) {
  R.error = String((e && e.message) || e);
}
fs.writeFileSync(OUT, JSON.stringify(R, null, 2), 'utf8');