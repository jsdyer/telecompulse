export const periods = ['day','evening','night']
const display = new Intl.NumberFormat('en-US', {
  minimumFractionDigits:2, maximumFractionDigits:2
})
export const dollars = value => '$' + display.format(value)
export const exact = value => value === null ? '—' : value.toFixed(4).replace(/(\.\d\d)0+$/, '$1').replace(/(\.\d{3})0$/, '$1')

// The controlled CSV contains plain city labels without commas or quotation marks.
// Integer ten-thousandths keep the printed tariff precision when subtracting.
export function parseRates(csv) {
  const [header,...lines] = csv.trim().split(/\r?\n/)
  const keys = header.split(',')
  const routes = new Map()
  for (const line of lines) {
    const fields = line.split(',')
    if (fields.length !== 14) throw Error('Incomplete rate row')
    const [id,from,to,y,category] = fields
    const year = Number(y)
    const values = {}
    for (let i=5;i<=10;i++) {
      values[keys[i]] = fields[i] === '' ? null : Math.round(Number(fields[i])*10000)
    }
    if (!routes.has(id)) routes.set(id,{id,from,to,rows:[],index:new Map(),csv:[header]})
    const route = routes.get(id)
    const row = {year,category,values,panel:fields[11],group:fields[12],note:fields[13]}
    const key = year+'-'+category
    if (route.index.has(key)) throw Error('Duplicate rate row')
    route.index.set(key,row)
    route.rows.push(row)
    route.csv.push(line)
  }
  if (!routes.size) throw Error('Missing rate table')
  return routes
}

export function restore(routes,hash) {
  const args = new URLSearchParams(hash.replace(/^#/,''))
  const route = routes.get(args.get('route')) || routes.values().next().value
  const y = Number(args.get('year'))
  const year = route.rows.some(r=>r.year===y) ? y : route.rows[0].year
  const period = periods.includes(args.get('period')) ? args.get('period') : 'day'
  const minutes = args.get('minutes')==='5' ? 5 : 10
  const line = args.get('line')==='bus' ? 'bus' : 'res'
  return {route,year,period,minutes,line}
}

export function link({route,year,period,minutes,line}) {
  return '#'+new URLSearchParams({route:route.id,year,minutes,period,line})
}

export function observation({route,year,line}) {
  return route.index.get(year+'-'+line) || route.index.get(year+'-common')
}

export function rate(state) {
  const value = observation(state).values[state.period+state.minutes]
  return value===null ? null : value/10000
}

export function series(state,period) {
  const years = [...new Set(state.route.rows.map(row=>row.year))]
  return years.map(year=>({year,price:rate({...state,year,period})}))
}

export function difference(a,b) {
  return (Math.round(a*10000)-Math.round(b*10000))/10000
}

export function hours(year,period) {
  const schedule = year < 1963
    ? ['Mon–Sat, 4:30 am–6 pm.', 'No separate evening rate until 1963.', 'Mon–Sat, 6 pm–4:30 am, plus all Sunday.']
    : year < 1965
    ? ['Mon–Sat, 4:30 am–6 pm.', 'Mon–Sat, 6–9 pm, plus Sunday 4:30 am–9 pm.', 'Every night from 9 pm to 4:30 am.']
    : year < 1967
    ? ['Weekdays, 4:30 am–6 pm.', 'Weekdays, 6–8 pm, plus Saturday 4:30 am–8 pm.', 'Mon–Sat, 8 pm–4:30 am, plus all Sunday.']
    : year < 1970
    ? ['Weekdays, 7 am–5 pm.', 'Weekdays, 5–7 pm.', 'Weekdays, 7 pm–7 am, plus the whole weekend.']
    : ['Weekdays, 8 am–5 pm.', 'Sunday through Friday, 5–11 pm.', year < 1975
      ? '11 pm–8 am daily. Separate weekend rates are omitted.'
      : '11 pm–8 am daily, all Saturday and Sunday until 5 pm.']
  return schedule[periods.indexOf(period)]
}

export function era(year) {
  if (year < 1963) return 'An operator connected the call. Only two prices applied. The cheaper one started at 6 pm and ran all Sunday.'
  if (year < 1965) return '“After 9” arrived in 1963. The FCC now lists three prices, with the lowest band starting at 9 pm.'
  if (year < 1967) return 'In 1965 the cheapest band moved to 8 pm, and Sunday was back on the night rate.'
  if (year < 1970) return 'Direct dialling was available overnight, but these are still the operator-assisted prices.'
  if (year < 1975) return 'From 1970 the table shows direct dialling. Night calls had a one-minute initial period, day and evening calls three.'
  if (year < 1982) return 'From March 1975 the initial period fell to one minute for all direct calls. Night and weekend calls got a 60% discount.'
  if (year < 1989) return 'The evening discount was '+(year < 1987 ? 40 : year === 1987 ? 38 : 35)+'%. Night and weekend calls got '+(year < 1986 ? 60 : year === 1986 ? 56 : year === 1987 ? 53 : 50)+'% off the full weekday rate.'
  if (year < 1993) return 'From 1989 the tariff listed separate off-peak prices instead of one percentage discount for all routes.'
  return 'The FCC first listed separate residential and business rates in 1993. Switch the line type to see what an office paid.'
}

// Pick two genuinely different displayed prices, with no guessed intermediate durations.
export function challenge(routes,random=Math.random) {
  const choices = [...routes.values()]
  const pick = list => list[Math.floor(random()*list.length)]
  const year = pick([...new Set(choices[0].rows.map(row=>row.year))])
  const minutes = pick([5,10])
  const candidates = choices.flatMap(route=>periods.map(period=>({route,year,minutes,period,line:'res'})))
    .filter(call=>rate(call)!==null)
  const first = pick(candidates)
  return [first,pick(candidates.filter(call=>dollars(rate(call))!==dollars(rate(first))))]
}
