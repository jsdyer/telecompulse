import {areaID,nameOf,fold,coverageFor,pair,markets,chart} from './compare.mjs';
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
function updateOther(wanted) {
  const term=fold($('search-other').value);
  const matches=otherPlaces.filter(p=>fold(nameOf(p)).includes(term));
  const previous=$('compare').value;
  $('compare').replaceChildren(...matches.map(p=>option(areaID(p),nameOf(p))));
  choose('compare',typeof wanted==='string'?wanted:previous);
  $('compare').disabled=!matches.length;
  second=matches.find(p=>areaID(p)===$('compare').value)||null;
  $('other-status').textContent=second?'The first area determines the provincial price survey below.':'No second area matches. Try a different name or code.';
  render();
}
async function loadOther(wanted) {
  const version=++otherVersion,province=$('other').value;
  second=null;otherPlaces=[];$('compare').replaceChildren();$('compare').disabled=true;
  $('search-other').disabled=true;$('other-status').textContent='Loading the second area…';render();
  try {
    if(!provinceCache.has(province))provinceCache.set(province,await data(province));
    if(version!==otherVersion)return;
    otherPlaces=provinceCache.get(province);
    $('search-other').disabled=false;
    $('search-other').value=typeof wanted==='string'?wanted.split('-')[0]:'';
    updateOther(wanted);
    if(typeof wanted==='string'&&second&&areaID(second)!==wanted){
      second=null;$('compare').value='';$('other-status').textContent='The linked second area was unavailable. Choose another.';render();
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

function updatePlaces() {
  const term = fold($('search').value);
  const previous = $('place').value;
  const options = places.map((p,index)=>({index,label:nameOf(p)}));
  const matched = options.filter(item => fold(item.label).includes(term));
  $('place').replaceChildren(...matched.map(item => option(String(item.index), item.label)));
  if (matched.some(item => String(item.index) === previous)) $('place').value = previous;
  $('place').disabled = !matched.length;
  if (!matched.length) {
    $('place').append(option('', 'No matching area'));
    place = null;
    $('share').removeAttribute('href');
    $('results').hidden = true;
    status('No areas match that search. Try a shorter subdivision name or code.');
    return;
  }
  status(`${counts.format(matched.length)} coverage areas. Each census subdivision can contain several area types.`);
  if(opening&&query.has('area')) {
    const match=places.findIndex(p=>areaID(p)===query.get('area'));
    if(match<0){place=null;$('place').value='';$('results').hidden=true;status('This linked area is unavailable. Search for another subdivision.',true);return;}
    $('place').value=String(match);
  }
  pickPlace();
}

async function selectProvince(oxford = false) {
  const request = ++generation;
  const province = $('province').value;
  place = null;
  $('share').removeAttribute('href');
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
    $('search').value = oxford === true ? '1211012' : ({ BC: 'Langley', NS: 'Halifax' })[province] ?? '';
    if(opening&&query.has('area'))$('search').value=query.get('area').split('-')[0];
    updatePlaces();
  } catch {
    if (request !== generation) return;
    $('place').replaceChildren(option('', 'Areas unavailable'));
    status('Coverage data could not be loaded. Try again after reloading.', true);
  }
}

function pickPlace() {
  place = places[Number($('place').value)];
  $('market').value = place[2] === 'Rural' ? 'Rural' : 'Urban';
  if(opening)choose('market',query.get('market'));
  updatePriceChoices();
}

function updatePriceChoices() {
  const service = $('service').value;
  const province = $('province').value;
  const market = $('market').value;
  const series = prices.filter(row => row[0] === service && [province, 'Canada'].includes(row[1]) && row[2] === market);
  const plans = [...new Set(series.map(row => row[3]))].sort(collator.compare);
  const current = $('plan').value;
  const preferred = service === 'Mobile' ? '20GB' : '50/10 Mbps';
  $('plan').replaceChildren(...plans.map(plan => option(plan, plan)));
  $('plan').disabled = !plans.length;
  if (plans.includes(current)) $('plan').value = current;
  else if (plans.includes(preferred)) $('plan').value = preferred;
  if(opening)choose('plan',query.get('plan'));
  updateSpeedChoices(series);
}

function updateSpeedChoices(filtered) {
  const service = $('service').value;
  const province = $('province').value;
  const market = $('market').value;
  const plan = $('plan').value;
  const series = filtered ?? prices.filter(row => row[0] === service && [province, 'Canada'].includes(row[1]) && row[2] === market);
  const tiers = [...new Set(series.filter(row => row[3] === plan).map(row => row[4]))].sort(collator.compare);
  const speed = $('speed').value;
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
  if(second){q.set('other',$('other').value);q.set('compare',areaID(second));}
  for(const id of ['metric','service','market','plan','speed','rank-year','report-year'])if($(id).value)q.set(id,$(id).value);
  if($('report-details').open)q.set('offers','1');
  if(second)$('share').href='?'+q;else $('share').removeAttribute('href');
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
  const max=Math.max(1,...ranked.map(r=>r[1]));
  const nodes=ranked.map(([code,value])=>{
    const row=node('div'),bar=node('progress');
    const label=manifest.provinces[code]||code;
    if(code==='Canada')row.className='national';
    bar.max=max;bar.value=value;bar.setAttribute('aria-label',label+' '+dollars.format(value));
    const markers=[code===$('province').value?'first':'',second&&code===$('other').value?'second':''].filter(Boolean);
    row.append(node('span',label+(markers.length?' · '+markers.join(' and ')+' area':'')),bar,node('strong',dollars.format(value)));
    return row;
  });
  const missing=Object.keys(manifest.provinces).filter(code=>!ranked.some(([c])=>c===code));
  if(missing.length)nodes.push(node('p','No published average for '+missing.map(c=>manifest.provinces[c]).join(', ')+'.'));
  $('ranking').replaceChildren(...nodes);
  linkSelection();
}
function priceRows() {
  const province = $('province').value;
  const values = new Map();
  for (const [service, area, market, plan, tier, year, price] of prices) {
    if (service !== $('service').value || market !== $('market').value || plan !== $('plan').value || tier !== $('speed').value) continue;
    if (area !== province && area !== 'Canada') continue;
    const observation = values.get(year) ?? { year };
    observation[area === province ? 'province' : 'canada'] = price;
    values.set(year, observation);
  }
  return [...values.values()].sort((a, b) => a.year - b.year);
}

function emptyRow(message) {
  const row = node('tr');
  const cell = node('td', message);
  cell.colSpan = 3;
  row.append(cell);
  return row;
}

async function showReports() {
  if (!$('report-details').open) return;
  const province = $('province').value;
  const market = $('market').value;
  const plan = $('plan').value;
  const speed = $('speed').value;
  const year = Number($('report-year').value);
  const version = generation;
  if (!reportCache.has(province)) {
    reportCache.set(province, data('prices-' + province).catch(error => {
      reportCache.delete(province);
      throw error;
    }));
  }
  $('report-summary').textContent = 'Loading provider reports…';
  $('report-rows').replaceChildren();
  try {
    const reports = await reportCache.get(province);
    if (version !== generation || market !== $('market').value || plan !== $('plan').value ||
        speed !== $('speed').value || year !== Number($('report-year').value)) return;
    const selected = reports.filter(row => row[0] === year && (market === 'National' || market === row[1]) && plan === row[2] && speed === row[3]);
    const offers = new Map();
    for (const [, , , , community, brand, price] of selected) {
      const key = JSON.stringify([brand, price]);
      if (!offers.has(key)) offers.set(key, {brand, price, communities: new Set()});
      offers.get(key).communities.add(community);
    }
    $('report-summary').textContent = selected.length
      ? selected.length + ' provincial source rows. Identical offers are grouped by provider and price. The averages above come directly from the CRTC averages table.'
      : 'The detailed price file has no matching provincial offers for this selection.';
    const rows = [...offers.values()].sort((a, b) => a.price - b.price || collator.compare(a.brand, b.brand)).map(offer => {
      const tr = node('tr');
      tr.append(node('th', offer.brand), node('td', dollars.format(offer.price)), node('td', [...offer.communities].sort(collator.compare).join(', ')));
      return tr;
    });
    $('report-rows').replaceChildren(...rows);
  } catch {
    if (version === generation) $('report-summary').textContent = 'The detailed price file could not be loaded. The published averages are available above.';
  }
}

function render() {
  if (!place) return;
  $('results').hidden = false;
  const provinceName = manifest.provinces[$('province').value];
  $('price-province').textContent = provinceName;
  const coverage = coverageRows();
  const pricing = priceRows();
  selectedSeries = { coverage, pricing };
  const marketName = $('market').selectedOptions[0].textContent;
  const pricePlan = [$('plan').value, $('speed').value].filter(Boolean).join(' · ');
  $('pricing-scope').textContent = marketName + ' survey averages for ' + provinceName + ' and Canada, in CAD per month. These describe the surveyed communities in each market.';
  const gap = year => coverage.some(row => row.year === year && row.base > 0 && row.covered == null);
  $('oxford-note').hidden = !(place[1] === '1211012' && place[2] === 'Rural' && $('metric').value === 'gigabit' && gap(2022) && gap(2023));
  const priorYear = $('report-year').value;
  const yearOptions = pricing.filter(row => row.province != null).map(row => row.year).toReversed();
  $('report-year').replaceChildren(...yearOptions.map(year => option(String(year), year)));
  if (yearOptions.includes(Number(priorYear))) $('report-year').value = priorYear;
  if(opening)choose('report-year',query.get('report-year'));
  showReports();
  const other=coverageFor(second,metricColumns[$('metric').value]);
  selectedSeries.other=other;
  const paired=pair(coverage,other,'rate');
  chart($('coverage-chart'),paired,[nameOf(place),second?nameOf(second):'Second area unavailable']);
  const common=paired.findLast(r=>r.a!=null&&r.b!=null);
  const delta=common?(common.a-common.b)*100:null;
  $('difference').textContent=common?common.year+' · The first area was '+(Math.abs(delta)<.005?'within 0.005 percentage points of the second area.':counts.format(Math.abs(delta))+' percentage points '+(delta>0?'above':'below')+' the second area.'):'No year has usable coverage estimates for both areas.';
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
  const priceChart=pair(pricing.map(r=>({year:r.year,v:r.province})),pricing.map(r=>({year:r.year,v:r.canada})),'v');
  chart($('price-chart'),priceChart,[provinceName,'Canada'],true);
  const latest=priceChart.findLast(r=>r.a!=null&&r.b!=null);
  $('price-gap').textContent=latest?latest.year+' · '+provinceName+' averaged '+(latest.a===latest.b?'the same as Canada.':dollars.format(Math.abs(latest.a-latest.b))+' per month '+(latest.a>latest.b?'above':'below')+' Canada.'):'No matching year for both price averages.';
  const previous=$('rank-year').value;
  const available=[...new Set(prices.filter(r=>r[0]===$('service').value&&r[2]===$('market').value&&r[3]===$('plan').value&&r[4]===$('speed').value).map(r=>r[5]))].sort((a,b)=>b-a);
  $('rank-year').replaceChildren(...available.map(y=>option(String(y),y)));
  choose('rank-year',opening?query.get('rank-year'):previous);
  rankPrices();
  const priced = value => value == null ? '—' : dollars.format(value);
  const pricingTable = pricing.toReversed().map(row => {
    const tr = node('tr');
    const year=node('th',row.year);
    if(row.province!=null){
      const inspect=node('button',row.year);
      inspect.className='year-link';
      inspect.setAttribute('aria-label','Inspect '+row.year+' provider offers and regional prices');
      inspect.onclick=()=>{
        choose('rank-year',String(row.year));choose('report-year',String(row.year));
        $('report-details').open=true;
        rankPrices();showReports();
        $('report-year').focus();
      };
      year.replaceChildren(inspect);
    }
    tr.append(year,node('td', priced(row.province)),node('td', priced(row.canada)));
    tr.firstChild.scope = 'row';
    return tr;
  });
  $('pricing').replaceChildren(...(pricingTable.length ? pricingTable : [emptyRow('No observations for this plan and market.')]));
  const currentCoverage = coverage.findLast(row => row.rate != null);
  const currentProvince = pricing.findLast(row => row.province != null);
  const currentNational = pricing.findLast(row => row.canada != null);
  const stats = [
    [currentCoverage ? percent.format(currentCoverage.rate) : '—', `${$('metric').selectedOptions[0].textContent} · ${place[0]} ${place[2]}${currentCoverage ? ` · ${currentCoverage.year}` : ''}`],
    [priced(currentProvince?.province), `${provinceName} · ${marketName} · ${pricePlan}${currentProvince ? ` · ${currentProvince.year}` : ''}`],
    [priced(currentNational?.canada), `Canada · ${marketName} · ${pricePlan}${currentNational ? ` · ${currentNational.year}` : ''}`],
  ];
  $('stats').replaceChildren(...stats.map(([value, label]) => {
    const stat = node('div');
    stat.className = 'stat';
    stat.append(node('strong', value), node('span', label));
    return stat;
  }));
}

function csv(value) {
  return '"' + String(value ?? '').replaceAll('"', '""') + '"';
}

function download() {
  const { coverage, pricing, other } = selectedSeries;
  const pricesByYear = new Map(pricing.map(row => [row.year, row]));
  const coverageByYear = new Map(coverage.map(row => [row.year, row]));
  const years = [...new Set([...pricesByYear.keys(), ...coverageByYear.keys(), ...other.map(r=>r.year)])].sort((a, b) => a - b);
  const rows = [['Year', 'Province', 'Census subdivision', 'Subdivision code', 'Area', 'Reserve area', 'Coverage metric', 'Covered estimate', 'Base estimate', 'Coverage fraction', 'Pricing service', 'Pricing plan', 'Pricing market', 'Mobile speed', 'Province CAD/month', 'Canada CAD/month','Second province','Second subdivision','Second code','Second area','Second reserve area','Second covered estimate','Second base estimate','Second coverage fraction']];
  for (const year of years) {
    const area = coverageByYear.get(year);
    const cost = pricesByYear.get(year), peer=other.find(r=>r.year===year);
    rows.push([year, $('province').value, ...place.slice(0, 4), $('metric').selectedOptions[0].textContent,
      area?.covered, area?.base, area?.rate, $('service').value, $('plan').value, $('market').value, $('speed').value,
      cost?.province, cost?.canada,second?$('other').value:null,...(second?second.slice(0,4):[null,null,null,null]),peer?.covered,peer?.base,peer?.rate]);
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
$('service').addEventListener('change', updatePriceChoices);
$('market').addEventListener('change', updatePriceChoices);
$('plan').addEventListener('change', () => updateSpeedChoices());
$('speed').addEventListener('change', render);
$('export').addEventListener('click', download);
$('report-details').addEventListener('toggle', showReports);
$('report-year').addEventListener('change', showReports);

$('other').onchange=()=>loadOther();
$('search-other').oninput=updateOther;
$('compare').onchange=()=>updateOther($('compare').value);
$('rank-year').onchange=rankPrices;
$('report-year').addEventListener('change',linkSelection);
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
  $('other').value='NS';choose('other',query.get('other'));
  $('report-details').open=query.get('offers')==='1';
  if (startOxford) $('metric').value = 'gigabit';
  $('province').disabled = false;
  $('build-date').textContent = `CRTC Communications Market Reports · snapshot built ${manifest.built.slice(0, 10)}`;
  $('availability-download').href = manifest.availability;
  $('pricing-download').href = manifest.pricing;
  await Promise.all([selectProvince(startOxford),loadOther(query.get('compare')||'1209034-large')]);
  opening=false;
} catch {
  status('The snapshot could not be loaded. Retry later or use the official sources below.', true);
}
