(() => {
  'use strict';
  const el = id => document.getElementById(id);
  const text = value => typeof value === 'string' || typeof value === 'number' ? String(value).trim() : '';
  const list = value => Array.isArray(value) ? value : [];
  const key = value => JSON.stringify([text(value.courseId), text(value.id)]);
  const normalise = value => text(value).normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const quantity = (n, one, many = one + 's') => n.toLocaleString('en-GB') + ' ' + (n === 1 ? one : many);
  const join = items => items.filter(Boolean).join(' · ');
  const postPageSize = 35, filePageSize = 30;
  const queryKeys = ['q', 'subject', 'course', 'academicYear', 'technique'];
  const openedPosts = new Set(), fileStates = new Map();
  let rows = [], classes = new Map(), matches = [], activeTerms = [], shown = 0;
  let currentArchive = null, firstLoad = true, loading = false, searchTimer = null;

  function node(tag, value, className) {
    const result = document.createElement(tag);
    if (value) result.textContent = value;
    if (className) result.className = className;
    return result;
  }
  function safeUrl(raw, driveOnly = false) {
    try {
      const url = new URL(text(raw));
      if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password) return '';
      if (driveOnly && (url.protocol !== 'https:' || url.port || !['drive.google.com', 'docs.google.com'].includes(url.hostname))) return '';
      return url.href;
    } catch { return ''; }
  }
  function link(label, url) {
    const a = node('a', label);
    a.href = folioVault.school(url); a.target = '_blank'; a.rel = 'noopener noreferrer';
    return a;
  }
  function message(id, value, error = false) {
    const status = el(id);
    status.textContent = value;
    status.classList.toggle('error', error);
    status.hidden = !value;
  }
  function notice(value, error = false, retry = false) {
    message('notice', value, error);
    el('notice-area').hidden = !value;
    el('retry-load').hidden = !retry;
  }
  function dateLabel(raw) {
    const value = text(raw);
    if (!/^\d{4}-\d{2}-\d{2}/.test(value)) return value;
    const date = new Date(value);
    if (!Number.isFinite(date.getTime())) return value;
    return date.toLocaleDateString('en-GB', {day:'numeric', month:'short', year:'numeric', timeZone:'Europe/London'});
  }
  function schoolYear(raw) {
    const value = text(raw), match = /^(\d{4})-(\d{2})-(\d{2})(?:$|T)/.exec(value);
    if (!match) return '';
    const date = new Date(value);
    if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value.slice(0, 10)) return '';
    const start = Number(match[1]) - (Number(match[2]) < 9 ? 1 : 0);
    return String(start) + '-' + String(start + 1).slice(-2);
  }
  function currentFilters() {
    return {q:el('search').value.trim(), subject:el('subject').value, course:el('course').value,
      academicYear:el('academic-year').value, technique:el('technique').getAttribute('aria-pressed') === 'true'};
  }
  function locationFilters() {
    const params = new URLSearchParams(location.search);
    const hash = location.hash.slice(1).replace(/^\?/, '');
    if (/^(?:q|subject|course|academicYear|technique)=/.test(hash)) {
      for (const [name, value] of new URLSearchParams(hash)) if (queryKeys.includes(name)) params.set(name, value);
    }
    return {q:params.get('q') || '', subject:params.get('subject') || '', course:params.get('course') || '',
      academicYear:params.get('academicYear') || '', technique:/^(1|true)$/i.test(params.get('technique') || '')};
  }
  function writeLocation(filters) {
    try {
      const url = new URL(location.href);
      for (const name of queryKeys) url.searchParams.delete(name);
      for (const name of ['q', 'subject', 'course', 'academicYear']) if (filters[name]) url.searchParams.set(name, filters[name]);
      if (filters.technique) url.searchParams.set('technique', '1');
      if (/^#\??(?:q|subject|course|academicYear|technique)=/.test(url.hash)) url.hash = '';
      if (url.href !== location.href) history.replaceState(null, '', url);
    } catch { /* Filtering still works if browser history is unavailable. */ }
  }
  function refreshCourses(preferred = el('course').value) {
    const subject = el('subject').value;
    const available = [...classes.values()].filter(c => !subject || text(c.subject) === subject);
    el('course').replaceChildren(new Option('All classes', ''), ...available.map(c => new Option(text(c.name), text(c.id))));
    el('course').value = available.some(c => text(c.id) === preferred) ? preferred : '';
  }
  function applyFilters(filters) {
    el('search').value = text(filters.q).slice(0, 256);
    const subject = [...el('subject').options].find(option => normalise(option.value) === normalise(filters.subject));
    el('subject').value = subject?.value || '';
    refreshCourses(text(filters.course));
    el('academic-year').value = [...el('academic-year').options].some(o => o.value === filters.academicYear) ? filters.academicYear : '';
    el('technique').setAttribute('aria-pressed', String(Boolean(filters.technique) && !el('technique').hidden));
  }
  function focusFirst(container) {
    const target = container?.querySelector('summary, a, button') || container;
    if (!target) return;
    if (!target.matches('summary, a, button, input, select, textarea')) target.tabIndex = -1;
    target.focus();
  }
  function materialRow(item) {
    const material = item.material;
    const li = node('li'), header = node('div', '', 'file-row');
    header.append(node('strong', item.title || 'Attachment'));
    const copy = safeUrl(material.copyUrl, true), original = safeUrl(material.url);
    if (copy) header.append(link('Drive copy', copy));
    if (original) header.append(link('Open original', original));
    li.append(header);
    const info = [];
    if (material.path && !copy) info.push('Saved in the archive folder: ' + text(material.path));
    const status = text(material.status);
    if (status && (!/^saved$/i.test(status) || (!copy && !material.path))) info.push(status);
    if (material.detail) info.push(text(material.detail));
    if (info.length) li.append(node('p', join(info), 'copy-status'));
    return li;
  }
  function fileSection(row, terms) {
    const section = node('section', '', 'post-files');
    section.setAttribute('aria-label', 'Files and links for ' + (text(row.post.title) || 'this post'));
    const queryKey = terms.join('\u0000');
    let state = fileStates.get(row.id);
    if (!state || state.queryKey !== queryKey) {
      state = {queryKey, limit:filePageSize, showAll:false}; fileStates.set(row.id, state);
    }
    const required = terms.filter(term => !row.metadataSearch.includes(term));
    const matching = required.length ? row.materials.filter(item => required.every(term => item.search.includes(term))) : [];
    const isFiltered = required.length > 0 && matching.length < row.materials.length;
    const ranked = [...row.materials].sort((a, b) => {
      const score = item => terms.reduce((n, term) => n + (item.search.includes(term) ? 1 : 0), 0);
      return score(b) - score(a) || a.index - b.index;
    });
    const bar = node('div', '', 'files-heading'), count = node('p', '', 'files-count');
    const toggle = node('button', '', 'text-button'); toggle.type = 'button';
    const files = node('ul', '', 'files');
    const more = node('button', '', 'file-more'); more.type = 'button';
    bar.append(count, toggle); section.append(bar, files, more);
    let items = [], rendered = 0;
    function updateMore() {
      const remaining = items.length - rendered;
      more.hidden = remaining <= 0;
      more.textContent = 'Show ' + Math.min(filePageSize, remaining) + ' more files';
      more.setAttribute('aria-label', 'Show more files from ' + (text(row.post.title) || 'this post'));
    }
    function appendFiles(limit, moveFocus = false) {
      const added = items.slice(rendered, Math.min(limit, items.length)).map(materialRow);
      files.append(...added); rendered += added.length; updateMore();
      if (moveFocus) focusFirst(added[0]);
    }
    function renderFiles() {
      items = isFiltered && !state.showAll ? matching : ranked;
      rendered = 0; files.replaceChildren();
      toggle.hidden = !isFiltered;
      toggle.textContent = state.showAll ? 'Show matching files' : 'Show all files';
      toggle.setAttribute('aria-pressed', String(state.showAll));
      count.textContent = isFiltered && !state.showAll
        ? join([quantity(matching.length, 'matching file'), row.materials.length.toLocaleString('en-GB') + ' total'])
        : quantity(row.materials.length, 'file or link', 'files and links');
      appendFiles(state.limit);
    }
    toggle.addEventListener('click', () => { state.showAll = !state.showAll; state.limit = filePageSize; renderFiles(); });
    more.addEventListener('click', () => { state.limit = Math.min(items.length, rendered + filePageSize); appendFiles(state.limit, true); });
    renderFiles();
    return section;
  }
  function postCard(row, technique, terms) {
    const p = row.post;
    const card = node('details', '', 'post'), summary = node('summary', text(p.title) || 'Untitled post');
    card.dataset.postKey = row.id;
    const meta = join([row.subject, text(p.topic), text(p.kind), dateLabel(p.date), quantity(row.materials.length, 'resource')]);
    if (meta) summary.append(node('span', meta, 'meta'));
    if (technique && row.reason) summary.append(node('span', row.reason, 'reason'));
    card.append(summary);
    function fillCard() {
      if (card.querySelector('.content')) return;
      const body = node('div', '', 'content');
      if (p.instructions) body.append(node('p', text(p.instructions), 'instructions'));
      if (row.materials.length) body.append(fileSection(row, terms));
      const original = safeUrl(p.url);
      if (original) body.append(link('Open Classroom post', original));
      if (!body.childNodes.length) body.append(node('p', 'This entry contains the post title.'));
      card.append(body);
    }
    card.addEventListener('toggle', () => {
      if (!card.isConnected) return;
      if (card.open) { openedPosts.add(row.id); fillCard(); } else openedPosts.delete(row.id);
    });
    if (openedPosts.has(row.id)) { card.open = true; fillCard(); }
    return card;
  }
  function rememberOpenPosts() {
    for (const card of el('posts').children) {
      if (card.open) openedPosts.add(card.dataset.postKey); else openedPosts.delete(card.dataset.postKey);
    }
  }
  function appendPosts(moveFocus = false) {
    const technique = el('technique').getAttribute('aria-pressed') === 'true';
    const added = matches.slice(shown, shown + postPageSize).map(row => postCard(row, technique, activeTerms));
    el('posts').append(...added); shown += added.length;
    el('more').hidden = shown >= matches.length;
    el('more').textContent = 'Show ' + Math.min(postPageSize, matches.length - shown) + ' more posts';
    el('match-count').textContent = matches.length
      ? quantity(matches.length, 'matching post') + (shown < matches.length ? ' · showing ' + shown : '')
      : 'No posts match these filters.';
    if (moveFocus) focusFirst(added[0]);
  }
  function renderResults(updateLocation = true) {
    clearTimeout(searchTimer); rememberOpenPosts();
    const filters = currentFilters();
    activeTerms = normalise(filters.q).split(/\s+/).filter(Boolean);
    matches = rows.filter(row => {
      if ((filters.subject && row.subject !== filters.subject) || (filters.course && text(row.post.courseId) !== filters.course) ||
        (filters.academicYear && row.academicYear !== filters.academicYear) || (filters.technique && !row.isPick)) return false;
      const required = activeTerms.filter(term => !row.metadataSearch.includes(term));
      return !required.length || row.materials.some(item => required.every(term => item.search.includes(term)));
    });
    el('posts').replaceChildren(); shown = 0; appendPosts();
    el('empty-results').hidden = matches.length > 0;
    el('clear-filters').hidden = !Object.values(filters).some(Boolean);
    if (updateLocation) writeLocation(filters);
  }
  function clearFilters() {
    applyFilters({q:'', subject:'', course:'', academicYear:'', technique:false});
    renderResults(); el('search').focus();
  }
  function renderCoverage(archive) {
    const group = new Map();
    for (const section of list(archive.coverage)) {
      if (!section) continue;
      const id = text(section.courseId);
      if (!group.has(id)) group.set(id, []);
      group.get(id).push(section);
    }
    const body = el('coverage-content'); body.replaceChildren();
    for (const [id, sections] of group) {
      body.append(node('h2', text(classes.get(id)?.name) || 'Class'));
      const ul = node('ul');
      for (const s of sections) {
        const parts = [text(s.section), text(s.status)];
        if (Number.isInteger(s.posts)) parts.push(quantity(s.posts, 'post'));
        if (s.unverifiedAuthors > 0) parts.push(quantity(s.unverifiedAuthors, 'unverified author'));
        parts.push(text(s.detail)); ul.append(node('li', join(parts)));
      }
      body.append(ul);
    }
    el('coverage').hidden = !body.childNodes.length;
  }
  function renderArchive(archive) {
    if (!archive || !Array.isArray(archive.classes) || !Array.isArray(archive.posts)) throw new Error('The saved archive could not be read. Please try again.');
    const previous = firstLoad ? locationFilters() : currentFilters();
    classes = new Map(archive.classes.filter(Boolean).map(c => [text(c.id), c]));
    const reasons = new Map(list(archive.examTechniquePicks).filter(Boolean).map(pick => [key(pick), text(pick.reason)]));
    const copies = new Set();
    rows = archive.posts.filter(Boolean).map(post => {
      const cls = classes.get(text(post.courseId));
      const subject = text(cls?.subject), reason = reasons.get(key(post)) || '', academicYear = schoolYear(post.date);
      const materials = list(post.materials).filter(Boolean).map((material, index) => {
        const url = safeUrl(material.copyUrl, true); if (url) copies.add(url);
        return {material, index, title:text(material.title), search:normalise(material.title)};
      });
      const metadataSearch = normalise([subject, cls?.name, cls?.year, post.title, post.instructions,
        post.topic, post.kind, post.date, academicYear, reason].map(text).join(' '));
      return {post, id:key(post), subject, reason, materials, metadataSearch, academicYear,
        isPick:reasons.has(key(post)), time:Date.parse(text(post.date)) || 0};
    }).sort((a, b) => b.time - a.time || text(a.post.title).localeCompare(text(b.post.title)));
    currentArchive = archive;
    const folder = safeUrl(archive.privateFolderUrl, true);
    el('drive-folder').hidden = !folder;
    if (folder) el('drive-folder').href = folioVault.school(folder); else el('drive-folder').removeAttribute('href');
    const subjects = [...new Set(rows.map(row => row.subject).filter(Boolean))].sort();
    el('subject').replaceChildren(new Option('All subjects', ''), ...subjects.map(s => new Option(s, s)));
    const years = [...new Set(rows.map(row => row.academicYear).filter(Boolean))].sort().reverse();
    el('academic-year').replaceChildren(new Option('All years', ''), ...years.map(y => new Option(y.replace('-', '–'), y)));
    const picks = rows.filter(row => row.isPick).length;
    el('technique').hidden = picks === 0;
    applyFilters(previous);
    const stats = [quantity(rows.length, 'post'), quantity(picks, 'technique pick')];
    if (copies.size) stats.push(quantity(copies.size, 'Drive copy', 'Drive copies'));
    el('totals').textContent = rows.length ? join(stats) : 'No posts have been added yet.';
    const latest = rows.find(row => row.time > 0);
    message('source-date', latest ? 'Posts through ' + dateLabel(latest.post.date) : '');
    message('sync-date', archive.syncedAt ? 'Last imported ' + dateLabel(archive.syncedAt) + '.' : '');
    el('library').hidden = !rows.length;
    el('empty-archive').hidden = Boolean(rows.length);
    el('download-index').hidden = !rows.length;
    el('import-panel').open = !rows.length;
    renderCoverage(archive); renderResults(false); firstLoad = false;
  }
  async function loadArchive() {
    if (loading) return;
    loading = true; el('retry-load').disabled = true;
    const controller = new AbortController(), timeout = setTimeout(() => controller.abort(), 25000);
    try {
      const response = await fetch('/api/archive', {credentials:'same-origin', cache:'no-store',
        headers:{Accept:'application/json'}, signal:controller.signal});
      if (response.status === 401 || response.status === 403) {
        throw new Error('Open Folio with your private link, then try again.');
      }
      if (!response.ok) throw new Error(response.status >= 500
        ? 'Your saved resources are temporarily unavailable. Please try again.'
        : 'Your resources could not be opened. Please try again.');
      if (!response.headers.get('content-type')?.includes('application/json')) throw new Error('Open Folio with your private link, then try again.');
      const archive = await response.json(); renderArchive(archive);
      notice(archive.attachmentSync?.state === 'pending'
        ? 'Your posts are available. Some Drive links are still being restored. Try again to refresh them.' : '', false, archive.attachmentSync?.state === 'pending');
    } catch (error) {
      if (!currentArchive) el('totals').textContent = 'Your resources haven’t loaded yet.';
      const detail = error.name === 'AbortError' ? 'Opening your resources took too long. Please try again.'
        : error instanceof TypeError ? 'Check your connection, then try again.' : error.message;
      notice(detail || 'Your resources could not be opened. Please try again.', true, true);
      throw error;
    } finally { clearTimeout(timeout); loading = false; el('retry-load').disabled = false; }
  }
  async function importArchive(readText) {
    const file = el('archive-file'), save = el('import-paste');
    if (save.disabled || loading) return;
    file.disabled = save.disabled = true; message('import-feedback', 'Reading your archive…');
    try {
      const raw = (await readText()).trim();
      if (!raw) throw new Error('Choose an archive.json file or paste the archive JSON.');
      try { JSON.parse(raw); } catch { throw new Error('This JSON is incomplete or invalid. Check that the full index was included.'); }
      message('import-feedback', 'Saving your resources…');
      const response = await fetch('/api/archive', {method:'POST', credentials:'same-origin', cache:'no-store',
        headers:{'Content-Type':'application/json', Accept:'application/json'}, body:raw});
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(text(result.error) || 'The archive could not be saved. Check your connection and try again.');
      message('import-feedback', 'Saved. Opening your resources…');
      try { await loadArchive(); }
      catch { el('import-panel').open = true; throw new Error('Your resources were saved. Use Try again above to reopen them.'); }
      el('archive-json').value = ''; message('import-feedback', '');
      if (!currentArchive?.attachmentSync || currentArchive.attachmentSync.state !== 'pending') notice('Resources saved and reopened.');
    } catch (error) {
      el('import-panel').open = true; message('import-feedback', error.message || 'The import could not be completed.', true);
    } finally { file.value = ''; file.disabled = save.disabled = false; }
  }
  function downloadIndex() {
    if (!currentArchive) return;
    try {
      const blob = new Blob([JSON.stringify(currentArchive, null, 2)], {type:'application/json'});
      const url = URL.createObjectURL(blob), a = node('a');
      a.href = url; a.download = 'Folio-Classroom-index-' + new Date().toISOString().slice(0, 10) + '.json';
      document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
      message('backup-feedback', 'Index downloaded with your posts and resource links. Attachment files remain in Drive.');
    } catch { message('backup-feedback', 'The download could not be started. Please try again.', true); }
  }
  el('filters').addEventListener('submit', event => { event.preventDefault(); renderResults(); });
  el('search').addEventListener('input', () => { clearTimeout(searchTimer); searchTimer = setTimeout(() => renderResults(), 120); });
  el('subject').addEventListener('change', () => { refreshCourses(); renderResults(); });
  for (const id of ['course', 'academic-year']) el(id).addEventListener('change', () => renderResults());
  el('technique').addEventListener('click', () => {
    const button = el('technique'); button.setAttribute('aria-pressed', String(button.getAttribute('aria-pressed') !== 'true')); renderResults();
  });
  el('more').addEventListener('click', () => appendPosts(true));
  el('clear-filters').addEventListener('click', clearFilters); el('empty-clear').addEventListener('click', clearFilters);
  el('retry-load').addEventListener('click', () => { notice('Opening your saved resources…'); loadArchive().catch(() => {}); });
  el('download-index').addEventListener('click', downloadIndex);
  el('import-paste').addEventListener('click', () => importArchive(() => el('archive-json').value));
  el('archive-file').addEventListener('change', () => {
    const file = el('archive-file').files?.[0]; if (file) importArchive(() => file.text());
  });
  const restoreLocation = () => { if (currentArchive) { applyFilters(locationFilters()); renderResults(false); } };
  window.addEventListener('popstate', restoreLocation);
  window.addEventListener('hashchange', () => { if (/^#\??(?:q|subject|course|academicYear|technique)=/.test(location.hash)) restoreLocation(); });
  loadArchive().catch(() => {});
})();
