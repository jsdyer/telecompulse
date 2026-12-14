import test from 'node:test';
import assert from 'node:assert/strict';
import {cost,readQuote,planFile,complaintLink} from '../web/quotes.mjs';

const blank={regular:'',promo:'',duration:'',setup:'',fee:'',credit:''};
const A=readQuote({...blank,regular:'70',promo:'50',duration:'6',setup:'60'});
const B=readQuote({...blank,regular:'66'});

test('a cheaper introductory offer can lose over the longer term',()=>{
  assert.deepEqual(cost(A,12),{total:78000,average:6500,service:6000});
  assert.equal(cost(B,12).total-cost(A,12).total,1200);
  assert.equal(cost(A,24).total-cost(B,24).total,3600);
});
test('free promo months can run past the chosen term, fees and credit stay separate',()=>{
  const q=readQuote({...blank,regular:'25.15',promo:'0',duration:'18',setup:'18.14',fee:'1.05',credit:'8.74'});
  assert.deepEqual(cost(q,12),{total:2200,average:183,service:0});
  assert.equal(cost(q,24).total,18550);
  assert.equal(cost(readQuote({...blank,regular:'0',credit:'1.02'}),12).average,-9);
});
test('an incomplete pair or malformed price must not quietly become zero',()=>{
  assert.equal(readQuote(blank),null);
  for (const item of [{promo:'1'},{regular:'-3'},{regular:'0.012'},{setup:'1e4'},
      {promo:'0',duration:'2.5'},{promo:'30',duration:'121'},{duration:'8'},{fee:'100000'}]) {
    assert.throws(()=>readQuote({...blank,regular:'70',...item}));
  }
  assert.throws(()=>readQuote({...blank,fee:'1'}));
});
test('Plan Cost v1 carries fees in both rates and a first-bill credit',()=>{
  const transfer=planFile([{...A,fee:125,credit:999},B],24);
  assert.deepEqual(transfer,{version:1,months:24,offers:[
    {name:'Offer A',monthly:71.25,promo:51.25,promoMonths:6,setup:60,credit:9.99,creditMonth:1},
    {name:'Offer B',monthly:66,promo:0,promoMonths:0,setup:0,credit:0,creditMonth:1}
  ]});
});
test('CCTS Ledger receives only public service and province filters',()=>{
  assert.equal(complaintLink('British Columbia','Internet'),'/ccts-ledger/?place=British+Columbia&line=Internet#issues');
  assert.equal(complaintLink('Nova Scotia','Mobile'),'/ccts-ledger/?place=Nova+Scotia&line=Wireless#issues');
});
