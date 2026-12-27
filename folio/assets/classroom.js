(() => {
  'use strict';
  const byId = id => document.getElementById(id);
  const controls = ['query', 'subject', 'course'].map(byId);
  const [query, subject, course] = controls;
  const empty = () => ({classes: [], posts: []});
  const sessionFiles = new Map();
  const openUrls = new Set();
  const pendingImports = [];
  const pickReasons = new Map();
  const pageSize = 30;
  const filePageSize = 30;
  const openedPosts = new Set();
  let database, current = empty(), courseMap = new Map(), searchRows = [], visibleLimit = pageSize;
  let writing = false;

  function element(tag, value, className) {
    const node = document.createElement(tag);
    if (value) node.textContent = value;
    if (className) node.className = className;
    return node;
  }
  function clean(value) { return ['string', 'number'].includes(typeof value) ? String(value).trim() : ''; }
  function safeLink(value) {
    try {
      const url = new URL(clean(value));
      return ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password ? url.href : '';
    } catch { return ''; }
  }
  function driveLink(value, folder = false) {
    const safe = safeLink(value);
    if (!safe) return '';
    const url = new URL(safe);
    if (url.protocol !== 'https:' || url.port) return '';
    if (url.hostname === 'drive.google.com') {
      if (/^\/drive\/(?:u\/\d+\/)?folders\/[\w-]+\/?$/.test(url.pathname)) return safe;
      if (!folder && (/^\/file\/(?:u\/\d+\/)?d\/[\w-]+(?:\/|$)/.test(url.pathname) ||
          (url.pathname === '/open' && /^[\w-]+$/.test(url.searchParams.get('id') || '')))) return safe;
    }
    if (!folder && url.hostname === 'docs.google.com' &&
        /^\/(?:document|spreadsheets|presentation|forms|drawings)\/(?:u\/\d+\/)?d\/[\w-]+(?:\/|$)/.test(url.pathname)) return safe;
    return '';
  }
  function safePath(value) {
    const path = clean(value);
    if (!path || /[\\:\u0000-\u001f]/.test(path) || path.split('/').some(part => !part || part === '.' || part === '..')) return '';
    return path;
  }
  function externalLink(title, url) {
    const link = element('a', title);
    link.href = url; link.target = '_blank'; link.rel = 'noopener noreferrer';
    return link;
  }
  function note(message, error = false) {
    byId('feedback').textContent = message;
    byId('feedback').classList.toggle('error', error);
  }
  function count(n, unit) { return n + ' ' + unit + (n === 1 ? '' : unit === 'class' ? 'es' : 's'); }
  function normalise(value) { return value.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); }
  function postKey(post) { return JSON.stringify([post.courseId, post.id]); }
  function materialIdentity(material) { return material.url || material.path || material.title; }
  function nonnegative(value) { return Number.isSafeInteger(value) && value >= 0 ? value : null; }

  function parseArchive(raw, files) {
    if (raw?.schemaVersion !== 1 || !Array.isArray(raw.classes) || !Array.isArray(raw.posts)) {
      throw new Error('Choose a Folio archive.json with a list of classes and posts.');
    }
    const classes = raw.classes.map(item => {
      if (!item || !clean(item.id) || !clean(item.name)) throw new Error('A class in this index has no ID or name.');
      return {id:clean(item.id), name:clean(item.name), subject:clean(item.subject) || 'Other', year:clean(item.year), state:clean(item.state), url:safeLink(item.url)};
    });
    const classIds = new Set(classes.map(item => item.id));
    if (Array.isArray(raw.coverage) || clean(raw.status)) {
      const coverageByClass = new Map(classes.map(c => [c.id, []]));
      for (const section of Array.isArray(raw.coverage) ? raw.coverage : []) {
        const sections = coverageByClass.get(clean(section?.courseId));
        if (!sections || !clean(section.section)) continue;
        sections.push({section:clean(section.section), status:clean(section.status), detail:clean(section.detail),
          posts:nonnegative(section.posts), unverifiedAuthors:nonnegative(section.unverifiedAuthors) || 0});
      }
      const status = clean(raw.status);
      const finished = Boolean(clean(raw.finishedAt)) || /^finished\b/i.test(status);
      for (const cls of classes) {
        cls.export = {status, pending:Boolean(status && !finished), finished,
          time:Date.parse(clean(raw.finishedAt) || clean(raw.updatedAt) || clean(raw.createdAt)) || 0,
          sections:coverageByClass.get(cls.id)};
      }
    }
    const blobs = new Map();
    const importId = crypto.randomUUID();
    const posts = raw.posts.map(item => {
      if (!item || !clean(item.id) || !classIds.has(clean(item.courseId))) throw new Error('A post in this index is missing its ID or classroom.');
      const materials = (Array.isArray(item.materials) ? item.materials : []).filter(Boolean).map(material => {
        const path = safePath(material.path);
        const file = path && files.get(path);
        const title = clean(material.title) || (path && path.split('/').pop()) || 'Attachment';
        const result = {title, path, url:safeLink(material.url), copyUrl:driveLink(material.copyUrl),
          status:clean(material.status), detail:clean(material.detail), kind:clean(material.kind)};
        if (file) {
          result.fileKey = JSON.stringify([importId, path]);
          result.fileName = file.name;
          blobs.set(result.fileKey, file);
        }
        return result;
      });
      return {id:clean(item.id), courseId:clean(item.courseId), title:clean(item.title) || 'Untitled post', instructions:clean(item.instructions),
        topic:clean(item.topic), date:clean(item.date), kind:clean(item.kind), url:safeLink(item.url), materials};
    });
    const picks = Array.isArray(raw.examTechniquePicks) ? raw.examTechniquePicks : [];
    const examTechniquePicks = picks.filter(p => clean(p?.id) && clean(p?.courseId)).map(p => ({
      id:clean(p.id), courseId:clean(p.courseId), reason:clean(p.reason)
    }));
    return {classes, posts, blobs, privateFolderUrl:driveLink(raw.privateFolderUrl, true), examTechniquePicks};
  }
  function merge(before, incoming) {
    const classes = new Map(before.classes.map(item => [item.id, item]));
    const posts = new Map(before.posts.map(item => [postKey(item), item]));
    const olderClasses = new Set();
    for (const item of incoming.classes) {
      const previous = classes.get(item.id)?.export;
      const latest = item.export;
      const older = previous && latest && previous.time && latest.time &&
        (latest.time < previous.time || (latest.time === previous.time && previous.finished && !latest.finished));
      if (older) olderClasses.add(item.id);
      classes.set(item.id, {...item, export:older || !latest ? previous : latest});
    }
    for (const item of incoming.posts) {
      const key = postKey(item);
      const saved = posts.get(key);
      const keepSaved = saved && olderClasses.has(item.courseId);
      const newer = keepSaved ? saved : item;
      const fallback = keepSaved ? item : saved;
      const old = new Map((fallback?.materials || []).map(m => [materialIdentity(m), m]));
      const materials = newer.materials.map(m => {
        const prior = old.get(materialIdentity(m));
        return {...m, copyUrl:m.copyUrl || prior?.copyUrl || '',
          fileKey:m.fileKey || prior?.fileKey || '', fileName:m.fileName || prior?.fileName || ''};
      });
      posts.set(key, {...newer, materials});
    }
    const picks = new Map((before.examTechniquePicks || []).map(p => [postKey(p), p]));
    for (const pick of incoming.examTechniquePicks || []) picks.set(postKey(pick), pick);
    return {classes:[...classes.values()], posts:[...posts.values()],
      privateFolderUrl:incoming.privateFolderUrl || before.privateFolderUrl || '', examTechniquePicks:[...picks.values()]};
  }
  function openDatabase() {
    return new Promise((resolve, reject) => {
      const open = indexedDB.open('folio-classroom-private-v1', 1);
      open.onupgradeneeded = () => {
        open.result.createObjectStore('archive');
        open.result.createObjectStore('files');
      };
      open.onerror = () => reject(open.error);
      open.onsuccess = () => {
        open.result.onversionchange = () => { open.result.close(); database = null; };
        resolve(open.result);
      };
    });
  }
  function read(store, key) {
    return new Promise((resolve, reject) => {
      const request = database.transaction(store).objectStore(store).get(key);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }
  function save(incoming) {
    return new Promise((resolve, reject) => {
      const tx = database.transaction(['archive', 'files'], 'readwrite');
      const archive = tx.objectStore('archive'), files = tx.objectStore('files');
      const prior = archive.get('current');
      let next;
      prior.onsuccess = () => {
        const saved = prior.result || empty();
        // Keep any session-only import when storage becomes available later.
        next = pendingImports.reduce(merge, saved);
        next = merge(next, incoming);
        archive.put(next, 'current');
        const used = new Set(next.posts.flatMap(post => post.materials.map(m => m.fileKey)));
        for (const [key, file] of sessionFiles) if (used.has(key)) files.put(file, key);
        for (const [key, file] of incoming.blobs) if (used.has(key)) files.put(file, key);
        for (const post of saved.posts) for (const m of post.materials) if (m.fileKey && !used.has(m.fileKey)) files.delete(m.fileKey);
      };
      tx.oncomplete = () => resolve(next);
      tx.onerror = tx.onabort = () => reject(tx.error || new Error('Storage unavailable'));
    });
  }

  function selectedFiles(list, directory) {
    if (!directory) return {index:list[0], files:new Map()};
    const candidates = list.filter(file => file.name.toLowerCase() === 'archive.json')
      .sort((a,b) => a.webkitRelativePath.split('/').length - b.webkitRelativePath.split('/').length);
    if (!candidates.length) throw new Error('Choose the extracted folder containing archive.json, or select the index separately.');
    const index = candidates[0], path = index.webkitRelativePath;
    if (candidates[1] && candidates[1].webkitRelativePath.split('/').length === path.split('/').length) {
      throw new Error('This folder contains several archives. Choose one exported folder at a time.');
    }
    const prefix = path.slice(0, path.lastIndexOf('/') + 1);
    const files = new Map();
    for (const file of list) {
      if (!file.webkitRelativePath.startsWith(prefix)) continue;
      const relative = safePath(file.webkitRelativePath.slice(prefix.length));
      if (relative) files.set(relative, file);
    }
    return {index, files};
  }
  function disableImports(disabled) {
    for (const id of ['folder', 'index', 'paste-toggle', 'paste-save', 'index-text', 'clear-archive']) byId(id).disabled = disabled;
  }
  async function importArchive(source) {
    if (writing) return false;
    writing = true;
    disableImports(true);
    note('Reading the archive on this device…');
    try {
      const {text, files} = await source();
      let json;
      try { json = JSON.parse(text); }
      catch { throw new Error('This index could not be read as JSON. Check that it contains the complete archive.json.'); }
      const incoming = parseArchive(json, files);
      try {
        if (!database) throw new Error('No local storage');
        current = await save(incoming);
        sessionFiles.clear(); pendingImports.length = 0;
        note('Archive saved on this device.');
      } catch {
        current = merge(current, incoming);
        pendingImports.push(incoming);
        for (const [key, value] of incoming.blobs) sessionFiles.set(key, value);
        note('This import is available for this visit. Browser storage could not save it. Keep the original folder.', true);
      }
      showArchive();
      return true;
    } catch (error) {
      note(error.message || 'This archive could not be imported.', true);
      return false;
    } finally {
      writing = false;
      disableImports(false);
    }
  }
  async function importFiles(input, directory) {
    if (!input.files?.length) return;
    await importArchive(async () => {
      const {index, files} = selectedFiles([...input.files], directory);
      return {text:await index.text(), files};
    });
    input.value = '';
  }
  function togglePaste(open) {
    byId('paste-panel').hidden = !open;
    byId('paste-toggle').setAttribute('aria-expanded', String(open));
    (open ? byId('index-text') : byId('paste-toggle')).focus();
  }

  function options(select, choices, all) {
    const old = select.value;
    select.replaceChildren(new Option(all, ''));
    for (const [value, label] of choices) select.add(new Option(label, value));
    if (choices.some(([key]) => key === old)) select.value = old;
  }
  function classOptions() {
    const list = current.classes.filter(c => !subject.value || c.subject === subject.value);
    options(course, list.map(c => [c.id, c.name]), 'All classes');
  }
  function renderCoverage() {
    const coverage = byId('coverage'), body = byId('coverage-body');
    const classes = current.classes.filter(c => c.export);
    coverage.hidden = !classes.length;
    body.replaceChildren();
    if (!classes.length) return;
    let attention = 0;
    const pending = new Set();
    for (const cls of classes) {
      const exp = cls.export;
      if (exp.pending) pending.add(exp.status);
      body.append(element('strong', cls.name));
      const list = element('ul');
      for (const sec of exp.sections) {
        const read = sec.status.toLowerCase() === 'read';
        if (!read || sec.unverifiedAuthors) attention++;
        const bits = [sec.section, sec.status || 'Status unknown'];
        if (sec.posts !== null) bits.push(count(sec.posts, 'post') + ' collected');
        if (sec.unverifiedAuthors) bits.push(count(sec.unverifiedAuthors, 'post') + ' omitted because the author could not be verified as a teacher');
        if (sec.detail) bits.push(sec.detail);
        list.append(element('li',bits.join(' · ')));
      }
      if (!exp.sections.length) list.append(element('li',exp.pending ? 'Section counts are pending.' : 'This index provides no section counts.'));
      body.append(list);
    }
    if (pending.size) body.prepend(element('p','Import the updated archive when the export finishes. ' + [...pending].join(' / ') + '.'));
    const summary = ['Export coverage'];
    if (pending.size) summary.push('export in progress');
    if (attention) summary.push(count(attention, 'section') + ' to review');
    byId('coverage-summary').textContent = summary.join(' · ');
    coverage.classList.toggle('attention', Boolean(pending.size || attention));
  }
  function showArchive() {
    if (current.posts.length) byId('local-panel').open = true;
    const folder = byId('drive-folder');
    const privateUrl = driveLink(current.privateFolderUrl, true);
    folder.hidden = !privateUrl;
    if (privateUrl) folder.href = privateUrl;
    else folder.removeAttribute('href');
    pickReasons.clear();
    for (const pick of current.examTechniquePicks || []) pickReasons.set(postKey(pick), pick.reason);
    const pickFilter = byId('technique-filter');
    pickFilter.hidden = !current.posts.some(post => pickReasons.has(postKey(post)));
    if (pickFilter.hidden) pickFilter.setAttribute('aria-pressed', 'false');
    byId('workspace').hidden = !current.classes.length && !current.posts.length;
    courseMap = new Map(current.classes.map(c => [c.id, c]));
    searchRows = current.posts.map(post => {
      const cls = courseMap.get(post.courseId);
      const words = [cls?.name, cls?.subject, cls?.year, cls?.state, post.title, post.instructions, post.kind, post.topic];
      return {post, metadataSearch:normalise(words.filter(Boolean).join(' ')),
        materials:post.materials.map((material, index) => ({material, index, search:normalise(material.title)})),
        time:Date.parse(post.date) || 0};
    }).sort((a,b) => b.time - a.time || a.post.title.localeCompare(b.post.title));
    const subjects = [...new Set(current.classes.map(c => c.subject))].sort();
    options(subject, subjects.map(s => [s,s]), 'All subjects'); classOptions();
    renderCoverage();
    const clsList = byId('course-list');
    clsList.replaceChildren();
    for (const cls of current.classes) {
      const li = element('li');
      const title = [cls.name, cls.year, cls.state?.toUpperCase() === 'ARCHIVED' ? 'Archived' : ''].filter(Boolean).join(' · ');
      li.append(cls.url ? externalLink(title, cls.url) : document.createTextNode(title)); clsList.append(li);
    }
    const local = new Set(current.posts.flatMap(post => post.materials.map(m => m.fileKey).filter(Boolean)));
    byId('totals').textContent = [count(current.classes.length,'class'), count(current.posts.length,'post'), count(local.size, 'local file')].join(' · ');
    visibleLimit = pageSize;
    renderPosts();
  }

  function addCopy(row, material, details, hrefs) {
    const button = element('button', 'Download copy', 'copy-button'); button.type = 'button'; row.append(button);
    button.addEventListener('click', async () => {
      button.disabled = true;
      try {
        const file = sessionFiles.get(material.fileKey) || (database && await read('files',material.fileKey));
        if (!file) { button.replaceWith(element('span','Choose the folder again for this copy.', 'file-status')); return; }
        if (!details.isConnected || !details.open || !row.isConnected) return;
        const url = URL.createObjectURL(file);
        openUrls.add(url); hrefs.add(url);
        const link = element('a', 'Download copy');
        link.href = url;
        link.download = (material.fileName || material.path.split('/').pop() || material.title).replace(/[\\/\u0000-\u001f]/g, '_');
        button.replaceWith(link); link.click();
      } catch { note('This copy could not be read. You can reselect the archive folder.', true); }
      finally { button.disabled = false; }
    });
  }
  function focusFirst(container) {
    const target = container?.querySelector('summary, a, button') || container;
    if (!target) return;
    if (!target.matches('summary, a, button')) target.tabIndex = -1;
    target.focus();
  }
  function card(row, terms) {
    const post = row.post, id = postKey(post);
    const details = element('details', '', 'archive-post');
    details.dataset.postKey = id;
    const summary = element('summary', post.title);
    const cls = courseMap.get(post.courseId);
    const parsedDate = Date.parse(post.date);
    const date = Number.isFinite(parsedDate) ? new Date(parsedDate).toLocaleDateString('en-GB') : post.date;
    summary.append(element('span', [cls?.name, post.topic, post.kind, date].filter(Boolean).join(' · '), 'post-meta'));
    const reason = pickReasons.get(id);
    if (reason && byId('technique-filter').getAttribute('aria-pressed') === 'true') {
      summary.append(element('span', reason, 'pick-reason'));
    }
    details.append(summary);
    const hrefs = new Set();
    const fileState = {limit:filePageSize, showAll:false};
    function releaseCopies() {
      for (const url of hrefs) { URL.revokeObjectURL(url); openUrls.delete(url); }
      hrefs.clear();
    }
    function materialRow(item) {
      const mat = item.material, file = element('li');
      file.append(element('strong', mat.title, 'attachment-title'));
      if (mat.fileKey) addCopy(file, mat, details, hrefs);
      const information = [];
      if (!mat.fileKey && !mat.copyUrl && mat.path) information.push('Select folder for copy');
      if (mat.status && (!mat.path || !/^saved$/i.test(mat.status))) information.push(mat.status);
      if (mat.detail) information.push(mat.detail);
      if (information.length) file.append(element('span',information.join(' · '),'file-status'));
      if (mat.copyUrl) file.append(externalLink('Drive copy',mat.copyUrl));
      if (mat.url) file.append(externalLink('Open original',mat.url));
      return file;
    }
    function fillCard() {
      if (details.querySelector('.post-body')) return;
      const body = element('div', '', 'post-body');
      if (post.instructions) body.append(element('p', post.instructions, 'instructions'));
      if (row.materials.length) {
        const required = terms.filter(term => !row.metadataSearch.includes(term));
        const matching = required.length ? row.materials.filter(item => required.every(term => item.search.includes(term))) : row.materials;
        const filtered = matching.length < row.materials.length;
        const ranked = row.materials.map(item => ({...item, score:terms.reduce((n, term) => n + Number(item.search.includes(term)), 0)}))
          .sort((a,b) => b.score - a.score || a.index - b.index);
        const heading = element('div', '', 'local-files-heading');
        const total = element('p', '', 'local-files-count');
        const toggle = element('button', 'Show all files', 'quiet'); toggle.type = 'button'; toggle.hidden = !filtered;
        const files = element('ul', '', 'attachments');
        const more = element('button', '', 'picker local-files-more'); more.type = 'button';
        more.setAttribute('aria-label', 'Show more files from ' + post.title);
        heading.append(total, toggle); body.append(heading, files, more);
        let selected = [], rendered = 0;
        function appendFiles(moveFocus = false) {
          const added = selected.slice(rendered, fileState.limit).map(materialRow);
          files.append(...added); rendered += added.length;
          more.hidden = rendered >= selected.length;
          more.textContent = 'Show ' + Math.min(filePageSize, selected.length - rendered) + ' more files';
          if (moveFocus) focusFirst(added[0]);
        }
        function renderFiles() {
          releaseCopies(); files.replaceChildren(); rendered = 0;
          selected = filtered && !fileState.showAll ? matching : ranked;
          total.textContent = filtered && !fileState.showAll
            ? count(matching.length, 'matching file') + ' · ' + row.materials.length.toLocaleString('en-GB') + ' total'
            : row.materials.length.toLocaleString('en-GB') + (row.materials.length === 1 ? ' file or link' : ' files and links');
          toggle.textContent = fileState.showAll ? 'Show matching files' : 'Show all files';
          toggle.setAttribute('aria-pressed', String(fileState.showAll));
          appendFiles();
        }
        toggle.addEventListener('click', () => { fileState.showAll = !fileState.showAll; fileState.limit = filePageSize; renderFiles(); });
        more.addEventListener('click', () => { fileState.limit = Math.min(selected.length, rendered + filePageSize); appendFiles(true); });
        renderFiles();
      }
      if (post.url) {
        const link = externalLink('Original Classroom post',post.url); link.className = 'source-link'; body.append(link);
      } else if (!post.instructions && !post.materials.length) body.append(element('p','This index contains the post title only.'));
      details.append(body);
    }
    details.addEventListener('toggle', () => {
      if (!details.isConnected) return;
      if (details.open) { openedPosts.add(id); fillCard(); }
      else {
        openedPosts.delete(id);
        details.querySelector('.post-body')?.remove();
        releaseCopies();
      }
    });
    if (openedPosts.has(id)) { details.open = true; fillCard(); }
    return details;
  }
  function renderPosts(append = false) {
    const container = byId('posts');
    if (!append) {
      for (const post of container.children) {
        if (post.open) openedPosts.add(post.dataset.postKey); else openedPosts.delete(post.dataset.postKey);
      }
      for (const url of openUrls) URL.revokeObjectURL(url);
      openUrls.clear();
    }
    const terms = normalise(query.value.trim()).split(/\s+/).filter(Boolean);
    const techniqueOnly = byId('technique-filter').getAttribute('aria-pressed') === 'true';
    const matching = searchRows.filter(row => {
      const post = row.post;
      if ((techniqueOnly && !pickReasons.has(postKey(post))) ||
          (subject.value && courseMap.get(post.courseId)?.subject !== subject.value) ||
          (course.value && post.courseId !== course.value)) return false;
      const required = terms.filter(term => !row.metadataSearch.includes(term));
      return !required.length || row.materials.some(item => required.every(term => item.search.includes(term)));
    });
    const shown = matching.slice(0, visibleLimit);
    const added = shown.slice(append ? container.children.length : 0).map(row => card(row, terms));
    if (append) container.append(...added); else container.replaceChildren(...added);
    byId('matches').textContent = matching.length ? count(matching.length,'matching post') : 'No posts match these filters.';
    byId('more').hidden = matching.length <= shown.length;
    if (append) focusFirst(added[0]);
  }
  async function clearAll() {
    if (writing || !window.confirm('Remove the saved posts and file copies from this browser? Your original archive folder and Google Classroom files will stay available.')) return;
    writing = true;
    try {
      if (database) await new Promise((resolve,reject) => {
        const tx = database.transaction(['archive','files'],'readwrite');
        tx.objectStore('archive').clear(); tx.objectStore('files').clear();
        tx.oncomplete = resolve; tx.onerror = tx.onabort = () => reject(tx.error);
      });
      current = empty(); sessionFiles.clear(); pendingImports.length = 0; query.value = ''; showArchive();
      note('The saved archive has been cleared from this browser.');
    } catch { note('Browser storage could not clear the archive. Try again.',true); }
    finally { writing = false; }
  }
  async function start() {
    disableImports(true);
    try {
      database = await openDatabase(); current = await read('archive','current') || empty();
      note(current.classes.length || current.posts.length ? 'Showing the archive saved on this device.' : 'Choose an index above to use a local copy. Your synced archive is available separately.');
    } catch { database = null; note('You can import an archive for this visit. This browser could not open its local storage.', true); }
    showArchive();
    disableImports(false);
  }
  byId('folder').addEventListener('change', event => importFiles(event.target, true));
  byId('index').addEventListener('change', event => importFiles(event.target, false));
  byId('paste-toggle').addEventListener('click', () => togglePaste(byId('paste-panel').hidden));
  byId('paste-save').addEventListener('click', async () => {
    const input = byId('index-text');
    if (!input.value.trim()) { note('Paste your archive JSON first.', true); input.focus(); return; }
    if (await importArchive(() => ({text:input.value, files:new Map()}))) {
      input.value = '';
      togglePaste(false);
    }
  });
  byId('filters').addEventListener('submit', event => event.preventDefault());
  byId('technique-filter').addEventListener('click', event => {
    const filter = event.currentTarget;
    filter.setAttribute('aria-pressed', String(filter.getAttribute('aria-pressed') !== 'true'));
    visibleLimit = pageSize; renderPosts();
  });
  for (const control of controls) control.addEventListener(control === query ? 'input' : 'change', () => {
    if (control === subject) classOptions(); visibleLimit = pageSize; renderPosts();
  });
  byId('more').addEventListener('click', () => { visibleLimit += pageSize; renderPosts(true); });
  byId('clear-archive').addEventListener('click', clearAll);
  start();
})();
