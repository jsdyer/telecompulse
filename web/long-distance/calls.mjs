import {challenge, difference, dollars, era, exact, hours, link, observation, parseRates, periods, rate, restore, series} from './model.mjs'

const $ = id => document.getElementById(id)
const text = (id,val) => { $(id).textContent=val }
const buttons = [...document.querySelectorAll('[data-period]')]
const name = value => value[0].toUpperCase()+value.slice(1)
const journey = route => route.from+' to '+route.to.replace(' / ',' or ')
const marker = row => row.category==='common' ? row.year : row.year+' '+row.category.toUpperCase()
let routes, state, currentCSV, years, updateComparison

function draw() {
  const svg = $('trend')
  const width = Math.max(240,svg.clientWidth)
  const height = width < 430 ? 205 : 246
  const curves = periods.map(period=>series(state,period).filter(pt=>pt.price!==null))
  const maximum = Math.ceil(Math.max(...curves.flat().map(p=>p.price)))
  const x = year => 34+(width-53)*(year-years[0])/(years.at(-1)-years[0])
  const y = price => 11+(height-42)*(1-price/maximum)
  svg.setAttribute('viewBox', '0 0 '+width+' '+height)
  const node = (tag,attrs,label) => {
    const item = document.createElementNS('http://www.w3.org/2000/svg',tag)
    for(const [key,value] of Object.entries(attrs))item.setAttribute(key,value)
    if(label) item.textContent=label
    svg.append(item)
  }
  svg.replaceChildren()
  for(let tick=0;tick<=maximum;tick+=maximum>5?2:1) {
    node('line',{x1:x(years[0]),y1:y(tick),x2:x(years.at(-1)),y2:y(tick),class:'gridline'})
    node('text',{x:3,y:y(tick)+4},'$'+tick)
  }
  for (const year of (width<365 ? [1950,1970,1994] : [1950,1960,1970,1980,1994])) {
    node('text',{x:x(year),y:height-7,'text-anchor':'middle'},String(year))
  }
  node('line',{x1:x(state.year),x2:x(state.year),y1:6,y2:y(0),class:'cursor'})
  const order = [0,1,2].sort((a,b)=>Number(periods[a]===state.period)-Number(periods[b]===state.period))
  for(const i of order) {
    const points = curves[i]
    const selected = periods[i]===state.period
    node('polyline',{points:points.map(p=>x(p.year)+','+y(p.price)).join(' '),
      class:periods[i]+(selected?' emphasized':'')})
    const point = points.find(p=>p.year===state.year)
    if (point) node('circle',{cx:x(state.year),cy:y(point.price),r:selected?6:4,class:periods[i]})
  }
  text('chart-desc',journey(state.route)+', '+state.minutes+' minutes. '+$('comparison').textContent+
    ' Evening starts in 1963. All observations are in the table below.')
}

function showTable() {
  const table = $('rows').querySelector('table')
  table.caption.textContent = journey(state.route)+' · USD'
  const rows = document.createDocumentFragment()
  for(const row of state.route.rows) {
    const tr = document.createElement('tr')
    const th = document.createElement('th')
    th.scope = 'row'
    const a = document.createElement('a')
    a.href = link({...state,year:row.year,line:row.category==='common'?state.line:row.category})
    a.textContent=marker(row)
    th.append(a)
    tr.append(th)
    if (row===observation(state)) tr.setAttribute('aria-current','true')
    for(const period of periods) for(const mins of [5,10]) {
      const td = tr.insertCell()
      const value = row.values[period+mins]
      td.textContent = exact(value===null?null:value/10000)
      if (period===state.period && mins===state.minutes) td.className = 'cell'
    }
    rows.append(tr)
  }
  table.tBodies[0].replaceChildren(rows)
}

function showYear() {
  const row = $('rows').querySelector('[aria-current]')
  const scroller = $('rows').querySelector('.scroller')
  if (!row) return
  const rect = scroller.getBoundingClientRect()
  const cell = row.querySelector('.cell').getBoundingClientRect()
  scroller.scrollTop += cell.top-rect.top - (rect.height-70)/2
  scroller.scrollLeft += cell.left-rect.left - (rect.width-40)/2
}

function render() {
  const {route,year,period,minutes,line} = state
  const row = observation(state)
  const price = rate(state)
  const other = rate({...state,period:period==='night'?'day':'night'})
  const delta = price===null ? null : Math.abs(difference(price,other))
  $('route').value=route.id
  $('line').value=line
  $('line-label').hidden=year<1993
  $('minutes').value=minutes
  $('year').value=$('dial').value=year
  text('current',year)
  text('stamp','31 Dec '+year+(year>=1993?' · '+line.toUpperCase():''))
  text('minutes-label',minutes+' min · '+period)
  text('journey',journey(route))
  text('price',price===null ? 'No rate' : dollars(price))
  $('unit').hidden=price===null
  text('discount',price===null?'Try day or night. Evening rates start in 1963.'
    :delta===0?'Same price at night.'
    :period==='night'?dollars(delta)+' less than a daytime call.'
    :'Wait until night and save '+dollars(delta)+'.')
  for(const button of buttons) {
    const p=button.dataset.period
    const amount=rate({...state,period:p})
    button.setAttribute('aria-pressed',String(p===period))
    button.querySelector('strong').textContent=amount===null?'—':dollars(amount)
    button.setAttribute('aria-label',name(p)+(amount===null?' unavailable until 1963':' '+dollars(amount)))
  }
  text('period-detail',hours(year,period))
  text('era',era(year))
  const points = series(state,period).filter(p=>p.price!==null)
  const start = points[0], end=points.at(-1)
  text('comparison',minutes+' min · '+name(period)+' · '+dollars(start.price)+' in '+start.year+' to '+
    dollars(end.price)+' in '+end.year+' ('+(line==='res'?'residential':'business')+').')
  const citation = 'Panel '+row.panel+', group '+row.group+' · '+journey(route)+' · '+marker(row)+
    ' · '+name(period)+(period==='night'?'/Weekend':'')+', '+minutes+' min · '
  text('reference',citation+(price===null?'blank':'US$'+exact(price))+(row.note?' · note '+row.note:'')+'.')
  text('show-row','See the '+marker(row)+' row ↓')
  if (currentCSV!==route.id) {
    if (currentCSV) URL.revokeObjectURL($('selected').href)
    $('selected').href=URL.createObjectURL(new Blob([route.csv.join('\n')+'\n'],{type:'text/csv'}))
    $('selected').download=route.id+'-1950-1994.csv'
    $('selected').hidden=false
    currentCSV=route.id
  }
  if ($('rows').open) { showTable(); showYear() }
  text('shared','')
  draw()
  updateComparison?.(state)
}

function change(fields) {
  Object.assign(state,fields)
  history.replaceState(null,'',link(state))
  render()
}

function revealRow() {
  $('rows').open=true
  $('source').scrollIntoView({block:'start'})
  $('rows').querySelector('summary').focus({preventScroll:true})
  showYear()
}

function playAgain() {
  const calls=challenge(routes)
  const {year,minutes} = calls[0]
  text('challenge',year+' · '+minutes+' minutes'+(year>=1993?' · residential':'')+'. Pick the cheaper route and time.')
  $('next').hidden=true
  $('reveal').replaceChildren()
  const choices = [...$('choices').children]
  choices.forEach((button,i)=>{
    button.textContent = journey(calls[i].route)+' · '+name(calls[i].period)
    button.disabled=false
    button.onclick=()=>{
      const won=rate(calls[i])<rate(calls[1-i])
      text('reveal',won?'Right! ':'The other call was cheaper. ')
      for(const [idx,choice] of calls.entries()) {
        choices[idx].disabled=true
        const a=document.createElement('a')
        a.textContent=journey(choice.route)+' · '+choice.period+' · $'+exact(rate(choice))+' ↗'
        a.href=link(choice)
        a.addEventListener('click',event=>{
          if(event.ctrlKey || event.metaKey || event.shiftKey) return
          event.preventDefault()
          change(choice)
          revealRow()
        })
        $('reveal').append(a)
      }
      $('next').hidden=false
      $('next').focus({preventScroll:true})
    }
  })
}

function openComparison() {
  $('carrier-year').focus({preventScroll:true})
  $('carriers').scrollIntoView({block:'start'})
}

function readComparisonLink() {
  if (updateComparison && new URLSearchParams(location.hash.slice(1)).get('view')==='carriers') {
    openComparison()
  }
}

async function loadComparison() {
  const [response,carriers] = await Promise.all([fetch('./carriers.csv'),import('./carriers.mjs')])
  if (!response.ok) throw Error('Comparison unavailable')
  const groups=carriers.parseCarriers(await response.text())
  for (const year of years.filter(year=>year>=1980)) $('carrier-year').add(new Option(year,year))
  for (const id of ['carrier-year','carrier-period','carrier-duration','carrier-line']) {
    $(id).onchange=()=>change({
      year:Number($('carrier-year').value),period:$('carrier-period').value,
      minutes:Number($('carrier-duration').value),line:$('carrier-line').value
    })
  }
  $('compare-link').onclick=e=>{
    e.preventDefault()
    openComparison()
  }
  $('edit-route').onclick=e=>{
    e.preventDefault()
    $('route').focus({preventScroll:true})
    $('call-receipt').scrollIntoView({block:'start'})
  }
  updateComparison=call=>{
    carriers.paint(groups,call)
    // Compare durations in the same carrier, line, year, route group and time band.
    const result=carriers.compare(groups,call)
    const prices=result.group.rows.get(result.year+'-'+result.line).get('AT&T')
    const shorter=prices[call.period+'5'], longer=prices[call.period+'10']
    if (shorter!==null && longer!==null && shorter>longer) {
      $('carrier-note').append(' In Table 7.4, five minutes cost '+carriers.money(shorter)+
        ' and ten cost '+carriers.money(longer)+'. The shorter call is listed higher.')
    }
  }
  updateComparison(state)
  for(const id of ['carrier-inputs','carrier-table','carrier-help','carrier-stories']) $(id).hidden=false
  readComparisonLink()
}

async function start() {
  const response=await fetch('./rates.csv')
  if (!response.ok) throw Error('Rate table unavailable')
  routes=parseRates(await response.text())
  state=restore(routes,location.hash)
  years=[...new Set(state.route.rows.map(r=>r.year))]
  const short = city => ({
    'Washington DC':'DC','New York City':'NYC','San Francisco / Los Angeles':'SF or LA',
    'Los Angeles':'LA','San Francisco':'SF'
  })[city] || city
  for(const r of routes.values()) {
    const label=short(r.from)+' → '+short(r.to)
    const option = new Option(label.replace('Philadelphia → Dallas / Houston','Phila. → Dallas or Houston'),r.id)
    option.setAttribute('aria-label',journey(r))
    $('route').add(option)
  }
  for(const y of years) $('year').add(new Option(y,y))
  $('route').onchange=e=>change({route:routes.get(e.target.value)})
  $('line').onchange=e=>change({line:e.target.value})
  $('year').onchange=$('dial').oninput=e=>change({year:Number(e.target.value)})
  $('minutes').onchange=e=>change({minutes:Number(e.target.value)})
  for(const button of buttons) button.onclick=()=>change({period:button.dataset.period})
  for(const button of document.querySelectorAll('[data-jump]')) button.onclick=()=>change({year:Number(button.dataset.jump)})
  $('trend').onclick=e=>{
    const box=$('trend').getBoundingClientRect()
    const fraction=Math.max(0,Math.min(1,(e.clientX-box.left-34)/(box.width-53)))
    change({year:years[Math.round(fraction*(years.length-1))]})
  }
  $('copy').onclick=async()=>{
    const url=new URL(link(state),location.href)
    try {
      await navigator.clipboard.writeText(url.href)
      text('shared','Link copied')
    } catch {
      const a=document.createElement('a')
      a.href=url.href
      a.textContent='Use this link to share your call'
      $('shared').replaceChildren(a)
    }
  }
  $('rows').ontoggle=()=>{if ($('rows').open) { showTable(); showYear() }}
  $('show-row').onclick=e=>{e.preventDefault();revealRow()}
  $('call-receipt').querySelector('a[href="#source"]').onclick=e=>{
    e.preventDefault()
    revealRow()
  }
  $('rows').querySelector('tbody').addEventListener('click',e=>{
    const a=e.target.closest('a')
    if(!a || e.ctrlKey || e.metaKey || e.shiftKey) return
    e.preventDefault()
    change(restore(routes,a.hash))
    $('call-receipt').focus()
    $('call-receipt').scrollIntoView({block:'start'})
  })
  window.addEventListener('hashchange',()=>{
    if (location.hash.includes('=')) {
      state=restore(routes,location.hash)
      render()
      readComparisonLink()
    }
  })
  $('next').onclick=()=>{playAgain();$('choices').firstElementChild.focus()}
  for (const id of ['keypad','rate-history','quiz','rows']) $(id).hidden=false
  render()
  playAgain()
  $('load-state').hidden=true
  loadComparison().catch(()=>{
    updateComparison=null
    text('carrier-preview','The comparison could not load. The fixed 1980 example and CSV are still available.')
  })
  new ResizeObserver(draw).observe($('trend'))
}
start().catch(()=>{
  text('load-state','The interactive table could not open. Reload or download the full CSV below.')
  $('load-state').hidden=false
})
