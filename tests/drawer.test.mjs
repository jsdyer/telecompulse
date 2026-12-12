import {test} from 'node:test';
import assert from 'node:assert/strict';
import {series} from '../web/drawer.mjs';
const hash = 'a'.repeat(64);
const index = {checked:'2026-01-02T00:00:00Z',latest:{'2025-01':{file:'2020s.json',hash,count:1}}};
const record = {period:'2025-01',hash,rows:[{id:'ABC',value:0,name:'A'}]};
test('use the indexed edition only and retain true zeroes', async () => {
  const read = async file => file==='index.json' ? index : [record,{...record,hash:'b'.repeat(64),rows:[]}];
  const result = await series(read,()=>true);
  assert.equal(result.rows['2025-01'].ABC,0);
  const unchanged = await series(file => {
    assert.equal(file,'index.json');
    return index;
  },()=>true,result);
  assert.deepEqual(unchanged,result);
});
test('reject partial, stale or invalid releases',async () => {
  const read = file => file==='index.json' ? index : [record];
  await assert.rejects(series(file => file==='index.json' ? index : [],()=>true));
  await assert.rejects(series(read,()=>false));
  await assert.rejects(series(read,()=>true,{checked:'2026-02-02T00:00:00Z'}));
});

import {readFileSync} from 'node:fs';
import {comparison,sources,valid} from '../web/model-drawer.mjs';
test('select the latest common year without filling annual gaps', () => {
  const {rows,common} = comparison({rows:{'2000-01':{AAA:0,BBB:3},'2002-01':{AAA:45}}},'AAA','BBB');
  assert.equal(common.at(-1).year,2000);
  assert.deepEqual(rows[1],{year:2001,a:null,b:null});
  assert.equal(rows[2].b,null);
});
test('all three fallback editions include comparisons beyond the defaults', () => {
  for (const name of sources) {
    const data = JSON.parse(readFileSync(new URL('../web/'+name+'.json',import.meta.url)));
    for (const [period,row] of Object.entries(data.rows)) {
      for (const [code,value] of Object.entries(row)) assert.ok(valid(code,value,period) && value >= 0);
    }
    assert.ok(comparison(data,'BRA','ZAF').common.length > 10);
  }
});
