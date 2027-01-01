import assert from 'node:assert/strict';
import {validPath,validateFiles,bundleFiles} from './project-files.mjs';
for (const name of ['index.html','game.js','art/forest-day.css','lib/stuff.min.js','data/model.json','README.md','scenes/1.csv','shaders/pixel.vert']) {
  assert.equal(validPath(name), true, name);
}
for (const name of [null,'','.', 'a/../bad.js','a/./bad.js','../outside.js','C:\\folder.js','file:///abc.js','/foo.js','//bad.com/styles.css',
    'my file.html','package.json','node_modules/b.js','API/key.js','vercel.json','deno.json','sub/middleware.js','config.js','Foo.config.mjs','src/now.json',
    'bad.exe','javascript:a.js','bad?.js', 'x+.css','%2e%2e/init.js','README.md\0','file.js\n','__proto__/bad.js','CON.js','Lpt1/hello.js','a./z.css','a//b.js','foo/.git/test.js']) {
  assert.equal(validPath(name), false, String(name));
}
const index = {'index.html':'<h1>hello</h1>'};
assert.throws(() => validateFiles({}));
assert.throws(() => validateFiles({...index,'bad.js':3}));
assert.throws(() => validateFiles({...index,'bad.js':'x\0y'}));
assert.throws(() => validateFiles({...index,'Game.js':'','game.JS':''}));
assert.throws(() => validateFiles({...index,'game.js/a.js':'','game.js':''}));
assert.throws(() => validateFiles({...index,'Game.js':'','game.js/b.js':''}));
assert.throws(() => validateFiles({...index,'game.js':'g'.repeat(1000000)}));
assert.throws(() => validateFiles({...index,...Object.fromEntries(Array.from({length:96},(_,i)=>[i+'.js','']))}));
assert.equal(validateFiles({'index.html':'X'.repeat(1000000)})['index.html'].length,1000000);
assert.deepEqual(validateFiles(Object.assign(Object.create(null),index)),index);
assert.equal(bundleFiles(index), index['index.html']);
const entry = {'index.html':`<!doctype html><html><head>
  <!-- <link rel=stylesheet href="missing.css"> -->
  <link href="./src/theme.css" rel='stylesheet'>
  <script DEFER src="game.js?v=16"></script>
</head><body>
  <div title="> <script src='missing.js'>"></div>
  <textarea><link href='missing.css' rel='stylesheet'></textarea>
  <script>const s='<script src="missing.js">';</script>
  <SCRIPT data-src="missing.js" SRC = src/assets.js></SCRIPT>
  <script src='./src/input.js'></script></body></html>`,
  'game.js':'start();',
  'src/input.js':"let raw='</script><script>literal';",
  'src/theme.css':'main { color: cyan } /* </STYLE> */',
  'src/assets.js':'const text = "$1 $&";'};
const html = bundleFiles(entry);
assert.match(html,/<style>\s*main/);
assert.ok(html.includes("<\\/script><script>literal"));
assert.ok(html.includes("<\\/STYLE>"));
assert.ok(html.indexOf('const text = "$1 $&";') < html.indexOf('let raw'));
assert.ok(html.indexOf('let raw') < html.indexOf('start()'));
assert.ok(html.indexOf('start()') < html.indexOf('</body>'));
assert.match(entry['index.html'], /src="game.js/);
const inert = bundleFiles({...entry, 'index.html':'<script type="text/plain" src="game.js"></script><link href="src/theme.css" rel="stylesheet" media="screen">'});
assert.match(inert, /<script type="text\/plain">/);
assert.match(inert, /<style media="screen">/);
for (const bad of ['<script src="../bad.js"></script>','<script src="https://external.invalid/bad.js"></script>',
    '<link rel="stylesheet" href="/x.css">','<script src="missing.js"></script>','<script src="src/theme.css"></script>']) {
  assert.throws(() => bundleFiles({...entry,'index.html':bad}));
}
assert.throws(() => bundleFiles({'index.html':'<script src="large.js"></script>'.repeat(5),'large.js':' '.repeat(235000)}));
console.log('PASS portable project paths, size limits, deferred scripts, local CSS and JS, escaped literals and missing dependencies');
