"""Build linked CRTC subdivision histories from the same data as the browser."""
from html import escape as e
import json
from urllib.parse import urlencode
from xml.etree import ElementTree as ET

BASE='https://coolcode.ca/telecompulse/'

def area_id(row):
    return row[1]+'-'+row[2].split()[0].lower()+('-reserve' if row[3] else '')

def publish(stage,provinces,measures):
    histories=[]
    urls=ET.Element('urlset',xmlns='http://www.sitemaps.org/schemas/sitemap/0.9')
    def add(path):
        ET.SubElement(ET.SubElement(urls,'url'),'loc').text=BASE+path
    add('')
    add('lastpayphone/')
    add('long-distance/')
    def page(path,title,desc,body):
        folder=stage/path
        folder.mkdir(parents=True,exist_ok=True)
        add(path)
        back='../'*path.count('/')
        if body.startswith('<ul'):
            label='Find a province or territory' if path=='areas/' else 'Find a subdivision by name or code'
            body=(f'<div id="directory-tools" hidden><label>{label}<input type="search" id="area-search" autocomplete="off" aria-controls="areas"></label>'
                  '<p id="found" class="small" role="status"></p></div>'
                  +body.replace('<ul','<ul id="areas"',1)+f'<script type="module" src="{back}directory.mjs"></script>')
        (folder/'index.html').write_text(f'''<!doctype html><html lang="en-CA"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{e(title)} · Telecom Pulse</title><meta name="description" content="{e(desc)}"><link rel="canonical" href="{BASE+path}">
<meta property="og:title" content="{e(title)}"><meta property="og:description" content="{e(desc)}"><meta property="og:url" content="{BASE+path}">
<meta name="theme-color" content="#050e36"><link rel="icon" href="{back}phone.svg" type="image/svg+xml">
<link rel="stylesheet" href="{back}style.css?v=8"><script defer src="/assets/tool-metrics.js" referrerpolicy="no-referrer"></script></head>
<body data-tool-id="telecompulse" class="directory"><header><div class="wrap mast"><a href="{back}" class="identity"><img src="{back}phone.svg" alt="" width="42" height="42">Telecom Pulse</a><a href="{back}areas/">All coverage areas</a></div></header><main class="wrap"><p class="eyebrow">Coverage histories</p><h1>{e(title)}</h1><p>{e(desc)}</p>{body}
<p>CRTC Table 9 estimates service availability. Broadband percentages use usual-resident dwellings. Mobile percentages use residents. Each area type and reserve flag stays separate. A dash means there is no usable estimate. The CRTC describes 2025 high-speed broadband figures as preliminary.</p>
<p><a href="https://open.canada.ca/data/en/dataset/bd41f23a-6dbc-45ee-9419-422153aff567">CRTC source tables</a> · <a href="https://open.canada.ca/en/open-government-licence-canada">Open Government Licence – Canada</a> · By Jeffrey Dyer</p><p data-coolcode-commitments>No CoolCode account · No ads · <a href="/about/#our-commitments">How CoolCode works</a></p></main></body></html>''',encoding='utf-8')
    links=[]
    for province,name in provinces.items():
        places=json.loads((stage/'data'/f'{province}.json').read_text())
        groups={}
        for row in places: groups.setdefault(row[1],[]).append(row)
        links.append(f'<li><a href="{province.lower()}/">{e(name)}</a> · {len(groups):,} subdivisions</li>')
        items=[]
        for code,rows in groups.items():
            label={'5915001':'Langley Township','5915002':'Langley City'}.get(code,rows[0][0])
            usable=any(year[base] and year[i+3] is not None for row in rows for year in row[4] for i,(_,_,_,base) in enumerate(measures))
            if not usable:
                for row in rows:
                    params=urlencode(dict(province=province,area=area_id(row)))
                    items.append(f'<li><a href="../../?{e(params)}">{e(label)} · {code} · {e(row[2])}</a> · No usable rate</li>')
                continue
            items.append(f'<li><a href="{code}/">{e(label)} · {code}</a> ({len(rows)})</li>')
            histories.append(code)
            sections=[]
            for row in rows:
                scope=row[2]+(' · reserve area' if row[3] else ' · outside reserve areas')
                params=urlencode(dict(province=province,area=area_id(row)))
                history=''
                for year,*values in reversed(row[4]):
                    cells=[]
                    for i,(_,_,_,base) in enumerate(measures[:4]):
                        num,den=values[i+2],values[base-1]
                        cells.append(f'{num/den:.2%}' if num is not None and den else '—')
                    history+=f'<tr><th>{year}</th>'+''.join(f'<td>{v}</td>' for v in cells)+'</tr>'
                latest=[]
                for i,(_,raw,title,base) in enumerate(measures):
                    obs=next((y for y in reversed(row[4]) if y[base] and y[i+3] is not None),None)
                    if obs:
                        latest.append(f'<tr><th>{e(title)}</th><td>{obs[0]}</td><td>{obs[i+3]/obs[base]:.2%}</td></tr>')
                more=('<details><summary>Latest available estimate for each reported measure</summary><div class="table-wrap"><table><thead><tr><th>Measure</th><th>Year</th><th>Coverage</th></tr></thead><tbody>'+''.join(latest)+'</tbody></table></div></details>') if latest else '<p>No usable rate for this area.</p>'
                sections.append(f'<section class="panel"><h2>{e(scope)}</h2><a href="../../../?{e(params)}">Compare this area, more speeds and survey prices</a><div class="table-wrap"><table><thead><tr><th>Year</th><th>Unlimited 50/10 Mbps</th><th>Gigabit</th><th>LTE</th><th>5G</th></tr></thead><tbody>{history}</tbody></table></div>{more}</section>')
            page(f'areas/{province.lower()}/{code}/',f'{label}, {province} broadband and mobile availability · {code}',
                 f'Explore annual CRTC coverage estimates in {label}, {name}. Select an area to compare another community or inspect provincial plan prices.',
                 f'<p><a href="../">More subdivisions in {e(name)}</a></p>'+''.join(sections))
        page(f'areas/{province.lower()}/',name+' broadband and mobile coverage by community',
             'Choose a census subdivision. The number in parentheses counts its separate statistical areas.',
             '<ul class="place-list">'+''.join(items)+'</ul>')
    page('areas/','Canadian broadband and mobile coverage histories','Choose a province or territory to browse local CRTC estimates by census subdivision.','<ul class="place-list">'+''.join(links)+'</ul>')
    (stage/'data'/'histories.json').write_text(json.dumps(histories))
    ET.ElementTree(urls).write(stage/'sitemap.xml',encoding='utf-8',xml_declaration=True)
