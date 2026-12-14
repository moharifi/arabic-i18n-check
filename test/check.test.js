import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { check } from '../check.js';

const cli = (...args) => spawnSync(process.execPath, ['cli.js', ...args], {
  encoding: 'utf8', cwd: fileURLToPath(new URL('../', import.meta.url))
});

test('allows token reordering and repetition', () => {
  assert.deepEqual(check({a:'Hi {{ name }} {id} {id}'}, {a:'{id} أهلًا {{name}}'}), []);
});
test('reports missing and unexpected tokens including delimiter changes', () => {
  const [issue] = check({a:'{{name}} {id}'}, {a:'{name} {id}'});
  assert.deepEqual(issue, {path:'/a', code:'placeholders', missing:['{{name}}'], extra:['{name}']});
});
test('uses JSON Pointer paths and catches blanks and shape changes', () => {
  assert.deepEqual(check({'a/b~':{b:'x',c:'y',d:'z'}},{'a/b~':{c:'  ',d:{}}}), [
    {path:'/a~1b~0/b',code:'missing'}, {path:'/a~1b~0/c',code:'empty'},
    {path:'/a~1b~0/d',code:'type'}
  ]);
});
test('treats inherited keys as missing', () => {
  assert.deepEqual(check(JSON.parse('{"__proto__":"x","constructor":"y"}'),{}).map(x=>x.code), ['missing','missing']);
});
test('does not interpret a lone _other key as plural', () => {
  assert.deepEqual(check({note_other:'x'},{note_other:'آخر'}), []);
});
const base = {seats_one:'{{user}} has one', seats_other:'{{user}} has {{count}}'};
const ar = {seats_one:'{{user}} واحد', seats_other:'{{user}} {{count}}'};
test('requires Arabic plural categories for paired keys', () => {
  assert.deepEqual(check(base,ar).map(x=>x.path).sort(),
    ['/seats_few','/seats_many','/seats_two','/seats_zero']);
});
test('Arabic dual can omit count but still needs user', () => {
  const issues = check(base,{...ar, seats_two:'مقعدان'});
  assert.deepEqual(issues.find(x=>x.path==='/seats_two').missing,['{{user}}']);
});
test('can disable plural expansion for literal suffixes', () => {
  assert.deepEqual(check(base,ar,{plurals:false}), []);
});
test('extra keys are optional and reported once per subtree', () => {
  assert.deepEqual(check({}, {unused:{a:'ب'}}), []);
  assert.deepEqual(check({}, {unused:{a:'ب'}}, {strict:true}), [{path:'/unused', code:'extra'}]);
});
test('unsupported source values fail with their location', () => {
  assert.throws(()=>check({section:{list:[]}},{}), /\/section\/list/);
  assert.throws(()=>check({},null), /object/);
});
test('complete example exits cleanly in strict mode', () => {
  const result = cli('--strict','examples/en.json','examples/ar.json');
  assert.equal(result.status,0,result.stderr + result.stdout);
});
test('machine output and exit code distinguish broken translations', () => {
  const result = cli('examples/en.json','examples/broken.json','--json');
  assert.equal(result.status,1);
  assert.equal(JSON.parse(result.stdout).length,6);
});
test('invalid invocations and unreadable files exit 2', () => {
  for (const args of [[], ['--other'], ['examples/en.json','absent.json'],['package.json','examples/ar.json']])
    assert.equal(cli(...args).status,2);
});
