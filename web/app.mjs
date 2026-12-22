import {setSurvey} from './worksheet.mjs?v=2';
import {areaID,nameOf,fold,coverageFor,pair,markets,chart,locality,defaultMarket,marketLabel,priceHistory,offersFor} from './compare.mjs?v=5';
const $ = id => document.getElementById(id);
const counts = new Intl.NumberFormat('en-CA', { maximumFractionDigits: 2 });
const percent = new Intl.NumberFormat('en-CA', { style: 'percent', maximumFractionDigits: 2 });
const dollars = new Intl.NumberFormat('en-CA', { style: 'currency', currency: 'CAD' });
const collator = new Intl.Collator('en-CA', { numeric: true });
const metricColumns={};
const query=new URLSearchParams(location.search);
let second=null,otherPlaces=[],otherVersion=0,opening=true;
function choose(id,value) {
  if ([...$(id).options].some(o=>o.value===value)) $(id).value=value;
}
const shortcuts = [...document.querySelectorAll('[data-metric]')];

function enablePair() {
  const ready = !!place && !!second;
  $('copy').disabled = $('swap').disabled = !ready;
  if (!ready) $('share').removeAttribute('href');
  $('share-status').textContent = '';
  for (const button of shortcuts) button.disabled = !place;
}

function resetCard(key, title) {
  const head = node('h3', title);
  head.id = 'area-' + key;
  $('stat-' + key).replaceChildren(head);
  $('editor-' + key).querySelector('.editor-name').textContent = 'Area ' + key.toUpperCase();
  enablePair();
}

const matchCount = count => counts.format(count) + (count === 1 ? ' area' : ' areas') + ' found';

function updateOther(wanted) {
  const term=fold($('search-other').value);
  const matches=otherPlaces.filter(p=>fold(nameOf(p)).includes(term));
  const previous=$('compare').value;
  $('compare').replaceChildren(...matches.map(p=>option(areaID(p),nameOf(p))));
  choose('compare',typeof wanted==='string'?wanted:previous);
  $('compare').disabled=!matches.length;
  second=matches.find(p=>areaID(p)===$('compare').value)||null;
  $('other-status').textContent=second?matchCount(matches.length):'No second area matches. Try a different name or code.';
  if (!second) resetCard('b', 'Choose a second area');
  if(place)updatePriceChoices();
  else if (second) resetCard('b',locality(second));
}
async function loadOther(wanted) {
  const version=++otherVersion,province=$('other').value;
  second=null;resetCard('b','Second area');otherPlaces=[];$('compare').replaceChildren();$('compare').disabled=true;
  $('search-other').disabled=true;$('other-status').textContent='Loading the second area…';render();
  try {
    if(!provinceCache.has(province))provinceCache.set(province,await data(province));
    if(version!==otherVersion)return;
    otherPlaces=provinceCache.get(province);
    $('search-other').disabled=false;
    $('search-other').value='';
    updateOther(wanted);
    if(typeof wanted==='string'&&second&&areaID(second)!==wanted){
      second=null;resetCard('b','Second area unavailable');$('compare').value='';$('other-status').textContent='The linked second area was unavailable. Choose another.';render();
    }
  } catch(error) {
    if(version===otherVersion)$('other-status').textContent='Could not load this comparison. Choose another region or reload.';
  }
}
const provinceCache = new Map();
const reportCache = new Map();
const startOxford = new URLSearchParams(location.search).get('example') === 'oxford';
let manifest, prices, histories, places = [], place, selectedSeries, generation = 0;

function node(tag, value) {
  const element = document.createElement(tag);
  if (value != null) element.textContent = value;
  return element;
}

function option(value, label) {
  const element = node('option', label);
  element.value = value;
  return element;
}

async function data(file) {
  const response = await fetch(`./data/${file}.json`);
  if (!response.ok) throw Error(`Data request failed (${response.status}).`);
  return response.json();
}

function status(message, error = false) {
  $('status').textContent = message;
  $('status').classList.toggle('error', error);
}

function refreshFirstList(previous) {
  const term = fold($('search').value);

  const options = places.map((p,index)=>({index,label:nameOf(p)}));
  const matched = options.filter(item => fold(item.label).includes(term));
  $('place').replaceChildren(...matched.map(item => option(String(item.index), item.label)));
  if (matched.some(item => String(item.index) === previous)) $('place').value = previous;
  $('place').disabled = !matched.length;
  return matched.length;
}

function updatePlaces() {
  const count = refreshFirstList($('place').value);
  if (!count) {
    $('place').append(option('', 'No matching area'));
    place = null;
    resetCard('a', 'Choose a first area');
    $('results').hidden = true;
    status('No areas match that search. Try a shorter subdivision name or code.');
    return;
  }
  status(matchCount(count));
  const wanted = opening && (query.get('area') || (startOxford ? '1211012-rural' : $('province').value==='BC' ? '5915001-large' : null));
  if(wanted) {
    const match=places.findIndex(p=>areaID(p)===wanted);
    if(match<0){place=null;$('place').value='';$('results').hidden=true;status('This linked area is unavailable. Search for another subdivision.',true);return;}
    $('place').value=String(match);
  }
  pickPlace();
}

async function selectProvince() {
  const request = ++generation;
  const province = $('province').value;
  place = null;
  resetCard('a', 'First area');
  $('results').hidden = true;
  $('search').disabled = true;
  $('place').disabled = true;
  $('place').replaceChildren(option('', 'Loading areas…'));
  status('Loading coverage areas…');
  try {
    if (!provinceCache.has(province)) provinceCache.set(province, await data(province));
    if (request !== generation) return;
    places = provinceCache.get(province);
    $('search').disabled = false;
    $('search').value = '';
    updatePlaces();
  } catch {
    if (request !== generation) return;
    $('place').replaceChildren(option('', 'Areas unavailable'));
    status('Coverage data could not be loaded. Try again after reloading.', true);
  }
}

function pickPlace() {
  place = places[Number($('place').value)];
  $('market').value = defaultMarket(place);
  if(opening)choose('market',query.get('market'));
  updatePriceChoices();
}

function updatePriceChoices(preset) {
  const service = $('service').value;
  const series = baskets(service);
  const plans = [...new Set(series.map(row => row[3]))].sort(collator.compare);
  const current = preset?.plan ?? $('plan').value;
  const preferred = service === 'Mobile' ? '20GB' : '50/10 Mbps';
  $('plan').replaceChildren(...plans.map(plan => option(plan, plan)));
  $('plan').disabled = !plans.length;
  if (plans.includes(current)) $('plan').value = current;
  else if (plans.includes(preferred)) $('plan').value = preferred;
  if(opening)choose('plan',query.get('plan'));
  updateSpeedChoices(series, preset?.speed);
}

function updateSpeedChoices(filtered, selected) {
  const service = $('service').value;
  const plan = $('plan').value;
  const series = filtered ?? baskets(service);
  const tiers = [...new Set(series.filter(row => row[3] === plan).map(row => row[4]))].sort(collator.compare);
  const speed = selected ?? $('speed').value;
  $('speed-field').hidden = service !== 'Mobile';
  $('speed').disabled = !tiers.length;
  $('speed').replaceChildren(...tiers.map(tier => option(tier, tier || 'Unspecified')));
  if (tiers.includes(speed)) $('speed').value = speed;
  else if (tiers.includes('5G')) $('speed').value = '5G';
  if(opening)choose('speed',query.get('speed'));
  render();
}

function coverageRows() {
  const columns=metricColumns[$('metric').value];
  $('coverage-scope').textContent=columns[2]+' · CRTC Table 9, '+manifest.measures.find(m=>m[0]===$('metric').value)[1]+'. The two lines use the same CRTC measure. A gap means a missing estimate or denominator.';
  return coverageFor(place,columns);
}

function linkSelection() {
  if(!place)return;
  const q=new URLSearchParams({province:$('province').value,area:areaID(place)});
  if(second){q.set('other',$('other').value);q.set('compare',areaID(second));q.set('peer-market',$('peer-market').value);}
  for(const id of ['metric','service','market','plan','speed','rank-year','report-year'])if($(id).value)q.set(id,$(id).value);
  if($('zoom').checked)q.set('zoom','1');
  if($('report-details').open)q.set('offers','1');
  enablePair();
  if(second)$('share').href='?'+q;
  const available=histories.includes(place[1]);
  $('local-history').href='./areas/'+$('province').value.toLowerCase()+'/'+(available?place[1]+'/':'');
  $('local-history').textContent=available?'All areas in the first subdivision':'Browse this province or territory';
  $('census').hidden=!second||place[1]===second[1];
  if(second)$('census').href='/census-lens/?'+new URLSearchParams({left:'2021A0005'+place[1],right:'2021A0005'+second[1]});
}
function rankPrices() {
  const year=Number($('rank-year').value);
  const [service,market,plan,tier]=['service','market','plan','speed'].map(id=>$(id).value);
  const ranked=markets(prices,service,market,plan,tier,year);
  $('rank-scope').textContent=[service,plan,tier,$('market').selectedOptions[0].textContent,year||'No year','CAD per month'].filter(Boolean).join(' · ');
  if(second && peerMarket()!==market)$('rank-scope').textContent+=' · Ranking uses the first survey market. Change it above to rank the other market.';
  const max=Math.max(1,...ranked.map(r=>r[1]));
  const nodes=ranked.map(([code,value])=>{
    const row=node('div'),bar=node('progress');
    const label=manifest.provinces[code]||code;
    if(code==='Canada')row.className='national';
    else if(code===$('province').value)row.className='first';
    else if(second && peerMarket()===market && code===$('other').value)row.className='second';
    bar.max=max;bar.value=value;bar.setAttribute('aria-label',label+' '+dollars.format(value));
    const markers=[code===$('province').value?'first':'',second&&peerMarket()===market&&code===$('other').value?'second':''].filter(Boolean);
    row.append(node('span',label+(markers.length?' · '+markers.join(' and ')+' area':'')),bar,node('strong',dollars.format(value)));
    return row;
  });
  const missing=Object.keys(manifest.provinces).filter(code=>!ranked.some(([c])=>c===code));
  if(!ranked.length)nodes.push(node('p','No averages for the first survey market in this year. Choose another year or market.'));
  else if(missing.length)nodes.push(node('p','No published average for '+missing.map(c=>manifest.provinces[c]).join(', ')+'.'));
  $('ranking').replaceChildren(...nodes);
  linkSelection();
}
const priced = value => value == null ? '—' : dollars.format(value);
const regionName = r => manifest.provinces[r.code] || r.code;
const regionLabel = r => regionName(r)+' · '+marketLabel(r.market);
function peerMarket() {
  const choice=$('peer-market').value;
  return choice==='auto'?defaultMarket(second):choice==='same'?$('market').value:choice;
}
function baskets(service) {
  const markets=new Set([$('market').value]);
  if(second)markets.add(peerMarket());
  return prices.filter(r=>r[0]===service && markets.has(r[2]));
}
function shortArea(p,other) {
  const name=locality(p);
  return other && name===locality(other)?name+' · '+p[2]+(p[3]?' · reserve':'')+(p[1]!==other[1]?' · '+p[1]:''):name;
}

function offerTable(rows) {
  const grouped=new Map();
  for(const [,,,,community,brand,price] of rows) {
    const key=JSON.stringify([brand,price]);
    if(!grouped.has(key))grouped.set(key,{brand,price,towns:new Set()});
    grouped.get(key).towns.add(community);
  }
  const wrap=node('div'),table=node('table'),head=table.createTHead().insertRow(),body=table.createTBody();
  wrap.className='table-wrap';wrap.tabIndex=0;
  for(const title of ['Provider or brand','Monthly CAD','Survey communities'])head.append(node('th',title));
  for(const offer of [...grouped.values()].sort((a,b)=>a.price-b.price||collator.compare(a.brand,b.brand))){
    body.insertRow().append(node('th',offer.brand),node('td',priced(offer.price)),node('td',[...offer.towns].sort(collator.compare).join(', ')));
  }
  wrap.append(table);return wrap;
}

let reportVersion=0;
async function showReports() {
  const token=++reportVersion;
  const year=Number($('report-year').value);
  const plan=$('plan').value,speed=$('speed').value;
  const sample=$('sample'),body=$('report-rows');
  body.replaceChildren();sample.replaceChildren();
  if(!place || !selectedSeries)return;
  const {regions,rows}=selectedSeries.pricing;
  const annual=rows.find(r=>r.year===year);
  const service=$('service').value;
  const references=regions.map((r,i)=>({province:regionName(r),label:regionLabel(r),
    amount:i?annual?.b:annual?.a,towns:year?'Checking surveyed towns…':'No survey locations to show.'}));
  setSurvey({service,plan,speed,year:year||'No survey year',regions:references});
  if(!year)return;
  sample.append(node('strong','Where did the '+year+' prices come from?'));
  $('report-summary').textContent='Identical offers are grouped by provider and price. The CRTC publishes the averages separately.';
  const pending=node('p','Checking the surveyed communities…');sample.append(pending);
  const results=await Promise.all(regions.map(async region=>{
    const code=region.code;
    if(!reportCache.has(code))reportCache.set(code,data('prices-'+code).catch(error=>{reportCache.delete(code);throw error;}));
    try{return await reportCache.get(code);}
    catch{return null;}
  }));
  if(token!==reportVersion || !place)return;
  pending.remove();
  regions.forEach((region,i)=>{
    const reports=results[i],label=regionLabel(region),amount=priced(i?annual?.b:annual?.a);
    const offers=reports && offersFor(reports,region.market,plan,speed,year);
    body.append(node('h3',label+' · '+amount));
    const line=node('p');line.append(node('b',regionLabel(region)+' · '+amount),document.createElement('br'));
    if(!offers?.length){
      const message=offers?'No matching detailed offers in this file.':'The detailed offers could not be loaded.';
      references[i].towns=message;
      line.append(message);body.append(node('p',message));
    } else {
      const towns=[...new Set(offers.map(r=>r[4]))].sort(collator.compare);
      const names=towns.slice(0,6).join(', ')+(towns.length>6?' and '+(towns.length-6)+' more':'');
      references[i].towns='Surveyed in '+names+'.';
      line.append(offers.length+' reported '+(offers.length===1?'offer':'offers')+' in '+names+'.');
      const areas=regions.length===1?[place,second].filter(Boolean):[i?second:place];
      for(const area of areas) {
        if(!towns.some(t=>fold(t)===fold(area[0])))line.append(' The survey lists no offer under the name '+area[0]+' for this selection.');
      }
      body.append(offerTable(offers));
    }
    const summary=reports && offersFor(reports,region.market,plan,speed,Number($('stats').dataset.priceYear));
    if(summary?.length){
      const towns=[...new Set(summary.map(r=>r[4]))].sort(collator.compare);
      const cards=$('stats').querySelectorAll('.stat');
      for(const card of (regions.length===1?[...cards]:[cards[i]])){
        const line=card.querySelector('.towns');
        if (line) line.textContent='Survey locations · '+(towns.length<=3?towns.join(', '):towns.length+' communities');
      }
    }
    sample.append(line);
  });
  const link=node('a','Inspect the '+year+' offers ↓');link.href='#report-details';
  link.onclick=()=>{$('report-details').open=true;};
  sample.append(link);
  setSurvey({service,plan,speed,year,regions:references});
}

function renderPrices(pricing) {
  const {regions,series,rows,common}=pricing;
  const keys=['a','b','c'].slice(0,series.length);
  const mixed=regions.length===2 && regions[0].market!==regions[1].market;
  $('peer-field').hidden=!second;
  $('peer-market').options[0].textContent='Follow second area ('+defaultMarket(second)+')';
  $('pricing-scope').textContent=(second && regions.length===1
    ? 'Both areas use the same regional survey, so they share one price line. '
    : 'The CRTC publishes regional averages in Canadian dollars per month. ')+
    (mixed?'You are comparing different survey markets. Canada follows the first market. ':'')+
    'The surveyed towns can differ from your coverage areas.';
  chart($('price-chart'),rows,series.map(regionLabel),true);
  const label=r=>r.market==='National'?regionName(r)+' (all survey areas)':r.market.toLowerCase()+' '+regionName(r);
  const first=label(series[0]),next=label(series[1]);
  const gap=common?Math.round(common.a*100)-Math.round(common.b*100):null;
  $('price-gap').textContent=common?'Latest shared year · In '+common.year+', the average in '+first+' was '+(gap===0?'the same as in ':priced(Math.abs(gap)/100)+' per month '+(gap>0?'higher':'lower')+' than in ')+next+'.':'No shared survey year for '+first+' and '+next+'.';
  const head=node('th','Year');head.scope='col';
  $('price-head').replaceChildren(head,...series.map(r=>{
    const th=node('th',regionName(r));th.scope='col';th.append(node('small',marketLabel(r.market)));return th;
  }));
  const previous=$('report-year').value;
  const years=rows.filter(r=>r.a!=null || (regions.length===2 && r.b!=null)).toReversed();
  $('report-year').replaceChildren(...years.map(r=>option(String(r.year),r.year)));
  choose('report-year',opening?query.get('report-year'):previous);
  $('report-details').hidden=!years.length;
  $('year-field').hidden=$('sample').hidden=!years.length;
  showReports();
  const table=rows.toReversed().map(r=>{
    const tr=node('tr'),year=node('th',r.year);year.scope='row';
    if(years.includes(r)){
      const inspect=node('button',r.year);inspect.className='year-link';
      inspect.setAttribute('aria-label','Inspect '+r.year+' provider offers and regional prices');
      inspect.onclick=()=>{
        choose('rank-year',String(r.year));
        choose('report-year',String(r.year));
        $('report-details').open=true;rankPrices();showReports();$('report-year').focus();
      };
      year.replaceChildren(inspect);
    }
    tr.append(year,...keys.map(k=>node('td',priced(r[k]))));return tr;
  });
  if(!table.length){
    const tr=node('tr'),td=node('td','No observations for this plan and market.');
    td.colSpan=series.length+1;tr.append(td);table.push(tr);
  }
  $('pricing').replaceChildren(...table);
}

function render() {
  if (!place) return;
  $('results').hidden = false;
  const coverage = coverageRows();
  const pricing = priceHistory(prices,$('service').value,$('plan').value,$('speed').value,
    {code:$('province').value,market:$('market').value},
    second?{code:$('other').value,market:peerMarket()}:null);
  selectedSeries = { coverage, pricing };
  const pricePlan = [$('plan').value, $('speed').value].filter(Boolean).join(' · ');
  $('first-name').textContent=shortArea(place,second);
  $('second-name').textContent=second?shortArea(second,place):'Second area';
  const gap = year => coverage.some(row => row.year === year && row.base > 0 && row.covered == null);
  $('oxford-note').hidden = !(place[1] === '1211012' && place[2] === 'Rural' && $('metric').value === 'gigabit' && gap(2022) && gap(2023));
  const other=coverageFor(second,metricColumns[$('metric').value]);
  selectedSeries.other=other;
  const paired=pair(coverage,other,'rate');
  chart($('coverage-chart'),paired,[nameOf(place),second?nameOf(second):'Second area unavailable'],false,$('zoom').checked);
  const common=paired.findLast(r=>r.a!=null&&r.b!=null);
  const delta=common?(common.a-common.b)*100:null;
  $('difference').textContent=common?common.year+' · '+shortArea(place,second)+' was '+(Math.abs(delta)<.005?'within 0.005 percentage points of '+shortArea(second,place)+'.':counts.format(Math.abs(delta))+' percentage points '+(delta>0?'above':'below')+ ' '+shortArea(second,place)+'.'):'No year has usable coverage estimates for both areas.';
  const coverageTable=paired.toReversed().map(r=>{
    const tr=node('tr');tr.append(node('th',r.year));
    for(const series of [coverage,other]){
      const v=series.find(x=>x.year===r.year);
      const td=node('td',v?.rate==null?'—':percent.format(v.rate));
      if(v)td.append(node('small',[v.covered,v.base].map(n=>n==null?'—':counts.format(n)).join(' / ')));
      tr.append(td);
    }
    return tr;
  });
  $('coverage').replaceChildren(...coverageTable);
  renderPrices(pricing);
  const previous=$('rank-year').value;
  const available=[...new Set(prices.filter(r=>r[0]===$('service').value&&(r[2]===$('market').value || (second && r[2]===peerMarket()))&&r[3]===$('plan').value&&r[4]===$('speed').value).map(r=>r[5]))].sort((a,b)=>b-a);
  $('rank-year').replaceChildren(...available.map(y=>option(String(y),y)));
  choose('rank-year',opening?query.get('rank-year'):previous);
  rankPrices();
  const lastPrice=(pricing.regions.length===2 && pricing.common) || pricing.rows.findLast(r=>r.a!=null || (pricing.regions.length===2 && r.b!=null));
  $('stats').dataset.priceYear=lastPrice?.year || '';
  for (const button of shortcuts) {
    const {metric, plan, speed = ''} = button.dataset;
    button.setAttribute('aria-pressed', String(metric === $('metric').value && plan === $('plan').value && speed === $('speed').value));
  }

  for (const [i, area] of [place, second].entries()) {
    if (!area) continue;
    const key = i ? 'b' : 'a';
    const stat = $('stat-' + key);
    const data = i ? other : coverage;
    const latest = common ? data.find(r => r.year === common.year) : data.findLast(r => r.rate != null);
    const head = node('h3', locality(area) + ' · ' + (i ? $('other') : $('province')).value);
    head.id = 'area-' + key;
    const areaType = node('p', area[2] + (area[3] ? ' · reserve area' : ''));
    const values = node('div');
    values.className = 'readings';
    const local = node('div'), regional = node('div');
    const number = node('strong', latest ? percent.format(latest.rate) : '—');
    number.prepend(gauge(latest?.rate));
    local.append(node('b', 'Local coverage' + (latest ? ' · ' + latest.year : '')), number,
      node('span', $('metric').selectedOptions[0].textContent));
    const peer = i && pricing.regions.length === 2;
    const region = pricing.regions[peer ? 1 : 0];
    const amount = peer ? lastPrice?.b : lastPrice?.a;
    const price = node('strong', priced(amount));
    if (amount != null) price.append(node('small', '/mo'));
    regional.append(node('b', 'Regional price' + (lastPrice ? ' · ' + lastPrice.year : '')), price,
      node('span', pricePlan + ' · ' + region.code + ' ' + marketLabel(region.market)));
    values.append(local, regional);
    const towns = node('small');
    towns.className = 'towns';
    const edit = node('a', 'Change area');
    edit.className = 'edit';
    edit.href = '#editor-' + key;
    edit.setAttribute('aria-label', 'Change ' + locality(area));
    $('editor-' + key).querySelector('.editor-name').textContent = 'Area ' + key.toUpperCase() + ' · ' + locality(area);
    stat.replaceChildren(head, areaType, values, towns, edit);
  }
}

function gauge(rate) {
  const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  icon.setAttribute('aria-hidden', 'true');
  icon.setAttribute('viewBox', '0 0 40 40');
  const arc = document.createElementNS(icon.namespaceURI, 'circle');
  arc.setAttribute('cx', '20');
  arc.setAttribute('cy', '20');
  arc.setAttribute('r', '16');
  arc.setAttribute('pathLength', '100');
  icon.append(arc.cloneNode());
  if (rate > 0) {
    arc.setAttribute('stroke-dasharray', Math.min(100, rate * 100) + ' 100');
    icon.append(arc);
  }
  const bars = document.createElementNS(icon.namespaceURI, 'path');
  bars.setAttribute('d', 'M14 25v-2m6 2v-7m6 7V13');
  bars.setAttribute('stroke-width', '3');
  bars.setAttribute('stroke-linecap', 'round');
  icon.append(bars);
  return icon;
}

// Swap the actual areas and their survey markets. Reuse loaded rows, so a
// reversal never requests another file or sends the quote fields anywhere.
$('swap').onclick = () => {
  if (!place || !second) return;
  const left = areaID(place);
  const firstMarket = $('market').value, secondMarket = peerMarket();
  const peerMode = $('peer-market').value;
  const exchange = (a,b) => { [$(a).value,$(b).value] = [$(b).value,$(a).value]; };
  exchange('province', 'other');
  exchange('search', 'search-other');
  [places, otherPlaces] = [otherPlaces, places];
  [place, second] = [second, place];
  $('market').value = secondMarket;
  if (peerMode !== 'same') {
    $('peer-market').value = peerMode === 'auto' && firstMarket === defaultMarket(second) ? 'auto' : firstMarket;
  }
  status(matchCount(refreshFirstList(String(places.indexOf(place)))));
  updateOther(left);
  $('share-status').textContent = 'Areas swapped. The national comparison now follows the first market.';
};

$('copy').onclick = async () => {
  const link = $('share');
  if (!link.hasAttribute('href')) return;
  try {
    await navigator.clipboard.writeText(link.href);
    $('share-status').textContent = 'Comparison link copied. Private quotes stay in this tab.';
  } catch {
    link.focus();
    $('share-status').textContent = 'Use “Link to this comparison” to open or copy the public link.';
  }
};

for (const button of shortcuts) button.onclick = () => {
  const {metric, plan, speed = ''} = button.dataset;
  const service = speed ? 'Mobile' : 'Internet';
  const rows = baskets(service);
  if (!rows.some(row => row[3] === plan && row[4] === speed)) {
    $('share-status').textContent = 'This plan has no prices in the selected markets. Try another market.';
    return;
  }
  $('metric').value = metric;
  $('service').value = service;
  $('report-year').value = $('rank-year').value = '';
  updatePriceChoices({plan, speed});
};

function csv(value) {
  return '"' + String(value ?? '').replaceAll('"', '""') + '"';
}

function download() {
  const { coverage, pricing, other } = selectedSeries;
  const pricesByYear = new Map(pricing.rows.map(row => [row.year, row]));
  const coverageByYear = new Map(coverage.map(row => [row.year, row]));
  const years = [...new Set([...pricesByYear.keys(), ...coverageByYear.keys(), ...other.map(r=>r.year)])].sort((a, b) => a - b);
  const rows = [['Year', 'Province', 'Census subdivision', 'Subdivision code', 'Area', 'Reserve area', 'Coverage metric', 'Covered estimate', 'Base estimate', 'Coverage fraction', 'Pricing service', 'Pricing plan', 'Pricing market', 'Mobile speed', 'Province CAD/month', 'Canada CAD/month','Second province','Second subdivision','Second code','Second area','Second reserve area','Second covered estimate','Second base estimate','Second coverage fraction','Second pricing market','Second province CAD/month','Canada pricing market']];
  for (const year of years) {
    const area = coverageByYear.get(year);
    const cost = pricesByYear.get(year), peer=other.find(r=>r.year===year);
    rows.push([year, $('province').value, ...place.slice(0, 4), $('metric').selectedOptions[0].textContent,
      area?.covered, area?.base, area?.rate, $('service').value, $('plan').value, $('market').value, $('speed').value,
      cost?.a, pricing.regions.length===2?cost?.c:cost?.b,second?$('other').value:null,...(second?second.slice(0,4):[null,null,null,null]),peer?.covered,peer?.base,peer?.rate,second?peerMarket():null,second?(pricing.regions.length===2?cost?.b:cost?.a):null,$('market').value]);
  }
  const url = URL.createObjectURL(new Blob([rows.map(row => row.map(csv).join(',')).join('\r\n') + '\r\n'], { type: 'text/csv;charset=utf-8' }));
  const link = node('a');
  link.href = url;
  link.download = 'telecom-pulse.csv';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

$('province').addEventListener('change', selectProvince);
$('search').addEventListener('input', updatePlaces);
$('place').addEventListener('change', pickPlace);
$('metric').addEventListener('change', render);
$('zoom').addEventListener('change',render);
$('service').addEventListener('change', updatePriceChoices);
$('market').addEventListener('change', () => {
  if($('peer-market').value==='auto')$('peer-market').value='same';
  updatePriceChoices();
});
$('peer-market').addEventListener('change',updatePriceChoices);
$('plan').addEventListener('change', () => updateSpeedChoices());
$('speed').addEventListener('change', render);
$('export').addEventListener('click', download);

$('report-year').addEventListener('change', () => {choose('rank-year',$('report-year').value);rankPrices();showReports();});

$('other').onchange=()=>loadOther();
$('search-other').oninput=updateOther;
$('compare').onchange=()=>updateOther($('compare').value);
$('rank-year').onchange=rankPrices;

$('report-details').addEventListener('toggle',linkSelection);
try {
  [manifest, prices, histories] = await Promise.all([data('manifest'), data('pricing'), data('histories')]);
  $('province').replaceChildren(...Object.entries(manifest.provinces).map(([code, name]) => option(code, name)));
  $('metric').replaceChildren(...manifest.measures.map(([id,raw,label,base],i)=>{
    metricColumns[id]=[i+3,base,base===1?'Usual-resident dwellings':'Residents'];
    return option(id,label);
  }));
  $('other').replaceChildren(...Object.entries(manifest.provinces).map(([code,name])=>option(code,name)));
  $('province').value = startOxford ? 'NS' : 'BC';
  choose('province',query.get('province'));choose('metric',query.get('metric'));choose('service',query.get('service'));
  choose('peer-market',query.get('peer-market') || (query.has('market')?'same':'auto'));
  $('other').value='NS';choose('other',query.get('other'));
  $('zoom').checked=query.get('zoom')==='1';
  $('report-details').open=query.get('offers')==='1';
  if (startOxford) $('metric').value = 'gigabit';
  $('province').disabled = $('other').disabled = false;
  $('build-date').textContent = `CRTC Communications Market Reports · snapshot built ${manifest.built.slice(0, 10)}`;
  $('availability-download').href = manifest.availability;
  $('quote-source').href = $('pricing-download').href = manifest.pricing;
  await Promise.all([selectProvince(),loadOther(query.get('compare')||'1209034-large')]);
  updatePriceChoices();
  opening=false;
  const target = $(location.hash.slice(1));
  if (target && $('results').contains(target)) target.scrollIntoView();
} catch {
  status('The snapshot could not be loaded. Retry later or use the official sources below.', true);
}
