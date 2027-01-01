import assert from 'node:assert/strict';
import {readFileSync as read} from 'node:fs';
import {parseStarter,compileStarter,extractHTML,buildPreview,makePrompt} from './engine.mjs';
let s=parseStarter('Create a neon racing game with three stages called Neon Circuit').spec;
assert.equal(s.genre,'racing');assert.equal(s.levels,3);assert.equal(s.title,'Neon Circuit');
let rev=parseStarter('make it harder and add two levels',s).spec;assert.equal(rev.difficulty,'hard');assert.equal(rev.levels,5);
let space=parseStarter('space combat with 2 waves').spec;assert.equal(space.genre,'space');
let dungeon=parseStarter('first-person icy dungeon with three levels').spec;assert.equal(dungeon.genre,'dungeon');assert.equal(dungeon.theme,'frost');
assert.ok(parseStarter('build a spreadsheet').clarification);
let h=compileStarter(read('starter-shell.txt','utf8'),read('starter-runtime.js','utf8'),s);assert.ok(h.includes('RFGame(RF_SPEC)'));assert.ok(!h.includes('__RF_RUNTIME__'));
assert.equal(extractHTML('Here:\n<html><script>1+1</script></html>\nGood'),'<html><script>1+1</script></html>');
assert.throws(()=>extractHTML('<html><script>not closed'));
assert.ok(buildPreview(h,'test').includes('Content-Security-Policy'));assert.ok(buildPreview(h,'test').includes('rfPreview'));
assert.throws(()=>makePrompt('fix it','a'.repeat(14000)));assert.equal(makePrompt('create','').length,2);
console.log('PASS: genres, follow-up changes, compilation, model source validation, preview injection, prompt context limit');

import {parseGamePlan,makeGamePlanPrompt} from './engine.mjs';
const plan=parseGamePlan('{"genre":"racing","title":"Vesper","theme":"desert","difficulty":"normal","levels":3,"seed":19}');
assert.equal(plan.title,'Vesper'); assert.throws(()=>parseGamePlan('{"genre":"bad"}')); assert.equal(makeGamePlanPrompt('new race',null).length,2);
console.log('PASS: validated real AI game plan compiler');

const {resolveGamePlan}=await import("./engine.mjs");
const repaired=resolveGamePlan('{ "genre":"forest","title":"Wild Path","theme":"desert","difficulty":"easy","levels":3 }',"Make a forest platform adventure with 3 levels called Wild Path");
assert.equal(repaired.spec.genre,"platform");assert.equal(repaired.spec.theme,"forest");assert.equal(repaired.spec.title,"Wild Path");assert.equal(repaired.source,"assisted");
assert.equal(resolveGamePlan("bad output","Make a racer").source,"instant");
console.log("PASS: repair incorrect AI game fields and disclose deterministic fallback");

const {reviewProgram}=await import('./engine.mjs');
assert.deepEqual(reviewProgram('<script>score++;reset()</script>', 'Restart the game, win after 5 clicks'),['the end condition']);
assert.deepEqual(reviewProgram('<script>if(score>=5)win()</script>', 'win after 5 clicks'),[]);
assert.deepEqual(reviewProgram('<body>Static</body>','make a counter'),['interactivity']);
assert.ok(extractHTML('<html><body>Static</body></html>').includes('Static'));
console.log('PASS: code review reminders and static HTML programs');
