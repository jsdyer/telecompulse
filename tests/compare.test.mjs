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

import {priceHistory,offersFor,locality} from '../web/compare.mjs';
test('two provincial histories use a common year, preserve missing years and retain Canada',()=>{
  const prices=[['BC',2022,0],['NS',2022,65],['Canada',2022,67],['NS',2024,84],['Canada',2024,79]]
    .map(([region,year,value])=>['Internet',region,'Urban','50/10','',year,value]);
  const bc={code:'BC',market:'Urban'},ns={code:'NS',market:'Urban'};
  const result=priceHistory(prices,'Internet','50/10','',bc,ns);
  assert.deepEqual(result.common,{year:2022,a:0,b:65,c:67});
  assert.deepEqual(result.rows[1],{year:2023,a:null,b:null,c:null});
  assert.equal(result.rows[2].a,null);
  assert.equal(priceHistory(prices,'Internet','50/10','',bc,bc).series.length,2);
  assert.equal(priceHistory(prices,'Internet','50/10','',bc,null).rows[0].b,67);
  assert.deepEqual(priceHistory(prices,'Mobile','50/10','',bc,ns).rows,[]);
});
test('two markets in one province remain distinct and Canada follows the first',()=>{
  const rows=[['NS','Urban',75],['NS','Rural',103],['Canada','Urban',77],['Canada','Rural',79]]
    .map(([code,m,v])=>['Internet',code,m,'50/10','',2025,v]);
  const h=priceHistory(rows,'Internet','50/10','',{code:'NS',market:'Rural'},{code:'NS',market:'Urban'});
  assert.deepEqual(h.common,{year:2025,a:103,b:75,c:79});
  const offers=[[2025,'Rural','50/10','','Bear River'],[2025,'Urban','50/10','','Halifax']];
  assert.deepEqual(offersFor(offers,'Urban','50/10','',2025),[offers[1]]);
  assert.equal(offersFor(offers,'National','50/10','',2025).length,2);
  assert.equal(locality(['Langley','5915001']),'Langley Township');
  assert.equal(locality(['Langley','5915002']),'Langley City');
});
