(() => {
  'use strict';
  const main = document.getElementById('main'), saveState = document.getElementById('save-state');
  const names = {E:'Economics', B:'Business', F:'French', S:'Study skills'};
  const hub = '/folio/';
  const localKey = 'folio.desk.progress.v1';
  let desk = null, progress = {done:{}, own:{}}, pending = {done:{}, own:{}}, saving = false, timer = null, shownVideos = 24;

  function el(tag, props, ...children) {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(props || {})) {
      if (v == null || v === false) continue;
      if (k === 'class') node.className = v;
      else if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
      else if (k in node && typeof v !== 'string') node[k] = v;
      else node.setAttribute(k, v === true ? '' : v);
    }
    node.append(...children.flat(3).filter(c => c != null && c !== false && c !== ''));
    return node;
  }
  function safe(raw) {
    try { const u = new URL(raw, location.origin); return u.protocol === 'https:' && !u.username ? u.href : ''; } catch { return ''; }
  }
  function ext(label, url, cls) {
    const href = folioVault.school(safe(url));
    return href ? el('a', {href, class:cls, target:'_blank', rel:'noopener noreferrer'}, label) : el('span', {}, label);
  }
  const link = (label, query, cls) => el('a', {href:'/folio/desk/' + (query ? '?' + query : ''), class:cls, 'data-in':'1'}, label);
  const fold = v => String(v || '').normalize('NFKD').replace(/[^\x00-\x7f]/g, '').toLowerCase();

  // Time. Every exam time is a London wall-clock time, whatever the device is set to.
  const londonFormat = new Intl.DateTimeFormat('en-GB', {timeZone:'Europe/London', hourCycle:'h23', year:'numeric', month:'2-digit', day:'2-digit', hour:'2-digit', minute:'2-digit', second:'2-digit'});
  function londonParts(ms) {
    const p = Object.fromEntries(londonFormat.formatToParts(new Date(ms)).map(x => [x.type, x.value]));
    return {date:p.year + '-' + p.month + '-' + p.day, wall:Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second)};
  }
  function londonTime(date, time) {
    const [y, m, d] = date.split('-').map(Number), [h, n] = time.split(':').map(Number);
    const wall = Date.UTC(y, m - 1, d, h, n);
    return wall - (londonParts(wall).wall - wall);
  }
  const dayNumber = date => Date.parse(date + 'T00:00:00Z') / 864e5;
  const now = () => Date.now() + (window.folioClockOffset || 0);
  function examTimes(exam) {
    const own = progress.own[exam.id] || {};
    const start = own.start || exam.start || '';
    const from = start ? londonTime(exam.date, start) : 0;
    return {start, from, to:from && exam.minutes ? from + exam.minutes * 6e4 : 0, room:own.room || exam.room || '', seat:own.seat || exam.seat || '', note:own.note || ''};
  }
  function examState(exam, at) {
    const t = examTimes(exam), today = londonParts(at).date;
    if (t.to ? at >= t.to : today > exam.date) return 'finished';
    if (t.from && at >= t.from) return 'progress';
    return today === exam.date ? 'today' : 'ahead';
  }
  const clock = ms => new Date(ms).toLocaleTimeString('en-GB', {hour:'2-digit', minute:'2-digit', timeZone:'Europe/London'});
  const longDate = d => new Date(d + 'T12:00:00Z').toLocaleDateString('en-GB', {weekday:'long', day:'numeric', month:'long', year:'numeric', timeZone:'UTC'});
  const plural = (n, word) => n + ' ' + word + (n === 1 ? '' : 's');
  const duration = m => (m >= 60 ? Math.floor(m / 60) + 'h' : '') + (m % 60 ? (m >= 60 ? ' ' : '') + (m % 60) + 'm' : '');
  function countdown(exam, at) {
    const t = examTimes(exam), state = examState(exam, at);
    if (state === 'finished') return 'Finished';
    if (state === 'progress') return t.to ? 'In progress · about ' + plural(Math.max(1, Math.ceil((t.to - at) / 6e4)), 'minute') + ' left' : 'In progress';
    const days = dayNumber(exam.date) - dayNumber(londonParts(at).date);
    if (state === 'today') {
      if (!t.from) return 'Today';
      const mins = Math.max(1, Math.ceil((t.from - at) / 6e4));
      return 'Today · starts in ' + (mins >= 60 ? Math.floor(mins / 60) + 'h ' : '') + (mins % 60 ? mins % 60 + 'm' : '');
    }
    if (days === 1) return 'Tomorrow' + (t.start ? ' at ' + t.start : '');
    if (t.from && days <= 7) { const hours = Math.floor((t.from - at) / 36e5); return Math.floor(hours / 24) ? plural(Math.floor(hours / 24), 'day') + ' ' + hours % 24 + 'h to go' : hours + 'h to go'; }
    return plural(days, 'day') + ' to go';
  }

  // Progress: saved on this device first, then merged with the owner's private copy.
  function merge(a, b) {
    for (const [k, v] of Object.entries(b.done || {})) if (!a.done[k] || v[1] >= a.done[k][1]) a.done[k] = v;
    for (const [k, v] of Object.entries(b.own || {})) if (!a.own[k] || v.t >= a.own[k].t) a.own[k] = v;
  }
  function keepLocal() { try { localStorage.setItem(localKey, JSON.stringify({progress, pending})); } catch { /* The server copy still works. */ } }
  function loadLocal() {
    try {
      const saved = JSON.parse(localStorage.getItem(localKey) || 'null');
      if (saved) { merge(progress, saved.progress); merge(pending, saved.pending); }
    } catch { /* Start from the server copy. */ }
  }
  const isDone = key => Boolean(progress.done[key]?.[0]);
  async function call(path, body) {
    const controller = new AbortController(), limit = setTimeout(() => controller.abort(), 20000);
    try {
      const r = await fetch(path, {credentials:'same-origin', cache:'no-store', signal:controller.signal, method:body ? 'POST' : 'GET',
        headers:Object.assign({Accept:'application/json'}, body ? {'Content-Type':'application/json'} : {}), body:body ? JSON.stringify(body) : undefined});
      const isJson = r.headers.get('content-type')?.includes('application/json');
      if (r.status === 401 || r.status === 403 || !isJson) throw Object.assign(new Error('Open Folio with your private link, then try again.'), {signIn:true});
      const data = await r.json();
      if (!r.ok) throw new Error(data.error || 'That could not be saved.');
      return data;
    } finally { clearTimeout(limit); }
  }
  function savedText() {
    if (!folioSync.user) return 'Progress saved on this device. Log in to save it everywhere.';
    return folioSync.synced ? 'Progress saved to ' + folioSync.user.toUpperCase() + '.' : 'Saved on this device. It will save to ' + folioSync.user.toUpperCase() + ' when you’re back online.';
  }
  // Pick up ticks made on another device, without interrupting a video.
  let pulled = Date.now();
  async function pull(force) {
    if (!desk || !folioSync.user || (!force && Date.now() - pulled < 20000)) return;
    pulled = Date.now();
    const before = JSON.stringify(progress.done);
    try { merge(progress, await call('/api/progress')); } catch { return; }
    keepLocal(); saveState.textContent = savedText();
    if (JSON.stringify(progress.done) !== before && !main.querySelector('iframe') && !main.contains(document.activeElement?.closest('form,input'))) render(false);
  }
  async function push() {
    if (saving || !(Object.keys(pending.done).length + Object.keys(pending.own).length)) return;
    saving = true;
    const sent = JSON.parse(JSON.stringify(pending));
    try {
      merge(progress, await call('/api/progress', sent));
      for (const part of ['done', 'own']) for (const k of Object.keys(sent[part])) if (JSON.stringify(sent[part][k]) === JSON.stringify(pending[part][k])) delete pending[part][k];
      saveState.textContent = savedText();
    } catch (error) {
      saveState.textContent = 'Saved on this device.';
    } finally { saving = false; keepLocal(); }
  }
  function record(part, key, value) { progress[part][key] = value; pending[part][key] = value; keepLocal(); push(); }

  const params = () => new URLSearchParams(location.search);
  function go(query, replace) {
    history[replace ? 'replaceState' : 'pushState'](null, '', '/folio/desk/' + (query ? '?' + query : ''));
    render(!replace);
  }
  const topicsOf = exam => (exam.topics || []).flatMap(g => g.items);
  const topicKey = (exam, item) => exam.id + ':' + item.id;
  const guideOf = id => desk.guides.find(g => g.id === id);
  function tally(exam) {
    const all = topicsOf(exam);
    return {all:all.length, done:all.filter(i => isDone(topicKey(exam, i))).length};
  }
  const series = name => desk.exams.filter(e => e.series === name).sort((a, b) => (a.date + (a.start || '')).localeCompare(b.date + (b.start || '')));
  function facts(exam) {
    const t = examTimes(exam), rows = [['Date', longDate(exam.date)]];
    if (t.start) rows.push([exam.startLabel || 'Start', t.start]); else if (exam.session) rows.push(['National session', exam.session]);
    if (exam.minutes) rows.push(['Length', duration(exam.minutes)]);
    if (t.to && !exam.hideEnd) rows.push(['Finish (calculated)', clock(t.to)]);
    if (t.room) rows.push(['Room', t.room]);
    if (t.seat) rows.push(['Seat', t.seat]);
    if (exam.code) rows.push(['Code', exam.code]);
    return el('dl', {class:'facts'}, rows.map(([k, v]) => el('div', {}, el('dt', {}, k), el('dd', {}, v))));
  }
  const notes = list => list?.length ? el('div', {class:'note'}, list.map(n => el('p', {}, n))) : null;
  function tag(exam, at) {
    const s = examState(exam, at);
    return s === 'ahead' ? null : el('span', {class:'tag ' + (s === 'finished' ? 'past' : 'live')}, {today:'Today', progress:'In progress', finished:'Finished'}[s]);
  }

  let mockPlan = null, mockLoading = false, mockError = '';
  function examsView(at) {
    const mocks = series('mock'), summer = series('summer');
    const mocksOver = mocks.every(e => examState(e, at) === 'finished');
    const chosen = params().get('series') === 'summer' || (mocksOver && params().get('series') !== 'mock') ? 'summer' : 'mock';
    const list = chosen === 'mock' ? mocks : summer;
    const next = list.find(e => examState(e, at) !== 'finished');
    const same = next ? list.filter(e => e.date === next.date && e.session && e.session === next.session) : [];
    const hero = next ? el('section', {class:'next', 'aria-labelledby':'next-title'},
      el('p', {class:'eyebrow'}, chosen === 'mock' ? 'Next mock' : 'Next summer exam'),
      el('h1', {id:'next-title'}, same.length > 1 ? same.map(e => e.title).join(' and ') : next.title),
      el('p', {class:'count', 'data-count':next.id}, countdown(next, at)), facts(same.length > 1 ? Object.assign({}, next, {code:same.map(e => e.code).join(' and '), minutes:same.reduce((n, e) => n + e.minutes, 0)}) : next),
      el('div', {class:'row-actions'}, (same.length > 1 ? same : [next]).map((e, i) => link(same.length > 1 ? 'Revise ' + e.title : 'Revise for this exam', 'view=exam&id=' + e.id, 'action' + (i ? '' : ' primary')))))
      : el('section', {class:'next'}, el('h1', {}, chosen === 'mock' ? 'Mocks finished' : 'Exams finished'), el('p', {class:'lead'}, 'Your timetable is kept below.'));
    return [hero,
      chosen === 'mock' ? el('a', {class:'mock-entry', href:'/folio/desk/?view=mocks', 'data-in':'1'}, el('span', {}, el('b', {}, 'January mocks: complete revision plan'), el('span', {}, 'All five exams, original teacher sheets and one revision checklist.')), el('span', {'aria-hidden':'true'}, '→')) : null,
      el('div', {class:'switch', role:'group', 'aria-label':'Exam series'}, [['mock', 'January 2027 mocks'], ['summer', 'Summer 2027 A-levels']].map(([id, label]) => el('a', {href:'/folio/desk/?series=' + id, 'data-in':'1', 'aria-current':String(id === chosen)}, label))),
      chosen === 'summer' && desk.clash ? notes([desk.clash]) : null,
      el('ol', {class:'exam-list'}, list.map(e => {
        const t = examTimes(e), n = tally(e), date = new Date(e.date + 'T12:00:00Z');
        return el('li', {}, el('time', {class:'day', datetime:e.date}, el('b', {}, String(date.getUTCDate())), el('span', {}, date.toLocaleDateString('en-GB', {month:'short', timeZone:'UTC'}))),
          el('div', {}, el('h3', {}, e.title + ' ', tag(e, at)),
            el('span', {class:'sub'}, [date.toLocaleDateString('en-GB', {weekday:'long', timeZone:'UTC'}), e.slot, t.start || (e.session ? e.session + ' session' : ''), duration(e.minutes), t.room && 'Room ' + t.room, t.seat && 'Seat ' + t.seat, e.code].filter(Boolean).join(' · ')),
            n.all ? el('span', {class:'sub'}, n.done + ' of ' + n.all + ' topics ticked') : null),
          link('Revise', 'view=exam&id=' + e.id, 'action'));
      })),
      chosen === 'summer' && desk.summerSources ? el('div', {class:'source'}, el('h2', {}, 'Where these dates come from'), sourceList(desk.summerSources)) : null,
      tools()];
  }
  // Unified mock plan. The original desk topics and progress are reused;
  // teacher-specific supplementary materials stay in separate owner storage.
  const mockRole = e => e.subject === 'E' ? 'economics' : e.subject === 'B' ? 'business' : /speak|oral/i.test(e.title) ? 'speaking' : /paper\s*2|essay|writing/i.test(e.title) ? 'french2' : 'french1';
  const mockSupplement = e => mockPlan?.exams?.[mockRole(e)] || {};
  function loadMockPlan() {
    if (mockPlan || mockLoading || mockError) return;
    mockLoading = true;
    call('/api/mock-plan').then(d => { mockPlan = d; }).catch(e => { mockError = e.message; }).finally(() => {
      mockLoading = false;
      if (params().get('view') === 'mocks') render(false);
    });
  }
  function mockView(at) {
    loadMockPlan();
    const exams = series('mock'), stats = new Map(), all = [];
    const search = el('input', {type:'search', placeholder:'Find a topic, formula, theme…', 'aria-label':'Search mock topics', value:params().get('q') || ''});
    const remaining = el('input', {type:'checkbox', checked:params().get('left') === '1'});
    const subject = el('select', {'aria-label':'Filter exams'}, el('option', {value:''}, 'All five exams'), exams.map(e => el('option', {value:e.id, selected:params().get('e') === e.id}, e.title)));
    const match = el('p', {class:'mock-match', role:'status'}), overall = el('strong', {}), overallMeter = el('progress', {'aria-label':'Core checklist progress', max:1, value:0});
    const toc = [], sections = [];
    const primaryDocs = (s, e) => {
      const allSources = [...(s.resources || []), ...(e.sources || []), ...(e.papers?.u ? [{t:'Past papers and mark schemes', u:e.papers.u, w:'Exam board'}] : [])];
      const seen = new Set(), sources = allSources.filter(r => r?.u && !seen.has(r.u) && seen.add(r.u));
      const renderSource = r => el('li', {}, ext(r.t, r.u), r.w ? el('span', {class:'sub'}, r.w) : null);
      const main = sources.filter(r => r.primary), others = sources.filter(r => !r.primary);
      return el('div', {class:'mock-resources'}, el('h3', {}, 'Teacher sheets & resources'),
        main.length ? el('ul', {class:'mock-primary-docs'}, main.map(renderSource)) : null,
        others.length ? el('details', {open:true, class:'mock-resource-list'}, el('summary', {}, 'All supporting resources (' + others.length + ')'), el('ul', {}, others.map(renderSource))) : null,
        el('div', {class:'mock-links'}, link('Full exam checklist', 'view=exam&id=' + e.id), link('Topic videos', 'view=videos&s=' + e.subject + '&k=mock'), e.subject === 'E' ? link('EconplusDal mock topics', 'view=dal&k=mock') : null, el('a', {href:'/folio/classroom/'}, 'Classroom archive')));
    };
    function refresh() {
      let done = 0, total = 0, visible = 0;
      const words = fold(search.value).split(/\s+/).filter(Boolean);
      for (const entry of all) {
        const checked = isDone(entry.key);
        entry.node.classList.toggle('mock-done', checked);
        entry.node.hidden = (remaining.checked && checked) || (subject.value && subject.value !== entry.exam.id) || !words.every(w => entry.text.includes(w));
        if (!entry.extra) { total++; if (checked) done++; }
        if (!entry.node.hidden) visible++;
      }
      for (const e of exams) {
        const stat = stats.get(e.id), n = tally(e);
        stat.label.textContent = n.done + ' / ' + n.all + ' core topics';
        stat.meter.value = n.done; stat.meter.max = Math.max(n.all, 1);
        stat.toc.textContent = n.done + '/' + n.all;
        stat.section.hidden = Boolean(subject.value && subject.value !== e.id);
        for (const group of stat.section.querySelectorAll('.mock-group')) group.hidden = !Array.from(group.querySelectorAll('.mock-topic')).some(x => !x.hidden);
        if (words.length || remaining.checked) stat.section.hidden ||= !Array.from(stat.section.querySelectorAll('.mock-topic')).some(x => !x.hidden);
      }
      overall.textContent = done + ' / ' + total + ' core topics revised';
      overallMeter.max = Math.max(total, 1); overallMeter.value = done;
      match.textContent = visible + ' visible checklist items' + (visible ? '' : ' — try a different search or filter.');
      const p = params();
      for (const [k, v] of [['q', search.value.trim()], ['e', subject.value], ['left', remaining.checked ? '1' : '']]) if (v) p.set(k, v); else p.delete(k);
      history.replaceState(null, '', '/folio/desk/?' + p + location.hash);
    }
    function row(e, item, supplement, extra = false) {
      const key = extra ? e.id + ':mock-extra-' + item.id : topicKey(e, item);
      const title = (item.spec && /^\d/.test(item.spec) ? item.spec + '  ' : '') + item.t;
      const target = extra ? '' : supplement.targets?.[item.spec] || supplement.targets?.[item.id] || '';
      const input = el('input', {type:'checkbox', checked:isDone(key), 'aria-label':'Revised: ' + title, onchange:x => {
        record('done', key, [x.target.checked ? 1 : 0, Date.now()]); refresh();
      }});
      const node = el('article', {class:'mock-topic'}, el('label', {class:'mock-tick'}, input, el('span', {class:'visually-hidden'}, 'Mark revised')),
        el('div', {class:'mock-topic-body'}, el('h4', {}, title),
          item.detail ? el('p', {}, item.detail) : null,
          target && target !== item.detail ? el('p', {class:'mock-target'}, el('b', {}, 'Be able to: '), target) : null,
          item.try ? el('p', {class:'mock-try'}, el('b', {}, 'Test yourself: '), item.try) : null,
          !extra ? el('div', {class:'mock-links'}, link('Notes, videos & questions', 'view=exam&id=' + e.id + '&t=' + item.id),
            e.subject === 'E' && item.spec && desk.dal?.spec.some(x => x.c === item.spec) ? link('Dal lessons', 'view=dal&t=' + item.spec) : null) : null));
      all.push({key, exam:e, extra, node, text:fold([e.title, title, item.detail, item.try, target].join(' '))});
      return node;
    }
    for (const e of exams) {
      const s = mockSupplement(e), role = mockRole(e), n = tally(e), t = examTimes(e);
      const confirmed = role === 'economics' || role === 'business';
      const label = el('span', {class:'mock-count'}), meter = el('progress', {max:Math.max(n.all,1), value:n.done, 'aria-label':e.title + ' core topics revised'}), tocCount = el('span', {class:'mock-toc-count'});
      toc.push(el('a', {class:'mock-jump ' + e.subject, href:'#mock-' + e.id, onclick:() => { if (subject.value && subject.value !== e.id) { subject.value = ''; refresh(); } }}, el('span', {}, el('b', {}, e.title), el('small', {}, new Date(e.date + 'T12:00Z').toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short',timeZone:'UTC'}) + (t.start ? ' · ' + t.start : ''))), tocCount));
      const groups = (e.topics || []).map(g => el('div', {class:'mock-group'}, el('h3', {}, g.h), el('div', {class:'mock-rows'}, g.items.map(i => row(e,i,s)))));
      if (s.extras?.length) groups.push(el('div', {class:'mock-group mock-extra'}, el('h3', {}, s.extraTitle || 'Additional revision practice'), el('p', {class:'quiet'}, s.extraNote || 'Extra practice, not additional confirmed mock scope.'), el('div', {class:'mock-rows'}, s.extras.map(i => row(e,i,s,true)))));
      const section = el('section', {class:'mock-exam ' + e.subject, id:'mock-' + e.id}, 
        el('header', {class:'mock-exam-header'}, el('div', {}, el('p', {class:'mock-kicker'}, names[e.subject] + ' · ' + (e.code || 'January mock')), el('h2', {}, e.title), el('p', {class:'mock-date'}, [longDate(e.date), t.start, duration(e.minutes), t.room && 'Room ' + t.room, t.seat && 'Seat ' + t.seat].filter(Boolean).join(' · '))), el('span', {class:'mock-status ' + (confirmed ? 'confirmed' : 'caution')}, confirmed ? 'Teacher checklist' : 'Teacher guidance + safety net')),
        el('div', {class:'mock-meter'}, label, meter),
        el('p', {class:'mock-scope'}, s.status || e.scope || (confirmed ? 'Topics from the saved teacher checklist.' : 'French coverage is not a guaranteed list of questions.')),
        notes(e.notes), s.caveat ? notes([s.caveat]) : null,
        primaryDocs(s,e),
        el('div', {class:'mock-technique'}, el('h3', {}, 'Paper structure & exam technique'),
          e.structure?.length ? el('ul', {class:'bullets'}, e.structure.map(x => el('li', {}, x))) : null,
          s.technique?.length ? el('ul', {class:'bullets'}, s.technique.map(x => el('li', {}, x))) : null,
          e.guides?.length ? el('div', {class:'mock-links'}, e.guides.map(id => guideOf(id)).filter(Boolean).map(g=>link(g.title,'view=guide&id='+g.id+'&exam='+e.id))) : null),
        el('div', {class:'mock-coverage'}, el('h3', {class:'mock-coverage-title'}, 'Complete core checklist'), groups));
      stats.set(e.id, {label,meter,toc:tocCount,section}); sections.push(section);
    }
    for (const [node, event] of [[search,'input'],[subject,'change'],[remaining,'change']]) node.addEventListener(event, refresh);
    const fileFeedback = el('p', {class:'quiet', role:'status'});
    const file = el('input', {type:'file', accept:'.json,application/json', 'aria-label':'Choose a mock-plan file', onchange:async ev => {
      const f = ev.target.files[0]; if (!f) return;
      fileFeedback.textContent = 'Saving private resources…';
      try { await call('/api/mock-plan', JSON.parse(await f.text())); mockPlan = await call('/api/mock-plan'); mockError = ''; render(false); }
      catch(e) { fileFeedback.textContent = e.message; ev.target.value = ''; }
    }});
    const schedule = mockPlan?.plan?.length ? el('section', {class:'mock-schedule'}, el('h2', {}, 'Revision roadmap'), el('p', {class:'quiet'}, 'Suggested plan — flex the sessions around school, work, sleep and your existing commitments.'), el('div', {class:'mock-weeks'}, mockPlan.plan.map(w=>el('article', {}, el('h3', {}, w.t), el('p', {}, w.detail))))) : null;
    refresh();
    return [el('div', {class:'mock-page'}, 
      el('section', {class:'mock-hero'}, el('p', {class:'mock-kicker'}, 'January 2027 · Year 13'), el('h1', {}, 'Your mock revision plan'), el('p', {class:'mock-lead'}, 'Five exams. One complete checklist. Revise the material, retrieve it without notes, then prove it with exam questions.'),
        el('div', {class:'mock-overall'}, overall, overallMeter, el('span', {}, 'Core ticks sync with your existing Folio checklists. Extra practice is tracked separately.'))),
      mockLoading ? el('p', {role:'status', class:'quiet'}, 'Loading your verified teacher resources…') : mockError ? notes(['The additional teacher resources could not load. The existing checklist is still available. ' + mockError]) : mockPlan?.checked ? el('p', {class:'mock-verified'}, 'Teacher resources reviewed ' + mockPlan.checked + '. Economics and Business are based on the original revision sheets; French guidance is not an exact guaranteed topic list.') : notes(['The original saved checklists are below. Additional teacher resources have not been imported yet.']),
      el('nav', {class:'mock-toc', 'aria-label':'Jump to an exam'}, toc),
      schedule,
      el('div', {class:'mock-controls'}, el('div', {class:'mock-filter-line'}, el('label', {}, 'Search checklist', search), el('label', {}, 'Exam', subject)), el('div', {class:'mock-filter-bottom'}, el('label', {class:'mock-left'}, remaining, 'Only unfinished'), match, el('button', {type:'button', onclick:()=>window.print()}, 'Print / save PDF'))),
      sections,
      el('details', {class:'aux mock-update'}, el('summary', {}, 'Update private mock resources'), el('div', {class:'import-body'}, el('p', {}, 'Import a verified mock-plan JSON file. This updates only the supplementary mock resources, not your original desk or progress.'), el('label', {class:'action choose'}, 'Choose mock-plan file',file),fileFeedback)))];
  }

  function sourceList(list) { return el('ul', {class:'plain source'}, list.map(s => el('li', {}, ext(s.t, s.u), s.w ? ' · ' + s.w : ''))); }
  const videosFor = (s, code) => desk.videos.filter(v => v.s === s && v.c.includes(code));
  function videoLink(v) {
    return el('li', {}, link(v.t, 'view=videos&v=' + v.i + '&back=' + encodeURIComponent(location.search.slice(1))), el('span', {class:'sub'}, [v.by, v.len, v.src ? 'Shared by your teacher' : 'Folio pick'].filter(Boolean).join(' · ')));
  }
  function topicCard(exam, item, openId) {
    const key = topicKey(exam, item), s = exam.subject;
    const vids = item.spec ? videosFor(s, item.spec) : [], practice = (item.practice || []).concat(desk.practice[s + ':' + item.spec] || []);
    const box = el('input', {type:'checkbox', checked:isDone(key), 'aria-label':'Mark as revised: ' + item.t});
    const body = el('div', {class:'topic-body'});
    const details = el('details', {id:'t-' + item.id}, el('summary', {}, (item.spec && /^\d/.test(item.spec) ? item.spec + ' ' : '') + item.t), body);
    const card = el('div', {class:'topic' + (isDone(key) ? ' done' : '')}, el('label', {}, box), details);
    const fill = () => {
      if (body.childNodes.length) return;
      if (item.detail) body.append(el('p', {}, item.detail));
      if (vids.length) body.append(el('h4', {}, 'Watch'), el('ul', {}, vids.slice(0, 6).map(videoLink)), vids.length > 6 ? link('All ' + vids.length + ' videos', 'view=videos&s=' + s + '&c=' + item.spec, 'local-link') : '');
      if (item.try) body.append(el('h4', {}, 'Try this'), el('p', {}, item.try));
      if (practice.length) body.append(el('h4', {}, 'Practice questions'), el('ul', {}, practice.map(p => el('li', {}, ext(p.t, p.u), p.w ? el('span', {class:'sub'}, p.w) : null))));
      const dalCount = s === 'E' && desk.dal && item.spec ? desk.dal.videos.filter(v => v.k !== 'other' && v.c.includes(item.spec)).length : 0;
      if (dalCount) body.append(el('p', {}, link('Watch ' + plural(dalCount, 'EconplusDal lesson') + ' on ' + item.spec, 'view=dal&t=' + item.spec)));
      const papers = exam.papers || {};
      if (papers.u) body.append(el('p', {}, ext('Past papers and mark schemes', papers.u)));
      if (item.guide && guideOf(item.guide)) body.append(el('p', {}, link('How to answer: ' + guideOf(item.guide).title, 'view=guide&id=' + item.guide + '&exam=' + exam.id + '&t=' + item.id)));
    };
    box.addEventListener('change', () => {
      record('done', key, [box.checked ? 1 : 0, Date.now()]);
      card.classList.toggle('done', box.checked); updateMeter(exam);
    });
    details.addEventListener('toggle', () => {
      if (!details.isConnected) return;
      const p = params();
      if (details.open) p.set('t', item.id); else if (p.get('t') === item.id) p.delete('t'); else return;
      history.replaceState(null, '', '/folio/desk/?' + p);
      if (details.open) fill();
    });
    if (openId === item.id) { details.open = true; fill(); }
    return card;
  }
  function updateMeter(exam) {
    const n = tally(exam), bar = document.getElementById('meter'), label = document.getElementById('meter-label');
    if (bar) { bar.max = n.all; bar.value = n.done; }
    if (label) label.textContent = n.done + ' of ' + n.all + ' topics ticked';
  }
  function ownDetails(exam) {
    const own = progress.own[exam.id] || {};
    const start = el('input', {type:'time', value:own.start || ''}), room = el('input', {type:'text', value:own.room || '', maxlength:'40'}), seat = el('input', {type:'text', value:own.seat || '', maxlength:'40'});
    const feedback = el('p', {class:'quiet', role:'status'});
    return el('details', {class:'aux'}, el('summary', {}, 'Update school details'), el('form', {class:'import-body', onsubmit:event => {
      event.preventDefault();
      record('own', exam.id, {t:Date.now(), start:start.value, room:room.value.trim(), seat:seat.value.trim()});
      feedback.textContent = 'Updated. The original details are kept underneath.';
      render(false);
    }}, el('p', {}, 'Use this if school changes something. Leave a box empty to use the saved value.'), el('div', {class:'own'}, el('label', {}, 'Start', start), el('label', {}, 'Room', room), el('label', {}, 'Seat', seat), el('button', {type:'submit'}, 'Save')), feedback));
  }
  function examView(at) {
    const exam = desk.exams.find(e => e.id === params().get('id'));
    if (!exam) return missing('That exam is not in your timetable.');
    const n = tally(exam), openId = params().get('t');
    return [link('All exams', exam.series === 'summer' ? 'series=summer' : 'series=mock', 'back'),
      el('h1', {}, exam.title + ' ', tag(exam, at)), el('p', {class:'lead', 'data-count':exam.id}, countdown(exam, at)), facts(exam), notes(exam.notes),
      exam.guides?.length ? [el('h2', {}, 'How to answer'), el('div', {class:'row-actions'}, exam.guides.map(id => guideOf(id)).filter(Boolean).map(g => link(g.title, 'view=guide&id=' + g.id + '&exam=' + exam.id, 'action')))] : null,
      exam.structure ? [el('h2', {}, 'What the paper looks like'), el('ul', {class:'bullets'}, exam.structure.map(s => el('li', {}, s)))] : null,
      n.all ? [el('h2', {}, exam.topicTitle || 'What to revise'), exam.scope ? el('p', {class:'lead'}, exam.scope) : null,
        el('p', {id:'meter-label', class:'quiet'}, n.done + ' of ' + n.all + ' topics ticked'), el('progress', {id:'meter', max:n.all, value:n.done, 'aria-label':'Topics revised'}),
        exam.topics.map(g => [el('h3', {class:'group'}, g.h), g.items.map(i => topicCard(exam, i, openId))])] : null,
      exam.sources?.length ? [el('h2', {}, 'Sources'), sourceList(exam.sources)] : null, ownDetails(exam)];
  }
  function guidesView() {
    const s = params().get('s') || '';
    return [el('h1', {}, 'Exam guides'), el('p', {class:'lead'}, 'Your teachers’ advice, checked against each exam board.'), subjectSwitch('guides', s),
      ['E', 'B', 'F'].filter(x => !s || s === x).map(x => [el('h2', {}, names[x]), el('div', {class:'grid'}, desk.guides.filter(g => g.s === x).map(g => el('a', {class:'card card-link', href:'/folio/desk/?view=guide&id=' + g.id, 'data-in':'1'}, el('h3', {}, g.title), el('p', {}, g.lead), el('span', {class:'sub'}, g.for))))])];
  }
  function subjectSwitch(view, s) {
    return el('div', {class:'switch', role:'group', 'aria-label':'Subject'}, [['', 'All'], ['E', 'Economics'], ['B', 'Business'], ['F', 'French']].map(([id, label]) => el('a', {href:'/folio/desk/?view=' + view + (id ? '&s=' + id : ''), 'data-in':'1', 'aria-current':String(s === id)}, label)));
  }
  function guideView() {
    const p = params(), g = guideOf(p.get('id'));
    if (!g) return missing('That guide could not be found.');
    const exam = desk.exams.find(e => e.id === p.get('exam'));
    const block = (title, items, ordered) => items?.length ? [el('h2', {}, title), el(ordered ? 'ol' : 'ul', {class:ordered ? 'steps' : 'bullets'}, items.map(i => el('li', {}, i)))] : null;
    const key = 'guide:' + g.id, items = (g.check || []);
    return [exam ? link('Back to ' + exam.title, 'view=exam&id=' + exam.id + (p.get('t') ? '&t=' + p.get('t') : ''), 'back') : link('All ' + names[g.s] + ' guides', 'view=guides&s=' + g.s, 'back'),
      el('h1', {}, g.title), el('p', {class:'lead'}, g.lead), el('p', {class:'quiet'}, g.for), notes(g.notes),
      block('Do this', g.steps, true), block('What earns marks', g.marks), block('Avoid', g.avoid),
      g.example ? [el('h2', {}, g.example.h), el('p', {class:'lead'}, g.example.t)] : null,
      items.length ? [el('h2', {}, 'Check your answer'), items.map((text, i) => {
        const id = key + ':' + i, box = el('input', {type:'checkbox', checked:isDone(id), onchange:e => record('done', id, [e.target.checked ? 1 : 0, Date.now()])});
        return el('label', {class:'topic'}, el('span', {class:'tick'}, box), el('span', {class:'tick-text'}, text));
      }), el('button', {type:'button', class:'text-button', onclick:() => { items.forEach((x, i) => record('done', key + ':' + i, [0, Date.now()])); render(false); }}, 'Clear ticks for the next answer')] : null,
      g.practise?.length ? [el('h2', {}, 'Practise'), el('div', {class:'row-actions'}, g.practise.map((x, i) => x.q ? link(x.t, x.q, 'action') : ext(x.t, x.u, 'action' + (i ? '' : ' primary'))))] : null,
      g.videos?.length ? [el('h2', {}, 'Watch'), el('ul', {class:'bullets'}, g.videos.map(id => desk.videos.find(v => v.i === id)).filter(Boolean).map(videoLink))] : null,
      g.sources?.length ? [el('h2', {}, 'Sources'), sourceList(g.sources)] : null];
  }
  function player(v) {
    const holder = el('div', {}), src = 'https://www.youtube-nocookie.com/embed/' + v.i + '?rel=0' + (v.at ? '&start=' + v.at : '');
    if (v.embed === false) return holder;
    holder.append(el('button', {type:'button', class:'primary', onclick:() => holder.replaceChildren(el('iframe', {class:'player', src, title:v.t, allow:'fullscreen; picture-in-picture; encrypted-media', allowfullscreen:true, referrerpolicy:'strict-origin-when-cross-origin'}), el('p', {class:'quiet'}, 'If the player is blocked, use the YouTube link.'))}, 'Play here'));
    return holder;
  }
  const youtube = v => 'https://www.youtube.com/watch?v=' + v.i + (v.at ? '&t=' + v.at + 's' : '');
  const topicName = (s, c) => (desk.codes[s + ':' + c] || c);
  function videoPage(v) {
    const back = params().get('back') || 'view=videos&s=' + v.s;
    const exam = desk.exams.find(e => e.series === 'mock' && e.subject === v.s && topicsOf(e).some(i => v.c.includes(i.spec)));
    const item = exam && topicsOf(exam).find(i => v.c.includes(i.spec)), prompt = v.try || item?.try;
    return [link(/view=exam/.test(back) ? 'Back to your topic' : /view=guide/.test(back) ? 'Back to the guide' : 'Back to videos', back, 'back'),
      el('h1', {class:'small'}, v.t), el('p', {class:'lead'}, [v.by, v.len, names[v.s], v.c.map(c => topicName(v.s, c)).join(', ')].filter(Boolean).join(' · ')),
      v.why ? el('p', {}, v.why) : null, v.at ? el('p', {class:'quiet'}, 'Starts at ' + Math.floor(v.at / 60) + ':' + String(v.at % 60).padStart(2, '0') + ', the point your teacher linked.') : null,
      el('div', {class:'row-actions'}, ext('Open on YouTube', youtube(v), 'action')), player(v),
      prompt ? [el('h2', {}, 'After watching'), el('p', {class:'lead'}, prompt)] : null,
      item ? el('div', {class:'row-actions'}, link('Open ' + item.t + ' in your checklist', 'view=exam&id=' + exam.id + '&t=' + item.id, 'action')) : null,
      v.src ? [el('h2', {}, 'Shared by your teacher'), sourceList([v.src])] : el('p', {class:'quiet'}, 'A public pick from Folio. Your teacher has not shared this one.')];
  }
  function videosView() {
    const p = params(), single = desk.videos.find(v => v.i === p.get('v'));
    if (single) return videoPage(single);
    const s = p.get('s') || '', c = p.get('c') || '', kind = p.get('k') || '', q = p.get('q') || '';
    const scoped = new Set(desk.exams.filter(e => e.series === 'mock').flatMap(e => topicsOf(e).map(i => e.subject + ':' + i.spec)));
    const inMock = v => v.c.some(x => scoped.has(v.s + ':' + x));
    const words = fold(q).split(/\s+/).filter(Boolean);
    const found = desk.videos.filter(v => (!s || v.s === s) && (!c || v.c.includes(c)) && (kind !== 'mock' || inMock(v)) && (kind !== 'teacher' || v.src) && (kind !== 'skill' || v.skill)
      && words.every(w => fold(v.t + ' ' + v.by + ' ' + v.c.map(x => topicName(v.s, x)).join(' ')).includes(w)));
    const set = (name, value) => { const n = params(); n.delete('v'); n.delete('back'); if (value) n.set(name, value); else n.delete(name); if (name === 's') n.delete('c'); shownVideos = 24; history.replaceState(null, '', '/folio/desk/?' + n); drawVideos(); };
    const options = (pairs, value) => pairs.map(([v, label]) => el('option', {value:v, selected:v === value}, label));
    const codes = [...new Set(desk.videos.filter(v => !s || v.s === s).flatMap(v => v.c.map(x => v.s + ':' + x)))].sort((a, b) => a.localeCompare(b, 'en', {numeric:true}));
    const search = el('input', {type:'search', value:q, maxlength:'120', placeholder:'Topic or title', oninput:e => { clearTimeout(timer); timer = setTimeout(() => set('q', e.target.value.trim()), 160); }});
    const results = el('div', {id:'video-results'});
    function drawVideos() { render(false, true); }
    const groups = new Map();
    for (const v of found) { const key = v.s + ':' + v.c[0]; if (!groups.has(key)) groups.set(key, []); groups.get(key).push(v); }
    const ordered = [...groups].sort((a, b) => a[0].localeCompare(b[0], 'en', {numeric:true}));
    let left = shownVideos;
    for (const [key, list] of ordered) {
      if (left <= 0) break;
      results.append(el('h2', {}, (s ? '' : names[key[0]] + ' · ') + topicName(key[0], key.slice(2))), el('div', {class:'grid'}, list.slice(0, left).map(v => el('article', {class:'card'}, el('h3', {}, link(v.t, 'view=videos&v=' + v.i + '&back=' + encodeURIComponent(location.search.slice(1)))),
        el('p', {}, [v.by, v.len].filter(Boolean).join(' · ')), el('span', {class:'sub'}, v.src ? 'Shared by your teacher' : 'Folio pick')))));
      left -= list.length;
    }
    return [el('h1', {}, 'Videos'), el('p', {class:'lead'}, 'Lessons your teachers linked, matched to the topic they set them for.'),
      desk.dal ? el('a', {class:'card card-link dal-card', href:'/folio/desk/?view=dal', 'data-in':'1'}, el('h3', {}, 'EconplusDal: every video by spec topic'), el('p', {}, 'All of his Economics videos, sorted by the Edexcel spec, with a tick for each one you watch.')) : null,
      el('div', {class:'vid-filters'}, el('label', {}, 'Search', search), el('label', {}, 'Subject', el('select', {onchange:e => set('s', e.target.value)}, options([['', 'All'], ['E', 'Economics'], ['B', 'Business'], ['F', 'French'], ['S', 'Study skills']], s))),
        el('label', {}, 'Topic', el('select', {onchange:e => set('c', e.target.value)}, options([['', 'All topics']].concat(codes.filter(k => !s || k[0] === s).map(k => [k.slice(2), (s ? '' : names[k[0]] + ': ') + topicName(k[0], k.slice(2))])), c)))),
      el('div', {class:'switch', role:'group', 'aria-label':'Show'}, [['', 'All'], ['mock', 'In your mocks'], ['teacher', 'Teacher shared'], ['skill', 'Exam technique']].map(([id, label]) => el('button', {type:'button', 'aria-pressed':String(kind === id), onclick:() => set('k', id)}, label))),
      el('p', {id:'match-count', role:'status'}, found.length ? plural(found.length, 'video') : 'No videos match. Try fewer filters.'), results,
      found.length > shownVideos ? el('button', {type:'button', onclick:() => { const old = shownVideos; shownVideos += 24; render(false, true); document.querySelectorAll('#video-results h3 a')[old]?.focus(); }}, 'Show more videos') : null];
  }

  // EconplusDal: a course portal for the whole Edexcel A spec.
  const mins = d => d ? Math.floor(d / 60) + ':' + String(d % 60).padStart(2, '0') : '';
  const hours = d => { const m = Math.round(d / 60); return m >= 60 ? Math.floor(m / 60) + 'h ' + (m % 60) + 'm' : m + ' min'; };
  const dalKey = id => 'dal:' + id;
  const thumb = id => 'https://i.ytimg.com/vi/' + id + '/mqdefault.jpg';
  const bucketNames = {live:'Paper livestreams', q:'Answering each question type', p3:'Paper 3', skills:'Diagrams, writing and examples', hot:'Hot topics and UK data', advice:'Revision advice', other:'Other exam boards and old courses'};
  const bucketNotes = {live:'Full-paper walkthroughs before each exam.', other:'AQA, OCR, IB and the pre-2015 Edexcel units. Not written for your papers.'};
  function dalOrder(a, b) { const rank = v => v.k === 'tech' ? 3 : v.e ? 2 : v.y ? 0 : 1; return rank(a) - rank(b) || (a.y || 0) - (b.y || 0) || a.n - b.n; }
  function dalLessons(code) {
    const d = desk.dal;
    if (code.startsWith('x:')) { const b = code.slice(2); return d.videos.filter(v => b === 'other' ? v.k === 'other' : v.k === 'tech' && v.b === b).sort((a, z) => a.n - z.n); }
    return d.videos.filter(v => v.k !== 'other' && v.c.includes(code)).sort(dalOrder);
  }
  const dalOthers = code => code.startsWith('x:') ? [] : desk.videos.filter(v => v.s === 'E' && v.by !== 'EconplusDal' && (v.c || []).includes(code));
  const watched = list => list.filter(v => isDone(dalKey(v.i))).length;
  const pct = (a, b) => b ? Math.round(a / b * 100) : 0;
  const bar = (a, b, label) => { const fill = el('span'); fill.style.width = pct(a, b) + '%'; return el('div', {class:'dal-bar', role:'progressbar', 'aria-valuemin':'0', 'aria-valuemax':String(b), 'aria-valuenow':String(a), 'aria-label':label || 'Progress'}, fill); };
  const thumbImg = (id, cls) => el('img', {class:cls || 'dal-thumb', src:thumb(id), alt:'', loading:'lazy', width:'320', height:'180', onerror:e => e.target.classList.add('gone')});
  const themeOf = code => code.startsWith('x:') ? 'x' : code[0];
  function dalSpecTitle(code) { if (code.startsWith('x:')) return bucketNames[code.slice(2)] || 'Collection'; const s = desk.dal.spec.find(x => x.c === code); return s ? s.t : code; }
  function dalHome() {
    const d = desk.dal, p = params(), q = p.get('q') || '', mode = p.get('k') || '';
    const words = fold(q).split(/\s+/).filter(Boolean);
    const econ = desk.exams.find(e => e.id === 'econ'), mock = new Set(econ ? topicsOf(econ).map(i => i.spec) : []);
    const set = (name, value) => { const n = params(); if (value) n.set(name, value); else n.delete(name); history.replaceState(null, '', '/folio/desk/?' + n); render(false, true); };
    const core = d.videos.filter(v => v.k !== 'other'), seen = watched(core);
    const topicsDone = d.spec.filter(s => { const l = dalLessons(s.c); return l.length && watched(l) === l.length; }).length;
    const mockLeft = [...mock].filter(c => { const l = dalLessons(c); return l.length && watched(l) < l.length; }).length;
    const nextCode = d.spec.map(s => s.c).filter(c => desk.publicOnly || mock.has(c)).find(c => dalLessons(c).some(v => !v.e && !isDone(dalKey(v.i))));
    const next = nextCode && dalLessons(nextCode).find(v => !v.e && !isDone(dalKey(v.i)));
    const out = [el('section', {class:'dal-hero'},
      el('div', {class:'dal-hero-text'}, el('p', {class:'dal-eyebrow'}, 'Edexcel A Economics · 9EC0'), el('h1', {}, 'Economics, start to finish'),
        el('p', {}, 'Every EconplusDal lesson, in spec order. Pick a topic, watch, tick, move on.'),
        el('div', {class:'dal-overall'}, el('div', {class:'dal-overall-row'}, el('b', {}, pct(seen, core.length) + '%'), el('span', {}, seen + ' of ' + core.length + ' lessons watched')), bar(seen, core.length, 'Whole spec')),
        el('dl', {class:'dal-stats'}, el('div', {}, el('dt', {}, 'Topics complete'), el('dd', {}, topicsDone + ' / ' + d.spec.length)), desk.publicOnly ? null : el('div', {}, el('dt', {}, 'Mock topics to go'), el('dd', {}, String(mockLeft))), el('div', {}, el('dt', {}, 'Lessons'), el('dd', {}, String(core.length))))),
      next ? el('a', {class:'dal-continue', href:'/folio/desk/?view=dal&t=' + nextCode + '&v=' + next.i, 'data-in':'1'}, el('div', {class:'dal-continue-media'}, thumbImg(next.i), el('span', {class:'dal-play', 'aria-hidden':'true'})),
        el('div', {class:'dal-continue-text'}, el('span', {class:'dal-eyebrow'}, desk.publicOnly ? 'Up next' : 'Up next for your mock'), el('b', {}, next.t), el('span', {}, nextCode + ' ' + dalSpecTitle(nextCode) + ' · ' + mins(next.d)))) : null),
      el('div', {class:'dal-toolbar'}, el('label', {class:'dal-search'}, el('span', {class:'visually-hidden'}, 'Search lessons'), el('input', {type:'search', value:q, maxlength:'120', placeholder:'Search 700 lessons, e.g. monopsony', oninput:e => { clearTimeout(timer); timer = setTimeout(() => set('q', e.target.value.trim()), 160); }})),
        el('div', {class:'switch dal-switch', role:'group', 'aria-label':'Show'}, [['', 'Whole spec'], ['mock', 'My mock'], ['todo', 'Not finished']].filter(([id]) => id !== 'mock' || !desk.publicOnly).map(([id, label]) => el('button', {type:'button', 'aria-pressed':String(mode === id), onclick:() => set('k', id)}, label))))];
    out.push(el('p', {}, el('a', {href:'/folio/dal-bank/' + (q ? '?q=' + encodeURIComponent(q) : '')}, 'Search inside every transcript')));
    if (words.length) {
      const hits = d.videos.filter(v => words.every(w => fold(v.t).includes(w)));
      out.push(el('h2', {}, plural(hits.length, 'lesson') + ' found'), hits.length ? el('ul', {class:'dal-results'}, hits.slice(0, 80).map(v => { const code = v.k === 'other' ? 'x:other' : v.k === 'tech' ? 'x:' + v.b : v.c[0]; return el('li', {}, el('a', {href:'/folio/desk/?view=dal&t=' + code + '&v=' + v.i, 'data-in':'1'}, thumbImg(v.i), el('span', {}, el('b', {}, v.t), el('span', {class:'sub'}, (code.startsWith('x:') ? bucketNames[code.slice(2)] : code + ' ' + dalSpecTitle(code)) + ' · ' + mins(v.d) + (isDone(dalKey(v.i)) ? ' · Watched' : ''))))); })) : el('p', {role:'status'}, 'Nothing matches. Try another word.'));
      return out;
    }
    out.push(el('nav', {class:'dal-themes', 'aria-label':'Themes'}, Object.entries(d.themes).map(([th, title]) => { const l = core.filter(v => v.k === 'topic' && v.c.some(c => c[0] === th)); const w = watched(l); return el('a', {class:'dal-theme-card t' + th, href:'#theme-' + th}, el('span', {class:'dal-eyebrow'}, 'Theme ' + th), el('b', {}, title.replace(/^Theme \d: /, '')), bar(w, l.length, 'Theme ' + th), el('span', {class:'sub'}, pct(w, l.length) + '% · ' + plural(l.length, 'lesson'))); })));
    for (const [th, title] of Object.entries(d.themes)) {
      const parts = [];
      for (const [sc, sname] of Object.entries(d.sections).filter(([k]) => k[0] === th)) {
        const cards = [];
        for (const s of d.spec.filter(x => x.c.startsWith(sc + '.'))) {
          if (mode === 'mock' && !mock.has(s.c)) continue;
          const l = dalLessons(s.c), w = watched(l), others = dalOthers(s.c).length;
          if (mode === 'todo' && l.length && w === l.length) continue;
          cards.push(el('a', {class:'dal-topic-card t' + th + (l.length && w === l.length ? ' complete' : ''), href:'/folio/desk/?view=dal&t=' + s.c, 'data-in':'1'},
            el('span', {class:'dal-code'}, s.c), el('b', {}, s.t), mock.has(s.c) ? el('span', {class:'dal-tag'}, 'In your mock') : null,
            el('span', {class:'sub'}, l.length ? plural(l.length, 'lesson') + ' · ' + hours(l.reduce((n, v) => n + v.d, 0)) + (w ? ' · ' + w + ' watched' : '') : others ? plural(others, 'video') + ' from other channels' : 'Use your teacher’s notes'),
            l.length ? bar(w, l.length, s.c) : null));
        }
        if (cards.length) parts.push(el('h3', {class:'dal-section'}, el('span', {}, sc), ' ' + sname), el('div', {class:'dal-grid'}, cards));
      }
      if (parts.length) out.push(el('h2', {id:'theme-' + th, class:'dal-theme-head t' + th}, title), parts);
    }
    if (mode !== 'mock') out.push(el('h2', {class:'dal-theme-head tx'}, 'Exam technique'), el('div', {class:'dal-grid'}, Object.keys(bucketNames).map(b => { const l = dalLessons('x:' + b), w = watched(l); return l.length ? el('a', {class:'dal-topic-card tx', href:'/folio/desk/?view=dal&t=x:' + b, 'data-in':'1'}, el('b', {}, bucketNames[b]), el('span', {class:'sub'}, plural(l.length, 'lesson') + (w ? ' · ' + w + ' watched' : '')), bar(w, l.length, bucketNames[b])) : null; })));
    out.push(el('p', {class:'quiet dal-foot'}, 'List checked ' + d.checked + '. ', ext('EconplusDal on YouTube', d.channel), ' · ', ext('Edexcel A specification', d.specUrl)));
    return out;
  }
  function dalTopic(code) {
    const d = desk.dal, p = params(), lessons = dalLessons(code), others = dalOthers(code);
    const all = lessons.concat(others.map(v => ({i:v.i, t:v.t, by:v.by, ext:1, src:v.src})));
    if (!code.startsWith('x:') && !d.spec.some(s => s.c === code)) return missing('That topic is not in the spec list.');
    const cur = all.find(v => v.i === p.get('v')) || lessons.find(v => !isDone(dalKey(v.i))) || all[0];
    const playNow = p.get('play') === '1';
    const go = (v, play) => { const n = params(); n.set('v', v.i); if (play) n.set('play', '1'); else n.delete('play'); history.replaceState(null, '', '/folio/desk/?' + n); render(false); if (play) document.querySelector('.dal-stage')?.scrollIntoView({block:'nearest'}); };
    const idx = d.spec.findIndex(s => s.c === code), prev = d.spec[idx - 1], nextT = d.spec[idx + 1];
    const th = themeOf(code), w = watched(lessons);
    const stage = el('div', {class:'dal-stage'});
    const load = () => stage.replaceChildren(el('iframe', {src:'https://www.youtube-nocookie.com/embed/' + cur.i + '?rel=0&autoplay=1', title:cur.t, allow:'autoplay; fullscreen; picture-in-picture; encrypted-media', allowfullscreen:true, referrerpolicy:'strict-origin-when-cross-origin'}));
    if (cur) { if (playNow) load(); else stage.append(el('button', {type:'button', class:'dal-facade', 'aria-label':'Play ' + cur.t, onclick:load}, el('img', {src:'https://i.ytimg.com/vi/' + cur.i + '/hqdefault.jpg', alt:'', onerror:e => e.target.classList.add('gone')}), el('span', {class:'dal-play big', 'aria-hidden':'true'}))); }
    const nextUp = () => { const rest = lessons.slice(lessons.indexOf(cur) + 1).concat(lessons.slice(0, lessons.indexOf(cur))); return rest.find(v => !isDone(dalKey(v.i))); };
    const row = v => { const key = dalKey(v.i), on = v === cur;
      return el('li', {class:(on ? 'on ' : '') + (isDone(key) ? 'done' : '')},
        v.ext ? el('span', {class:'dal-tick-gap'}) : el('label', {class:'dal-tick'}, el('input', {type:'checkbox', checked:isDone(key), 'aria-label':'Watched: ' + v.t, onchange:e => { record('done', key, [e.target.checked ? 1 : 0, Date.now()]); render(false); }})),
        el('button', {type:'button', class:'dal-item', 'aria-current':on ? 'true' : null, onclick:() => go(v, true)}, thumbImg(v.i), el('span', {}, el('b', {}, v.t), el('span', {class:'sub'}, v.ext ? v.by + (v.src ? ' · your teacher shared this' : '') : [mins(v.d), v.e ? 'Earlier series' : '', desk.videos.some(x => x.i === v.i && x.src) ? 'Your teacher shared this' : ''].filter(Boolean).join(' · ')))));
    };
    const crumbs = el('nav', {class:'dal-crumbs', 'aria-label':'Breadcrumb'}, link('EconplusDal', 'view=dal'), code.startsWith('x:') ? [' › ', 'Exam technique'] : [' › ', el('a', {href:'/folio/desk/?view=dal#theme-' + th, 'data-in':'1'}, 'Theme ' + th), ' › ', code.slice(0, 3) + ' ' + (d.sections[code.slice(0, 3)] || '')]);
    return [crumbs, el('header', {class:'dal-topic-head t' + th}, code.startsWith('x:') ? null : el('span', {class:'dal-code'}, code), el('h1', {}, dalSpecTitle(code)),
        el('p', {class:'sub'}, lessons.length ? plural(lessons.length, 'lesson') + ' · ' + hours(lessons.reduce((n, v) => n + v.d, 0)) + ' · ' + w + ' watched' : 'EconplusDal has no lesson on this topic.', bucketNotes[code.slice(2)] ? ' ' + bucketNotes[code.slice(2)] : ''), lessons.length ? bar(w, lessons.length, 'This topic') : null),
      all.length ? el('div', {class:'dal-lesson'},
        el('div', {class:'dal-main'}, stage, el('h2', {class:'dal-now'}, cur.t), el('p', {class:'sub'}, cur.ext ? cur.by : ['EconplusDal · ' + mins(cur.d) + ' · ', el('a', {href:'/folio/dal-bank/?v=' + cur.i}, 'Transcript')]),
          el('div', {class:'row-actions'}, cur.ext ? null : el('button', {type:'button', class:'action primary', onclick:() => { record('done', dalKey(cur.i), [1, Date.now()]); const n = nextUp(); if (n) go(n, true); else render(false); }}, isDone(dalKey(cur.i)) ? 'Watched · next lesson' : 'Mark watched and play next'), ext('Open on YouTube', 'https://www.youtube.com/watch?v=' + cur.i, 'action'))),
        el('aside', {class:'dal-playlist', 'aria-label':'Lessons in this topic'}, lessons.length ? [el('h2', {}, 'Lessons'), el('ol', {}, lessons.map(row))] : null,
          others.length ? [el('h2', {}, lessons.length ? 'Also on this topic' : 'From other channels'), el('ol', {}, all.filter(v => v.ext).map(row))] : null))
        : el('p', {class:'note'}, 'No videos here yet. Use your teacher’s notes and the mock checklist.'),
      el('nav', {class:'dal-pager', 'aria-label':'Topics'}, prev && !code.startsWith('x:') ? el('a', {href:'/folio/desk/?view=dal&t=' + prev.c, 'data-in':'1'}, el('span', {class:'sub'}, 'Previous topic'), prev.c + ' ' + prev.t) : el('span'),
        !code.startsWith('x:') && desk.exams.some(e => e.id === 'econ' && topicsOf(e).some(i => i.spec === code)) ? link('Open in your mock checklist', 'view=exam&id=econ&t=' + code, 'action') : null,
        nextT && !code.startsWith('x:') ? el('a', {class:'next', href:'/folio/desk/?view=dal&t=' + nextT.c, 'data-in':'1'}, el('span', {class:'sub'}, 'Next topic'), nextT.c + ' ' + nextT.t) : el('span'))];
  }
  function dalView() {
    if (!desk.dal) return missing('The EconplusDal list has not been added yet.');
    const t = params().get('t');
    return t ? dalTopic(t) : dalHome();
  }
  function tools() {
    const list = el('div', {}), feedback = el('p', {class:'quiet', role:'status'});
    const run = async (body, text) => { feedback.textContent = 'Working…'; try { const r = await call('/api/backups', body); feedback.textContent = text; draw(r.backups); } catch (e) { feedback.textContent = e.message; } };
    const draw = all => list.replaceChildren(...(all.length ? [el('ul', {class:'bullets'}, all.map(n => el('li', {}, n.slice(6, 16) + ' at ' + n.slice(17, 22).replace('-', ':') + ' UTC ', el('button', {type:'button', class:'text-button', onclick:e => { const b = e.currentTarget; if (b.dataset.sure) run({action:'restore', name:n}, 'Restored. Your previous index was backed up first.'); else { b.dataset.sure = '1'; b.textContent = 'Press again to restore this copy'; } }}, 'Restore'))))] : [el('p', {}, 'No backups yet.')]));
    const file = el('input', {type:'file', accept:'.json,application/json', 'aria-label':'Choose a desk file', onchange:async e => { const f = e.target.files[0]; if (!f) return; try { const r = await call('/api/desk', JSON.parse(await f.text())); feedback.textContent = 'Updated: ' + r.guides + ' guides and ' + r.videos + ' videos.'; desk = await call('/api/desk'); index(); render(false); } catch (err) { feedback.textContent = err.message; } e.target.value = ''; }});
    return el('details', {class:'aux', ontoggle:async e => { if (e.target.open && !list.childNodes.length) { try { draw((await call('/api/backups')).backups); } catch (err) { list.textContent = err.message; } } }}, el('summary', {}, 'Other devices, backups and updates'),
      el('div', {class:'import-body'}, el('h3', {}, 'Use Folio on another device'), el('p', {}, 'Log in with your username to keep your ticks in step everywhere. This link also opens your exams, guides and Classroom pages on another device. Keep it private: anyone with it can open your desk.'),
        el('div', {class:'row-actions'}, el('button', {type:'button', class:'primary', onclick:async () => { try { const url = await folioVault.deviceLink(); if (navigator.share && matchMedia('(pointer: coarse)').matches) await navigator.share({title:'Folio', url}); else { await navigator.clipboard.writeText(url); feedback.textContent = 'Link copied. Open it on your other device.'; } } catch (e) { if (e.name !== 'AbortError') feedback.textContent = 'The link could not be copied.'; } }}, 'Copy link with my ticks'), el('button', {type:'button', onclick:() => folioVault.forget()}, 'Lock Folio on this device')),
        el('h3', {}, 'Backups and updates'), el('p', {}, 'Updates and backups are kept in this browser. Guides checked ' + (desk.checked || 'recently') + '. Classroom does not sync by itself: import a new archive from the ', el('a', {href:'/folio/classroom/'}, 'Classroom page'), '. A backup is made before every import.'),
        el('div', {class:'row-actions'}, el('button', {type:'button', onclick:() => run({action:'create'}, 'Backup saved.')}, 'Back up Classroom now'), el('label', {class:'action choose'}, 'Update desk from a file', file)), feedback, list));
  }
  const missing = text => [el('h1', {}, 'Not found'), el('p', {class:'lead'}, text), el('div', {class:'row-actions'}, link('Go to your exams', '', 'action primary'))];
  const privateView = () => [el('h1', {}, 'Private page'), el('p', {class:'lead'}, 'This page has your timetable and teachers’ notes, so it needs your private link once on this device. Your lessons and ticks are already open.'),
    el('div', {class:'row-actions'}, link('Go to EconplusDal', 'view=dal', 'action primary'), el('button', {type:'button', onclick:() => folioVault.unlock().then(() => location.reload())}, 'Use my private link'))];
  function index() {
    desk.practice = desk.practice || {}; desk.codes = desk.codes || {};
    for (const e of desk.exams) for (const i of topicsOf(e)) if (i.spec && !desk.codes[e.subject + ':' + i.spec]) desk.codes[e.subject + ':' + i.spec] = (/^\d/.test(i.spec) ? i.spec + ' ' : '') + i.t;
  }
  function render(moveFocus, keepTyping) {
    if (!desk) return;
    const view = params().get('view') || 'exams', typed = keepTyping && document.activeElement?.type === 'search' ? document.activeElement.selectionStart : -1;
    const content = {exams:examsView, exam:examView, guides:guidesView, guide:guideView, videos:videosView, dal:dalView, mocks:mockView}[view] || examsView;
    const shown = desk.publicOnly && view !== 'dal' ? privateView : content;
    main.replaceChildren(...shown(now()).flat(4).filter(Boolean));
    const tab = {exam:'exams', guide:'guides'}[view] || view;
    for (const a of document.querySelectorAll('[data-tab]')) if (a.dataset.tab === tab) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    document.title = (main.querySelector('h1')?.textContent.trim() || 'My desk') + ' · Folio';
    if (typed >= 0) { const box = main.querySelector('input[type=search]'); box.focus(); box.setSelectionRange(typed, typed); }
    const open = view === 'exam' && params().get('t') ? document.getElementById('t-' + params().get('t')) : null;
    if (moveFocus) {
      if (open) { open.scrollIntoView({block:'center'}); open.querySelector('summary').focus({preventScroll:true}); }
      else if (location.hash && document.getElementById(location.hash.slice(1))) document.getElementById(location.hash.slice(1)).scrollIntoView();
      else { window.scrollTo(0, 0); main.focus({preventScroll:true}); }
    }
  }
  let stateKey = '';
  function tick() {
    if (!desk) return;
    const at = now();
    for (const node of document.querySelectorAll('[data-count]')) { const e = desk.exams.find(x => x.id === node.dataset.count); const text = countdown(e, at); if (node.textContent !== text) node.textContent = text; }
    const key = desk.exams.map(e => examState(e, at)).join();
    if (stateKey && key !== stateKey && !main.contains(document.activeElement?.closest('form,details'))) render(false);
    stateKey = key;
  }
  async function start() {
    loadLocal();
    main.replaceChildren(el('p', {role:'status'}, 'Opening your desk…'));
    try {
      const [d, p] = await Promise.allSettled([call('/api/desk'), call('/api/progress')]);
      if (d.status === 'rejected') throw d.reason;
      if (p.status === 'fulfilled') merge(progress, p.value); else saveState.textContent = 'Showing the progress saved on this device.';
      desk = d.value;
      if (desk.empty) { desk = {exams:[], guides:[], videos:[]}; index(); main.replaceChildren(el('h1', {}, 'Your desk is empty'), el('p', {class:'lead'}, 'Choose your Folio desk file to set it up.'), tools()); return; }
      index(); keepLocal(); render(false); push(); if (p.status === 'fulfilled') saveState.textContent = savedText();
      const open = params().get('t') && document.getElementById('t-' + params().get('t')); if (open) open.scrollIntoView({block:'center'});
      stateKey = ''; tick();
    } catch (error) {
      main.replaceChildren(el('h1', {}, 'Your desk didn’t open'), el('p', {class:'lead error', role:'alert'}, error.name === 'AbortError' ? 'It took too long.' : error instanceof TypeError ? 'Check your connection, then try again.' : error.message),
        el('div', {class:'row-actions'}, el('button', {type:'button', class:'primary', onclick:start}, 'Try again'), ext('Public exam dates', hub + 'dates.html', 'action')));
    }
  }
  document.addEventListener('click', event => {
    const a = event.target.closest('a[data-in],nav.tabs a[href^="/folio/desk/"]');
    if (!a || event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault(); go(a.getAttribute('href').split('?')[1] || '');
  });
  window.addEventListener('popstate', () => render(true));
  for (const name of ['focus', 'pageshow', 'online']) window.addEventListener(name, () => { tick(); push(); pull(name === 'online'); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(); });
  setInterval(tick, 15000);
  start();
})();
