"""Rebuild the eleven unlisted faculty guides and their directory using Python 3."""
from pathlib import Path
from itertools import groupby
from html import escape
from urllib.parse import urlsplit
from collections import defaultdict
import json,re,unicodedata

ROOT = Path(__file__).resolve().parent
SITE = 'https://studyinmadinah.uk'
TABS = [('', 'Subjects by year'), ('books/', 'Books'), ('summary/', 'Summary')]
ORDER = 'sharia quran hadith creed arabic law computing engineering science business applied languages'.split()
ROLES = {'main':'Main reading','supporting':'Further reading','notes':'Course notes','example':'Example reading'}
FALLBACK = 'We could not verify an official semester-by-semester plan for this programme.'
NO_BOOKS = 'We could not verify any book titles in the university material available for this programme.'
IC = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M14 4h6v6m0-6-9 9"/><path d="M10 5H6a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-4"/></svg>'

def e(text):
    return escape(str(text or ''), quote=True)

def arabic(text):
    return f'<span class="arabic" lang="ar" dir="rtl">{e(text)}</span>' if text else ''

def note(text, cls='group-note'):
    return f'<p class="{cls}">{e(text)}</p>' if text else ''

def key(text):
    return re.sub(r'[^a-z0-9]+','-',unicodedata.normalize('NFKD',text).encode('ascii','ignore').decode().lower()).strip('-')

def icon(url,label,tip):
    if not url: return ''
    if urlsplit(url).scheme not in ['https','http']: raise ValueError(url)
    return f'<a class="reference-icon" href="{e(url)}" aria-label="{e(label)}">{IC}<span class="reference-tooltip" aria-hidden="true">{e(tip)}</span></a>'

def sources(groups):
    by_url={}
    for s in groups:
        if s and s.get('url'): by_url.setdefault(s['url'],s['label'])
    return ('<details class="sources"><summary>University sources</summary><ul>'+''.join(f'<li><a href="{e(u)}">{e(t)}</a></li>' for u,t in by_url.items())+'</ul></details>') if by_url else ''

def build_menu():
    path=ROOT/'faculties.html'
    html=path.read_text()
    card_pattern=r'<li class="faculty-card (\w+)">\s*.*?<span class="faculty-name">([^<]+)</span>\s*<span class="arabic" lang="ar" dir="rtl">([^<]+)</span>.*?</li>'
    cards=re.findall(card_pattern,html,re.S)
    assert len(cards)==len(ORDER)
    results=dict(zip(ORDER,cards))
    palette={k:(s,t) for k,s,t in re.findall(r'\.(\w+) \{ --shade: (#[a-f0-9]+); --tone: (#[a-f0-9]+);',html)}
    groups=[]
    for label,slugs in [('Islamic sciences',ORDER[:4]),('Other faculties',ORDER[4:])]:
        group_id=key(label)
        rows=[]
        for slug in slugs:
            colour,en,ar=results[slug]
            rows.append(f'<li class="faculty-card {colour}"><a class="faculty-choice" href="/faculties/{slug}/"><span class="faculty-name">{en}</span><span class="arabic" lang="ar" dir="rtl">{ar}</span></a></li>')
        groups.append(f'<section class="faculty-section" aria-labelledby="{group_id}"><h2 id="{group_id}">{label}</h2><ul class="faculty-grid">\n'+ '\n'.join(rows)+'</ul></section>')
    start=html.index('</p>',html.index('<p class="directory-intro">'))+4
    html=html[:start]+'\n'+'\n'.join(groups)+'\n  '+html[html.index('</main>',start):]
    html=html.replace('Explore the Sharīʿah curriculum and reading list at the Islamic University of Madinah.', 'Explore the subjects and reading lists of the faculties at the Islamic University of Madinah.')
    if '.faculty-section h2' not in html:
        html=html.replace('</style>', '''.faculty-section { margin-top: clamp(2.1rem, 4vw, 3.2rem); }
    .faculty-section + .faculty-section { padding-top: clamp(1.7rem, 3.5vw, 2.75rem); border-top: 1px solid var(--rule); }
    .faculty-section h2 { font-size: clamp(1.75rem, 3vw, 2.45rem); }
    .faculty-section .faculty-grid { margin-top: 1.05rem; }
    @media (min-width: 62rem) { .faculty-section:first-of-type .faculty-grid { grid-template-columns: repeat(4, minmax(0, 1fr)); } }
  </style>''')
    path.write_text(html)
    return results,palette

def course_table(title,courses):
    rows=[]
    for c in courses:
        name=c.get('name') or c.get('arabic')
        rows.append(f'<li class="course" data-row><div class="course-info"><strong class="course-title">{e(name)}</strong>{arabic(c.get("arabic")) if c.get("name") and c.get("arabic")!=name else ""}{note(c.get("note"),"note")}</div></li>')
    return f'<section class="semester" data-section><div class="semester-head"><h4>{e(title)}</h4></div><ul class="course-list">'+''.join(rows)+'</ul></section>'

def subjects(p,uid):
    out=[]
    years={}
    for sem in p.get('semesters',[]):
        n=sem['number']
        year=sem.get('year') or ((n+1)//2 if isinstance(n,int) and not p.get('levelsOnly') else '')
        years.setdefault(year,[]).append(sem)
    search=f'''<div class="search-box" data-program-search hidden><label for="{uid}-search">Find a subject</label><input id="{uid}-search" type="search" dir="auto" placeholder="Search in English or Arabic" autocomplete="off"><span class="search-status" aria-live="polite"></span></div>'''
    jumps=''.join(f'<a href="#{uid}-year-{y}">Year {e(y)}</a>' for y in years if y)
    if p.get('electiveGroups'): jumps+=f'<a href="#{uid}-electives">Electives</a>'
    if jumps: out.append(f'<nav class="year-jumps" aria-label="Browse this programme">{jumps}</nav>')
    if years: out.append(search)
    for year,semesters in years.items():
        out.append(f'<section class="plan-year" data-section id="{uid}-year-{e(year)}">')
        if year: out.append(f'<h3 class="plan-year-title">Year {e(year)}</h3>')
        for sem in semesters:
            sname=sem.get('label') or sem.get('name') or f'Semester {sem["number"]}'
            out.append(course_table(sname,sem['courses']))
        out.append('</section>')
    if p.get('electiveGroups'):
        out.append(f'<section class="plan-year" data-section id="{uid}-electives"><h3 class="plan-year-title">Electives</h3>')
        for g in p['electiveGroups']:
            out.append(course_table(g['name'],g['courses']))
        out.append('</section>')
    if not (years or p.get('electiveGroups') or p.get('note')): out.append(note(FALLBACK))
    return '<div data-search-scope>'+ '\n'.join(out)+'</div>'

def book_item(b,short=False,disambiguate=False,shared_note=None):
    title=b['title']
    role=ROLES[b['role']]
    bits=[role,b.get('scope') or b.get('course')]
    if b.get('page'):
        page=str(b['page'])
        bits.append(page if page.startswith(('p.','pp.','Page')) else ('pp. ' if re.search(r'[-,–]',page) else 'p. ')+page)
    tip=' · '.join(x for x in bits if x)
    link=icon(b.get('source'),f'University source for {title}. {tip}',tip)
    display_title=title+(' — '+b['author'] if disambiguate and b.get('author') else '')
    booktitle=f'<span class="{"summary-title" if short else "book-title"}" dir="auto">{e(display_title)}</span>'
    extra='' if short else ((arabic(b.get('arabic')) if b.get('arabic')!=title else '')+(f'<span class="author" dir="auto">{e(b["author"])}</span>' if b.get('author') else '')+note(b.get('note') if b.get('note')!=shared_note else None,'note'))
    return f'<li data-book-row class="{"summary-book" if short else "book"}"><div class="book-title-line">{booktitle}{link}</div>{extra}</li>'

def books(p,summary,uid):
    readings=p.get('readings',[])
    info=p.get('readingNote') or p.get('booksNote')
    if not readings: return note(info or NO_BOOKS)
    if summary:
        unique={}
        for b in readings:
            if b['role']=='main' and 'for consultation' not in (b.get('note') or '').lower():
                t=(b.get('arabic') or b['title']).casefold().strip().rstrip('.')
                au=(b.get('author') or '').casefold().strip().rstrip('.')
                unique.setdefault((t,au),b)
        counts=defaultdict(int)
        for b in unique.values(): counts[b['title'].casefold().strip()] += 1
        line=(note('Main course texts. Some classes study selected passages.')+'<ul class="summary-list">'+''.join(book_item(b,True,counts[b['title'].casefold().strip()]>1) for b in unique.values())+'</ul>' if unique else note('The available specifications identify further reading only.'))
        return line+note(info,'guide-footnote')
    groups=defaultdict(list)
    for b in readings: groups[b.get('course') or p['name']].append(b)
    out=['<div data-search-scope>',note(info,'reading-intro')]
    if len(readings)>6: out.append(f'<div class="search-box" data-program-search data-kind="book" hidden><label for="{uid}-book-query">Find a book</label><input id="{uid}-book-query" type="search" dir="auto" placeholder="Search by title, author or subject" autocomplete="off"><span class="search-status" aria-live="polite"></span></div>')
    for course,items in groups.items():
        out.append(f'<section class="reading-group" data-section><h3>{e(course)}</h3>')
        for role in ROLES:
            group=[b for b in items if b['role']==role]
            if not group: continue
            shared_note=group[0].get('note') if len(group)>1 and all(b.get('note')==group[0].get('note') for b in group) else None
            rows=note(shared_note,'note')+'<ul class="book-list">'+''.join(book_item(b,shared_note=shared_note) for b in group)+'</ul>'
            if role=='main': out.append(rows)
            else: out.append(f'<details class="further-reading" data-section><summary>{ROLES[role]}</summary>{rows}</details>')
        out.append('</section>')
    return '\n'.join(out)+'</div>'

def make_faculty(d,fac,tone,tab):
    slug=d['slug']; colour,en,ar=fac
    route='/faculties/'+slug+'/'
    kind,name=TABS[tab]
    permalink=route+kind
    progs=d.get('programs',[])
    title=en if tab==0 else f'{en} · {name}'
    desc=f'{name} at the Islamic University of Madinah’s {en} faculty.'
    template=(ROOT/'sharia-curriculum.html').read_text()
    common=template[template.index('<link rel="icon"'):template.index('</header>')+9]
    common=common.replace('</head>','<link rel="stylesheet" href="/faculty-programmes.css?v=1"><script defer src="/faculty-programmes.js?v=1"></script></head>').replace('Skip to subjects','Skip to guide')
    html=f'''---
layout: none
permalink: {permalink}
sitemap: false
---
<!doctype html>
<html lang="en-GB" data-theme="dark"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex, nofollow">
<title>{e(title)} | Study in Madinah</title><meta name="description" content="{e(desc)}"><meta name="theme-color" content="{tone[0]}">
<meta property="og:title" content="{e(title)} · Study in Madinah"><meta property="og:type" content="article"><meta property="og:url" content="{SITE}{permalink}"><meta property="og:image" content="{SITE}/university-emblem.png">
{common}
<main><div class="wrap hero programme-hero" style="--faculty-shade:{tone[0]};--faculty-tone:{tone[1]}"><div class="hero-copy"><div class="eyebrow"><span>Faculty guide</span> <bdi lang="ar" dir="rtl">{ar}</bdi></div><h1>{en}</h1></div><img class="hero-emblem" alt="" width="360" height="360" src="/university-emblem.png"></div>'''
    html+=f'<nav class="wrap tabs" aria-label="{en} guide">'+''.join(f'<a data-guide-tab href="{route}{k}"'+(' aria-current="page"' if k==kind else '')+f'>{n}</a>' for k,n in TABS)+'</nav><div class="wrap programme-wrap" id="guide" tabindex="-1">'
    ids=['programme-'+(key(p['name']) or str(i+1)) for i,p in enumerate(progs)]
    assert len(ids)==len(set(ids)), ids
    if len(progs)>1:
        html+='<nav class="programme-picker" aria-label="Choose a programme"><h2>Choose a programme</h2><div>'+''.join(f'<a class="programme-link" href="#{uid}">{e(p["name"])}</a>' for uid,p in zip(ids,progs))+'</div></nav>'
    if not progs:
        faculty_books=d.get('readingNote') or 'We could not verify a published reading list for this faculty.'
        html+=f'<section class="programme-panel"><h2>{"Study plan" if tab==0 else ("Books" if tab==1 else "Main texts")}</h2>'+ note((d.get('note') or FALLBACK) if tab==0 else faculty_books)
        if tab==0 and d.get('activities'):
            for a in d['activities']:
                html+=f'<section class="reading-group activity"><h3>{e(a["label"])}</h3><div class="book-title-line"><strong>{e(a["name"])}</strong>{icon(a["source"],"Open university training announcement","University announcement")}</div>{arabic(a["arabic"])}</section>'
        html+='</section>'
    elif d.get('note'):
        html+=note(d['note'],'reading-intro')
    for p,uid in zip(progs,ids):
        degree=p.get('degree','')
        if degree in {"Bachelor’s","Bachelor's"}: degree="Bachelor’s degree"
        hdr=icon(p.get('source'),f'University source for {p["name"]}','University programme or study plan')
        html+=f'<section class="programme-panel" data-programme id="{uid}"><div class="programme-heading"><p class="degree">{e(degree)}</p><div class="programme-title"><h2>{e(p["name"])}</h2>{hdr}</div>{arabic(p.get("arabic"))}</div>'
        if tab==0:
            html+=note(p.get('note'),'programme-note')
            if p.get('tracks'):
                html+='<h3 class="plan-year-title">Tracks</h3><ul>'+''.join('<li>'+e(t)+'</li>' for t in p['tracks'])+'</ul>'
            if p.get('catalogueSemesters'):
                cat=note(p.get('catalogueNote'),'programme-note')+subjects(dict(p,semesters=p['catalogueSemesters'],electiveGroups=[]),uid+'-catalogue')
                if p.get('handbookSemesters'):
                    html+=subjects(p,uid)
                    html+='<details class="earlier-plan"><summary>University course catalogue</summary>'+cat+'</details>'
                    handbook=dict(p,semesters=p['handbookSemesters'],electiveGroups=[])
                else:
                    html+='<div class="programme-title"><h3 class="plan-year-title">University course catalogue</h3>'+icon(p.get('catalogueSource'),'University course catalogue','Published subject table')+'</div>'+cat
                    handbook=p
                if p.get('portalSemesters'):
                    portal=dict(p,semesters=p['portalSemesters'],electiveGroups=[],levelsOnly=True)
                    html+='<details class="earlier-plan"><summary>Common requirements in the academic portal</summary>'+note(p.get('portalNote'),'programme-note')+subjects(portal,uid+'-portal')+'</details>'
                html+='<details class="earlier-plan"><summary>2023–24 handbook study plan</summary>'+note(p.get('handbookNote'),'programme-note')+subjects(handbook,uid+'-handbook')+'</details>'
            else: html+=subjects(p,uid)
        else:
            html+=books(p,summary=tab==2,uid=uid)
        html+=sources(p.get('sources',[])+d.get('sources',[]))+'</section>'
    if not progs: html+=sources(d.get('sources',[]))
    html+='</div></main>'+template[template.index('<footer class="footer">'):]
    dest=ROOT/(f'guide-{slug}'+('-'+kind.strip('/') if kind else '')+'.html')
    dest.write_text(html)

def main():
    menu,palette=build_menu()
    data=json.loads((ROOT/'_faculty-programmes.json').read_text())
    for d in data:
        fac=menu[d['slug']]
        for tab in range(3): make_faculty(d,fac,palette[fac[0]],tab)
if __name__=='__main__': main()
