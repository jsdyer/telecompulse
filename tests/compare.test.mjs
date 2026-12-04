import test from 'node:test';
import assert from 'node:assert/strict';
import {areaID,coverageFor,fold,pair,markets} from '../web/compare.mjs';
test('area keys retain reserve status and search tolerates accents',()=>{
  assert.equal(areaID(['Name','1234567','Large urban population centre',true]),'1234567-large-reserve');
  assert.equal(fold('Québec'),'quebec');
});
test('compare like denominators, retaining true zero and missing pairs',()=>{
  const p=['Name','1234567','Rural',false,[[2020,40,100,0,50],[2022,0,50,0,null]]];
  const fixed=coverageFor(p,[3,1]),mobile=coverageFor(p,[4,2]);
  assert.deepEqual(pair(fixed,mobile,'rate'),[{year:2020,a:0,b:.5},{year:2021,a:null,b:null},{year:2022,a:null,b:null}]);
});
test('ranking never mixes speed, market, service, plan or year',()=>{
  const row=['Mobile','BC','Urban','10GB','5G',2025,40];
  const wrong=[0,2,3,4,5].map(i=>row.map((v,j)=>i===j?'other':v));
  assert.deepEqual(markets([row,...wrong],'Mobile','Urban','10GB','5G',2025),[['BC',40]]);
});
