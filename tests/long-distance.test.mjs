import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { parseRates, restore, link, rate, series, exact, dollars, periods, challenge, difference, hours } from '../web/long-distance/model.mjs'

const raw = readFileSync(new URL('../web/long-distance/rates.csv',import.meta.url),'utf8')
const routes = parseRates(raw)
const first = restore(routes,'')

test('all 38 groups have 45 years and only pre-1963 evenings are blank',()=>{
  assert.equal(routes.size,38)
  let count = 0
  for (const route of routes.values()) {
    assert.equal(route.rows.length,47)
    for (let year=1950;year<=1994;year++) {
      for (const category of (year < 1993 ? ['common'] : ['bus','res'])) {
        const row = route.index.get(year+'-'+category)
        assert.ok(row)
        for (const period of periods) for (const minutes of [5,10]) {
          const n = row.values[period+minutes]
          if (year < 1963 && period==='evening') assert.equal(n,null)
          else {
            assert.ok(Number.isInteger(n) && n > 0)
            count++
          }
        }
      }
    }
  }
  assert.equal(count,9728)
  assert.throws(()=>parseRates(raw+raw.split('\n')[1]),/Duplicate/)
  assert.throws(()=>parseRates(raw+'incomplete'),/Incomplete/)
})

test('day, night and after nine show listed prices without filling empty cells',()=>{
  assert.equal(rate(first),6.70)
  assert.equal(rate({...first,minutes:5}),3.70)
  assert.equal(rate({...first,period:'evening'}),null)
  assert.equal(rate({...first,year:1963,period:'evening'}),4.90)
  assert.equal(rate({...first,year:1963,period:'night'}),2.75)
  assert.equal(difference(rate(first),rate({...first,period:'night'})),1.20)
  assert.equal(series(first,'evening').filter(p=>p.price===null).length,13)
  assert.match(hours(1963,'night'),/9 pm/)
  assert.match(hours(1974,'night'),/omitted/)
  assert.match(hours(1975,'night'),/Saturday/)
})

test('line switch and fragment round trip preserve the original business precision',()=>{
  const call = {...first,year:1994,minutes:5,line:'bus'}
  assert.deepEqual(restore(routes,link(call)),call)
  assert.equal(rate({...first,year:1994}),2.80)
  assert.equal(rate({...first,year:1993,line:'bus'}),2.58)
  assert.equal(rate({...first,year:1993,line:'res'}),2.50)
  assert.equal(exact(rate(call)),'1.4875')
  assert.equal(dollars(rate(call)),'$1.49')
  assert.equal(rate({...first,line:'bus'}),6.70)
  assert.equal(exact(null),'—')
  assert.deepEqual(restore(routes,'#route=unknown&minutes=3&period=other&year=2025&line=everyone'),first)
})

test('quiz pairs show two distinct prices and point to the same year and duration',()=>{
  for(let i=0;i<90;i++) {
    const [a,b] = challenge(routes,()=>i/90)
    assert.equal(a.year,b.year)
    assert.equal(a.minutes,b.minutes)
    assert.notEqual(rate(a),null)
    assert.notEqual(rate(b),null)
    assert.notEqual(dollars(rate(a)),dollars(rate(b)))
    assert.equal(rate(a),rate(restore(routes,link(a))))
  }
})
