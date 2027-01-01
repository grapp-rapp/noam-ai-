import assert from 'node:assert/strict';
import {fastEdit} from './patch-code.mjs';

const html = `<!doctype html><html><head>
  <!-- <title>Draft</title> -->
  <title>Sky Run</title><style>
   /* body{background:green} */
   body {margin:0; background: #123456 ; color: white}
   canvas{display:block}
   button{color: white;}
  </style></head>
  <body><button id="go">Start</button>
  <script>
    // let lives = 30;
    const fake='let lives=40; <button>Start</button>';
    let lives = 3; const targetScore=10;
    let score = 0;
    if(score>=targetScore){finish()}
  </script></body></html>`;
for(const [brief,from,to] of [
  ['Change the background to navy','#123456','navy'],
  ['Please make the body background color #abc.','#123456','#abc'],
  ['Set text color from white to pink','color: white}', 'color: pink}'],
  ['Rename the game to Moon Run','Sky Run','Moon Run'],
  ['Call it "Salt & Sky"','Sky Run','Salt &amp; Sky'],
  ['Replace "Start" with "Play"','>Start</button>', '>Play</button>'],
  ['Set lives to 5','lives = 3;', 'lives = 5;'],
  ['Change target score from 10 to 20','targetScore=10;', 'targetScore=20;'],
  ['Change score to 15','score = 0;', 'score = 15;']
]) {
  const result=fastEdit(html,brief);
  assert.equal(result?.html,html.replace(from,to),brief);
  assert.ok(result.summary);
}
for(const brief of [
  'Set lives to 3','make it harder','change gravity to 5','change lives from 4 to 7',
  'change score to 10 and add a boss','change background to url(evil)',
  'make background invalid','set background from red to navy','change 10 to 20',
  'rename the game to Bravo and add a boss','call it <script>alert(1)</script>',
  'replace "Start" with "<img src=x>"','change canvas background to navy',
  'set score to 0003', 'set lives to 1.5','set lives to -2','set score to 1e9'
]) assert.equal(fastEdit(html,brief),null,brief);
for(const [doc,brief] of [
  [html+'<button>Start</button>', 'replace "Start" with "Go"'],
  [html+'<script>let lives=5;</script>', 'set lives to 4'],
  [html+'<title>Second title</title>', 'call it Space'],
  [html+'<style>canvas{background-color:red}</style>', 'set background to blue'],
  ['<script>const msg="let lives=7;"</script>', 'set lives to 4'],
  ['<script>let lives=7+2;</script>', 'set lives to 4'],
  ['<script>let lives=7.3;</script>', 'set lives to 4'],
  ['<script>let lives=7e5;</script>', 'set lives to 4'],
  ['<script>let lives=target;</script>', 'set lives to 4'],
  ['<script>let lives=3; function reset(){lives=3;}</script>', 'set lives to 4'],
  ['<script>let pattern=/let lives=3;/;</script>', 'set lives to 4'],
  ['<script>var s="<title>Sky Run</title>"</script>', 'call it Moon Run'],
  ['<!-- <title>Sky Run</title> -->', 'call it Moon Run'],
  ['<style>canvas{background:red;background-color:green}</style>', 'change background to blue']
]) assert.equal(fastEdit(doc,brief),null,brief);
assert.equal(fastEdit('<style>body{background:lime}canvas{background:#333}</style>', 'change the canvas background to #112233')?.html,'<style>body{background:lime}canvas{background:#112233}</style>');
console.log('PASS targeted local edits only for unambiguous literals, undo-safe output, no injected markup');
