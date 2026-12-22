import {fold} from './compare.mjs';

const field = document.getElementById('area-search');
const rows = [...document.querySelectorAll('#areas li')].map(item => ({
  item,
  label: fold(item.querySelector('a').textContent)
}));

function filter() {
  const term = fold(field.value);
  let found = 0;
  for (const {item, label} of rows) {
    item.hidden = !label.includes(term);
    if (!item.hidden) found++;
  }
  document.getElementById('found').textContent = found
    ? found.toLocaleString('en-CA') + ' of ' + rows.length.toLocaleString('en-CA') + ' shown'
    : 'No matches. Try a shorter search or clear the field.';
}

document.getElementById('directory-tools').hidden = false;
field.addEventListener('input', filter);
filter();
