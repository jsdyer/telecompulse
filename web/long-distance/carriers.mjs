import {rate} from './model.mjs'

// Five decimal places are significant for three MCI prices in 1980.
// Keep the arithmetic in hundred-thousandths of a US dollar.
export function money(units) {
  return '$'+(units/100000).toFixed(5).replace(/(\.\d{2}\d*?)0+$/, '$1')
}

export function parseCarriers(csv) {
  const [header,...rows] = csv.trim().split(/\r?\n/)
  const columns = header.split(',').slice(6,12)
  if (columns.join(',') !== 'day5,day10,evening5,evening10,night5,night10') throw Error('Unknown rate bands')
  const groups = new Map()
  for (const raw of rows) {
    const cells = raw.split(',')
    if (cells.length!==14) throw Error('Bad carrier row')
    const [id,from,to,year,line,carrier] = cells
    if (!groups.has(id)) groups.set(id,{id,from,to,panel:cells[12],group:cells[13],rows:new Map()})
    const group = groups.get(id)
    const key = year+'-'+line
    if (!group.rows.has(key)) group.rows.set(key,new Map())
    const block = group.rows.get(key)
    if (block.has(carrier)) throw Error('Duplicate carrier row')
    const prices={}
    for (const [i,column] of columns.entries()) {
      const value = cells[i+6]
      if (value!=='' && !/^\d+(\.\d{1,5})?$/.test(value)) throw Error('Invalid tariff')
      prices[column]=value==='' ? null : Math.round(Number(value)*100000)
    }
    block.set(carrier,prices)
  }
  if (groups.size!==33 || [...groups.values()].some(g=>g.rows.size!==17 ||
      [...g.rows.values()].some(block=>!['AT&T','MCI','Sprint'].every(c=>block.has(c))))) {
    throw Error('Incomplete FCC Table 7.4')
  }
  return groups
}

export function compare(groups,call) {
  const {route,period,minutes}=call
  const year = Math.max(call.year,1980)
  const line = year<1993 ? 'common' : call.line
  const group = groups.get(route.id) || groups.get(route.id.replace(/-(dal|hou)$/,'-dal-hou'))
  const prices = group.rows.get(year+'-'+line)
  const column = period+minutes
  const available = [...prices.values()].map(row=>row[column]).filter(v=>v!==null)
  const lowest = Math.min(...available)
  const highest = Math.max(...available)
  const ranked = [...prices].map(([name,row])=>({name,value:row[column]}))
    .sort((a,b)=>(a.value??Infinity)-(b.value??Infinity))
  const ties = available.filter(value=>value===lowest).length
  const dial = Math.round(rate({...call,year})*100000)
  const att = prices.get('AT&T')[column]
  return {year,line,group,ranked,lowest,highest,listed:available.length,ties,dial,att}
}

export function paint(groups,call) {
  const el = id=>document.getElementById(id)
  const {year,line,group,ranked,lowest,highest,listed,ties,dial,att}=compare(groups,call)
  el('carrier-year').value=year
  el('carrier-period').value=call.period
  el('carrier-duration').value=call.minutes
  el('carrier-line').value=call.line
  el('carrier-category').hidden=year<1993
  el('carrier-preview').hidden=call.year>=1980
  el('carrier-route').textContent = group.from+' to '+group.to.replace(' / ',' or ')+
    ' · '+year+(line==='common'?'':line==='res'?' residential':' business')+' · USD'
  el('carrier-lead').textContent = listed===1 ? 'Only AT&T lists this rate.' :
    ties===listed ? 'All listed prices match.' :
    (ties>1 ? 'A tie for lowest.' : ranked[0].name+' is lowest.')+
    ' The gap from lowest to highest is '+money(highest-lowest)+'.'
  el('carrier-results').replaceChildren(...ranked.map(({name,value})=>{
    const tr=document.createElement('tr')
    const th=document.createElement('th')
    th.scope='row'
    th.textContent=name
    tr.append(th)
    tr.insertCell().textContent=value===null?'—':money(value)
    tr.insertCell().textContent=value===null?'Unlisted':listed===1?'Only rate':
      value>lowest?'+'+money(value-lowest):ties>1?'Tied':'Lowest'
    if (listed>1 && value===lowest) tr.className='lowest'
    return tr
  }))
  const notes=[]
  if(call.route.id!==group.id) notes.push('Table 7.4 groups Dallas and Houston together for this route.')
  if(listed<3) notes.push('A dash means no separate evening price. Only listed prices enter the comparison.')
  if(dial!==att) notes.push('For this call, AT&T is '+money(att)+' in Table 7.4 and '+money(dial)+
    ' in Table 7.1. '+(Math.abs(dial-att)>500?'This gap exceeds half a cent. The tables disagree.':'The difference is at most half a cent.'))
  else if(listed>1 && ranked.some((r,i)=>i && r.value!==null && r.value!==ranked[i-1].value &&
          Math.floor((r.value+500)/1000)===Math.floor((ranked[i-1].value+500)/1000))) {
    notes.push('Two different rates look equal when rounded to cents. The comparison uses every published decimal.')
  }
  el('carrier-note').textContent=notes.join(' ')
  el('carrier-source').textContent='FCC Table 7.4 · panel '+group.panel+', group '+group.group+' · '+call.period+' '+call.minutes+' min'
  el('carriers').hidden=false
}
