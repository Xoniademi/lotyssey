'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {solve,parse} = require('./engine');
const demo = require('./examples/demo.json');
const {spawnSync} = require('node:child_process');
const fs = require('node:fs');
const vm = require('node:vm');
let seed = 82731;
function rnd(n) {
  seed = (Math.imul(seed,1664525)+1013904223)>>>0;
  return Math.floor(seed / 2**32 * n);
}
test('input contract rejects invalid files and extra fields',()=>{
  assert.throws(()=>parse('!'));
  assert.throws(()=>solve({...demo,debug:1}));
  assert.throws(()=>solve({}));
  assert.throws(()=>solve(null));
});
test('CLI supports stdin and valid JSON output',()=>{
  const run = input => spawnSync(process.execPath,['cli.js','-'],{input,encoding:'utf8',cwd:__dirname});
  const r = run(JSON.stringify(demo));
  assert.equal(r.status,0);
  assert.deepEqual(JSON.parse(r.stdout),solve(demo));
  const bad = run('{"private_name":42}');
  assert.equal(bad.status,2);
  assert.equal(bad.stdout,'');
  assert.ok(!bad.stderr.includes('private_name'));
});
test('self-contained script runs with stub DOM, refreshes and clears stale results',async()=>{
  const html = fs.readFileSync(__dirname+'/index.html','utf8');
  const elements = new Map();
  const get = id => {
    if (!elements.has(id)) elements.set(id,{style:{},replaceChildren(){this.innerHTML='';},
      focus(){},scrollIntoView(){},click(){},dataset:{i:'1'}});
    return elements.get(id);
  };
  const document = {documentElement:{style:{setProperty(){}}},getElementById:get,
    querySelectorAll:()=>[get('check')],querySelector:()=>get('check'),createElement:get};
  const ctx = vm.createContext({document,TextDecoder,Blob,URL,setTimeout:fn=>fn()});
  vm.runInContext(html.split('<script>')[1].split('</script>')[0],ctx);
  const initial = get('report').innerHTML;
  assert.ok(initial.length>250);
  if (demo.moves) {
    get('maximum').onclick();
    get('check').onchange();
  } else {
    get(demo.orders?'order':'scenario').onchange({target:{value:'2'}});
  }
  assert.notEqual(get('report').innerHTML,initial);
  get('export').onclick();
  get('editor').value = '{}';
  get('editor').oninput();
  get('apply').onclick();
  assert.equal(get('report').innerHTML,'');
  assert.equal(get('export').disabled,true);
  get('file').files=[new Blob([JSON.stringify(demo)])];
  await get('file').onchange();
  assert.equal(get('report').innerHTML,initial);
  get('reset').onclick();
  assert.equal(get('export').disabled,false);
});
test('bounds cannot be added across shipments',()=>{
  const pair = solve(demo);
  assert.deepEqual([pair.minimum,pair.maximum],[40,60]);
  for (const id of demo.selected) {
    const one = solve({...demo,selected:[id]});
    assert.deepEqual([one.minimum,one.maximum],[0,40]);
  }
  assert.equal(solve({...demo,selected:pair.terminal.map(t=>t.id)}).minimum,60);
});
test('rejects missing inventory, cycles, and unknown or invalid roles',()=>{
  for (const patch of [{suspect:['York']},{selected:['Sort A']},{selected:['X']},
    {moves:demo.moves.slice(1)}, {moves:[{from:'A',to:'A',units:1}]}])
    assert.throws(()=>solve({...demo,...patch}));
});
test('multiple suspect sources, parallel edges and disjoint shipments',()=>{
  const r = solve({suspect:['A','B'],selected:['Z'],moves:[
    {from:'A',to:'Z',units:5},{from:'A',to:'Z',units:2},
    {from:'B',to:'Y',units:3},{from:'C',to:'X',units:8}]});
  assert.deepEqual([r.minimum,r.maximum],[7,7]);
});
test('500 split and recombine networks vs integer enumeration and flow conservation',()=>{
  // The two intermediate lots feed a common bin as well as direct shipments.
  for (let i=0;i<500;i++) {
    const a=1+rnd(4), b=1+rnd(4), c=1+rnd(4), d=1+rnd(4);
    const x=1+rnd(a+b-1), y=1+rnd(c+d-1), z=1+rnd(x+y-1);
    const selected = ['X','Y','Z','W'].filter(()=>rnd(2));
    if (!selected.length) selected.push('W');
    const moves = [['P','A',a],['Q','A',b],['P','B',c],['Q','B',d],
      ['A','C',x],['A','X',a+b-x],['B','C',y],['B','Y',c+d-y],
      ['C','Z',z],['C','W',x+y-z]].map(([from,to,units])=>({from,to,units}));
    const possible=[];
    for (let p=0;p<=Math.min(a,x);p++) for (let q=0;q<=Math.min(c,y);q++) {
      if (a-p>a+b-x || c-q>c+d-y) continue;
      for (let h=0;h<=Math.min(z,p+q);h++) {
        if (p+q-h>x+y-z) continue;
        const counts = {X:a-p,Y:c-q,Z:h,W:p+q-h};
        possible.push(selected.reduce((s,k)=>s+counts[k],0));
      }
    }
    const r=solve({moves,suspect:['P'],selected});
    assert.equal(r.minimum,Math.min(...possible));
    assert.equal(r.maximum,Math.max(...possible));
    for (const key of ['minimum','maximum']) {
      const amounts=r[key+'Witness'].byMove;
      const net={P:a+c,Q:0,A:0,B:0,C:0,X:0,Y:0,Z:0,W:0};
      moves.forEach((m,k)=>{
        assert.ok(Number.isInteger(amounts[k]) && amounts[k]>=0 && amounts[k]<=m.units);
        net[m.from]-=amounts[k]; net[m.to]+=amounts[k];
      });
      for (const k of ['P','Q','A','B','C']) assert.equal(net[k],0);
      assert.equal(selected.reduce((s,k)=>s+net[k],0),r[key]);
    }
  }
});
