import assert from 'node:assert/strict';
import {runs} from './project-runs.mjs';
import {outline,requestFunction,functionSource,fileSource,fileRequest,creatorAnswer} from './project-gen.mjs';
import {shellFiles} from './canvas-shell.mjs';
import {bundleFiles} from './project-files.mjs';
const plan=outline('Build a game called River Quest where I collect pearls by swimming.');
assert.equal(plan.title,'River Quest');
assert.equal(plan.explicit,false);
assert.equal(plan.steps.length,5);
assert.match(requestFunction(plan,plan.steps[2],{'src/startGame.js':'return {pearls:5}'}).raw,/pearls:5/);
assert.throws(()=>outline('Start: something\nStart: again\nDraw: test'));
assert.throws(()=>functionSource(requestFunction(plan,plan.steps[0]),'return 5;'));
assert.throws(()=>functionSource(requestFunction(plan,plan.steps[1]),'return ]\n}'));
assert.throws(()=>fileRequest('x.js',{},'edit'));
const req=fileRequest('x.js',{'x.js':'let x=1;'},'edit');
assert.equal(fileSource(req,'let x=2;'),'let x=2;\n');
assert.throws(()=>fileSource(req,'let x = ;'));
assert.match(creatorAnswer('who created you?'),/Noam Rapp/);
assert.equal(creatorAnswer('Who created JavaScript?'),null);
for(const [id,demo] of Object.entries(runs)){
 const p=outline(demo.brief);
 assert.equal(p.explicit,true);
 const files=shellFiles(p);
 files['brief.txt']=demo.brief;
 for(const [index,part] of p.steps.entries()){
  const request=requestFunction(p,part,files),output=demo.out[index];
  assert.equal(request.file,output.file);
  assert.ok(request.raw.endsWith(request.open));
  assert.ok(!request.raw.includes(output.text));
  files[part.file]=functionSource(request,output.text);
  assert.equal(files[part.file],request.open+output.text+'\n');
 }
 const html=bundleFiles(files);
 assert.ok(html.includes(p.title));
 assert.ok(!html.includes('src="src/'));
 assert.equal(Object.keys(files).length,id==='tiny'?12:13);
}
console.log('PASS new games, separate file prompts, exact model output, editing, creator and portable project bundles');
