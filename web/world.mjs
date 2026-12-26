import {drawer} from './drawer.mjs';
import {chart} from './compare.mjs?v=world';
import {sources, valid, comparison} from './model-drawer.mjs';

const $ = id => document.getElementById(id);
const descriptions = {
  internet:['IT.NET.USER.ZS', 'Share of people who used the internet in the previous three months. Coverage alone won’t tell you how many people went online.'],
  broadband:['IT.NET.BBND.P2', 'Fixed broadband subscriptions per 100 people, including businesses. One subscription may serve a whole household. Historical counts include speeds as low as 256 kbit/s.'],
  mobile:['IT.CEL.SETS.P2', 'Mobile voice subscriptions per 100 people, including active prepaid accounts. People can have more than one plan, so the figure can exceed 100.']
};
const pending = new Map();
let data, serial = 0;

function render(requestedYear) {
  const key = $('indicator').value;
  const a = $('world-a').value, b = $('world-b').value;
  const labels = [data.names[a],data.names[b]];
  const {rows,common} = comparison(data,a,b);
  const percent = key === 'internet';
  const unit = percent ? 'percentage points' : 'subscriptions per 100 people';
  const format = v => v == null ? '—' : v.toLocaleString('en-CA',{maximumFractionDigits:2}) + (percent?'%':'');
  const fixed = v => v.toLocaleString('en-CA',{maximumFractionDigits:2});
  const year = $('world-year');
  year.replaceChildren(...common.slice().reverse().map(r => new Option(r.year,r.year)));
  if (common.some(r => String(r.year) === requestedYear)) year.value = requestedYear;
  year.disabled = !common.length;
  chart($('world-plot'), rows, labels, false, false, format);
  $('name-a').textContent = labels[0];
  $('name-b').textContent = labels[1];
  $('gap-unit').textContent = 'Gap ('+unit+')';
  $('world-table').replaceChildren(...rows.slice().reverse().map(r => {
    const tr = document.createElement('tr');
    tr.dataset.year = r.year;
    tr.insertCell().textContent = r.year;
    tr.insertCell().textContent = format(r.a);
    tr.insertCell().textContent = format(r.b);
    tr.insertCell().textContent = r.a == null || r.b == null ? '—' : fixed(r.a-r.b);
    return tr;
  }));
  function inspect() {
    const selected = common.find(r => String(r.year) === year.value);
    const story = $('payphone-year');
    story.hidden = key !== 'mobile' || ![a,b].includes('CAN') || !selected ||
      !story.dataset.payphoneYears.split(',').includes(year.value);
    if (!story.hidden) {
      story.href = './lastpayphone/#year='+year.value+'&mode=homes&from=2013';
      story.textContent = 'See Canadian payphones per 10,000 households in '+year.value+' →';
    }
    const params = new URLSearchParams({indicator:key,a,b});
    if (selected) {
      const {a:x,b:y} = selected;
      params.set('year',selected.year);
      const gap = Math.abs(x-y);
      const amount = gap > 0 && gap < .005 ? 'Under 0.01' : fixed(gap);
      $('world-gap').textContent = labels[0]+' '+format(x)+' · '+labels[1]+' '+format(y)+'. '+amount+' '+unit+' apart.';
    } else {
      $('world-gap').textContent = 'No year has a figure for both places. Try a different pair or inspect the individual records.';
    }
    for (const row of $('world-table').rows) row.classList.toggle('current',row.dataset.year===year.value);
    for (const node of $('world-plot').querySelectorAll('[data-year]')) node.classList.toggle('current',node.dataset.year===year.value);
    $('world-share').href = $('world-link').href = '#world?'+params;
  }
  $('world-plot').onclick = event => {
    const point = event.target.closest('[data-year]');
    if (point) {
      year.value = point.dataset.year;
      inspect();
    }
  };
  year.onchange = inspect;
  inspect();
  $('world-data').href = '/datadrawer/?drawer='+key+'&id='+a+'#explore';
  $('world-checked').textContent = data.origin+' · checked '+data.checked.slice(0,10)+' · '+Object.keys(data.names).length+' economies and regions';
  $('world-results').hidden = false;
  $('world-swap').disabled = false;
}

async function choose(key,a,b,year) {
  const ticket = ++serial;
  $('indicator').value = key;
  $('world-swap').disabled = $('world-a').disabled = $('world-b').disabled = true;
  $('world-status').textContent = 'Loading annual records…';
  $('world-results').hidden = true;
  const [indicator,description] = descriptions[key];
  $('definition').textContent = description;
  $('indicator-source').href = 'https://data.worldbank.org/indicator/'+indicator;
  try {
    if (!pending.has(key)) pending.set(key,drawer(key,valid));
    const snapshot = await pending.get(key);
    if (ticket !== serial) return;
    data = snapshot;
    const names = Object.entries(data.names).sort((a,b)=>a[1].localeCompare(b[1],'en'));
    const first = Object.hasOwn(data.names,a) ? a : 'CAN';
    const second = Object.hasOwn(data.names,b) && b !== first ? b : (first==='GBR'?'CAN':'GBR');
    for (const [id,code] of [['world-a',first], ['world-b',second]]) {
      $(id).replaceChildren(...names.map(([k,v]) => new Option(v,k)));
      $(id).value = code;
      $(id).disabled = false;
    }
    $('world-status').textContent = (a && a!==first || b && b!==second) ? 'One selection was unavailable or repeated. Showing the pair above.' : '';
    render(year);
  } catch {
    pending.delete(key);
    if (ticket === serial) $('world-status').textContent = 'Annual records are unavailable. Try another measure or reload.';
  }
}

function switchView() {
  const [view,query] = location.hash.split('?');
  const world = view === '#world';
  $('international').hidden = !world;
  $('domestic').hidden = world;
  const current = world ? 'world-link' : view === '#quotes' ? 'quotes-link' : 'local-link';
  for (const id of ['world-link','quotes-link','local-link']) {
    if (id === current) $(id).setAttribute('aria-current','page');
    else $(id).removeAttribute('aria-current');
  }
  if (view === '#quotes' && !$('results').hidden) $('quotes').scrollIntoView();
  if (view === '#quotes' && $('results').hidden) $('locations').scrollIntoView();
  if (world) {
    const p = new URLSearchParams(query);
    choose(sources.includes(p.get('indicator')) ? p.get('indicator') : 'internet',p.get('a'),p.get('b'),p.get('year'));
  }
}
$('indicator').onchange = () => choose($('indicator').value,$('world-a').value,$('world-b').value);
for (const id of ['world-a','world-b']) $(id).onchange = () => {
  if ($('world-a').value === $('world-b').value) {
    $('world-swap').disabled = true;
    $('world-status').textContent = 'Choose two different places to see the comparison.';
    $('world-results').hidden = true;
    return;
  }
  $('world-status').textContent = '';
  render();
};
$('world-swap').onclick = () => {
  const a = $('world-a'), b = $('world-b');
  [a.value,b.value] = [b.value,a.value];
  render($('world-year').value);
};
addEventListener('hashchange',switchView);
switchView();
