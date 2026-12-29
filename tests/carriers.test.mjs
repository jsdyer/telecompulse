import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {compare,money,parseCarriers} from '../web/long-distance/carriers.mjs'
import {parseRates,periods,restore} from '../web/long-distance/model.mjs'

const csv = readFileSync(new URL('../web/long-distance/carriers.csv', import.meta.url),'utf8')
const groups = parseCarriers(csv)
const routes = parseRates(readFileSync(new URL('../web/long-distance/rates.csv',import.meta.url),'utf8'))
const lookup = args => compare(groups,restore(routes,args))

test('all 33 groups map to the dial and retain carrier-specific blanks',()=>{
  assert.equal(groups.size,33)
  assert.throws(()=>parseCarriers(csv.trim().split('\n').slice(0,-1).join('\n')),/Incomplete/)
  let count=0, blanks=0
  for (const group of groups.values()) for (const block of group.rows.values()) {
    for (const cells of block.values()) for (const value of Object.values(cells)) {
      if (value===null) blanks++
      else {assert.ok(Number.isInteger(value) && value>0); count++}
    }
  }
  assert.equal(count,9900)
  assert.equal(blanks,198)
  assert.equal(lookup('').year,1980)
  assert.equal(lookup('year=1980&period=evening').listed,1)
  assert.equal(lookup('year=1981&period=evening').listed,2)
  assert.equal(lookup('year=1982&period=evening').listed,3)
  assert.equal(lookup('year=1980&route=la-hou').group.id,'la-dal-hou')
  assert.equal(lookup('year=1980&route=la-dal').group.id,'la-dal-hou')
})

test('preserve conflicting published AT&T prices and align every available route',()=>{
  const comparison=lookup('year=1993&route=nyc-det')
  assert.equal(money(comparison.att),'$2.00')
  assert.equal(money(comparison.dial),'$2.40')
  let different=0,substantial=0
  for(const route of routes.values()) for(const row of route.rows.filter(row=>row.year>=1980)) {
    for(const minutes of [5,10]) for(const period of periods) {
      const result=compare(groups,{route,year:row.year,line:row.category,minutes,period})
      assert.ok(result.listed && result.att && result.dial)
      if(result.dial!==result.att) different++
      if(Math.abs(result.dial-result.att)>500) substantial++
    }
  }
  assert.equal(different,1195)
  assert.equal(substantial,59)
})

test('true ties, near ties and fifth decimals survive comparisons',()=>{
  const split=lookup('year=1994')
  assert.equal(split.ties,1)
  assert.equal(split.ranked[0].name,'MCI')
  assert.equal(money(split.highest-split.lowest),'$0.001')
  assert.equal(lookup('year=1994&line=bus').ties,2)
  const dc=lookup('year=1980&route=dc-nyc&minutes=5&period=night')
  assert.equal(money(dc.lowest),'$0.37995')
  assert.equal(money(dc.highest-dc.lowest),'$0.35605')
  assert.equal(money(lookup('year=1989').ranked[1].value-lookup('year=1989').lowest),'$0.0009')
})
