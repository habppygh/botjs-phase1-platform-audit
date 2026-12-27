/**
 * Phase 1 pre-task - 08 (Task D): Node.js filesystem / relative require / module naming rules
 * result -> /storage/emulated/0/botjs/p1/out/p1_08_fs.result.json
 */
'use strict';
var fs = require('fs');
var path = require('path');
var OUT = '/storage/emulated/0/botjs/p1/out/p1_08_fs.result.json';
var R = { test: 'p1_08_fs', time: new Date().toISOString() };

function errStr(e) { return String((e && e.message) || e); }
function T(name, fn) {
  try { R[name] = { ok: true, v: fn() }; } catch (e) { R[name] = { ok: false, err: errStr(e) }; }
}

R.dirname = __dirname;
R.filename = __filename;
R.cwd = process.cwd();
R.argv = process.argv;
R.execArgv = process.execArgv;
R.version = process.version;
R.mainModuleIsThis = (require.main === module);
R.scriptDirAbs = path.resolve(__dirname);

// ---------- require resolution ----------
T('req_helper_noext', function () { return require('./lib/helper'); });
T('req_helper_ext', function () { return require('./lib/helper.js'); });
T('req_helper_node_suffix', function () { return require('./lib/helper2.node.js'); });
T('req_json', function () { return require('./lib/data.json'); });
T('req_deep_parent_relative', function () { return require('./lib/sub/deep'); });
T('req_dir_index', function () { return require('./lib/indexdir'); });
T('req_abs_path', function () { return require(path.join(__dirname, 'lib', 'helper.js')); });

// ---------- fs & path ----------
var base = '/storage/emulated/0/botjs/p1/out/fs_test';
T('fs_mkdirSync_recursive', function () { fs.mkdirSync(base + '/a/b', { recursive: true }); return fs.existsSync(base + '/a/b'); });
T('fs_writeFileSync', function () { fs.writeFileSync(base + '/a/b/t.txt', 'line1\n', 'utf8'); return fs.statSync(base + '/a/b/t.txt').size; });
T('fs_appendFileSync', function () { fs.appendFileSync(base + '/a/b/t.txt', 'line2', 'utf8'); return fs.readFileSync(base + '/a/b/t.txt', 'utf8'); });
T('fs_readFileSync_buffer', function () { var b = fs.readFileSync(base + '/a/b/t.txt'); return { isBuffer: Buffer.isBuffer(b), bytes: b.length }; });
T('fs_exists_stat_isdir', function () { return { exists: fs.existsSync(base + '/a'), isDir: fs.statSync(base + '/a').isDirectory(), isFile: fs.statSync(base + '/a/b/t.txt').isFile() }; });
T('fs_readdirSync', function () { return fs.readdirSync(base + '/a'); });
T('fs_renameSync', function () { fs.renameSync(base + '/a/b/t.txt', base + '/a/b/t2.txt'); return fs.existsSync(base + '/a/b/t2.txt'); });
T('fs_copyFileSync', function () { fs.copyFileSync(base + '/a/b/t2.txt', base + '/a/b/t3.txt'); return fs.readFileSync(base + '/a/b/t3.txt', 'utf8'); });
T('fs_unlinkSync', function () { fs.unlinkSync(base + '/a/b/t3.txt'); return fs.existsSync(base + '/a/b/t3.txt'); });
T('fs_promises_type', function () { return typeof require('fs/promises').writeFile; });
T('path_join', function () { return path.join('/a', 'b', '..', 'c', 'd.txt'); });
T('path_resolve_rel', function () { return path.resolve('rel', 'x.txt'); });
T('path_dirname_basename_extname', function () { return [path.dirname(__filename), path.basename(__filename), path.extname(__filename)]; });
T('path_sep', function () { return path.sep; });

// ---------- module naming: does a plain .js module load inside node entry? (already via lib/helper.js) ----------
// ---------- does a plain .js entry run via engines.run_file -> rhino (Phase 0), and does requiring a non-existent module throw? ----------
T('req_missing_error', function () { try { require('./lib/not_exists'); return 'no-throw'; } catch (e) { return e.code + ': ' + e.message.split('\n')[0]; } });

fs.writeFileSync(OUT, JSON.stringify(R, null, 2), 'utf8');