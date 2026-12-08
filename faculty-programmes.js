(() => {
  const programmes = [...document.querySelectorAll('[data-programme]')];
  const choices = [...document.querySelectorAll('.programme-link')];
  const tabs = [...document.querySelectorAll('[data-guide-tab]')];

  function selectedFromAddress() {
    const target = document.getElementById(location.hash.slice(1));
    return target?.closest('[data-programme]') || programmes[0];
  }

  function showProgramme(selected) {
    for (const section of programmes) section.hidden = section !== selected;
    for (const link of choices) {
      if (link.hash.slice(1) === selected.id) link.setAttribute('aria-current', 'true');
      else link.removeAttribute('aria-current');
    }
    for (const tab of tabs) tab.hash = selected.id;
  }

  if (choices.length) {
    showProgramme(selectedFromAddress());
    for (const link of choices) {
      link.addEventListener('click', event => {
        if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button !== 0) return;
        event.preventDefault();
        if (link.hash !== location.hash) history.pushState(null, '', link.hash);
        showProgramme(selectedFromAddress());
      });
    }
    window.addEventListener('hashchange', () => showProgramme(selectedFromAddress()));
    window.addEventListener('popstate', () => showProgramme(selectedFromAddress()));
  }

  function searchable(text) {
    return text.toLowerCase().normalize('NFKD').replace(/\p{M}/gu, '')
      .replace(/[’'ʿʾ‘ʼـ]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي')
      .replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  }

  for (const search of document.querySelectorAll('[data-program-search]')) {
    const section = search.closest('[data-search-scope]');
    const field = search.querySelector('input');
    const status = search.querySelector('[aria-live]');
    const isBook = search.dataset.kind === 'book';
    const rowSelector = isBook ? '[data-book-row]' : '[data-row]';
    const rows = [...section.querySelectorAll(rowSelector)];
    const disclosures = [...section.querySelectorAll('details')];
    let previousState;
    const terms = rows.map(row => {
      const fields = isBook ? '.book-title, .arabic, .author, .note' : '.course-title, .arabic, .note';
      const text = [...row.querySelectorAll(fields)].map(part => part.textContent);
      if (isBook) text.push(row.closest('.reading-group').querySelector('h3').textContent);
      return searchable(text.join(' '));
    });
    const groups = [...section.querySelectorAll('[data-section]')].reverse();
    function filter() {
      const query = searchable(field.value);
      const words = query.split(' ').filter(Boolean);
      let count = 0;
      rows.forEach((row, i) => {
        row.hidden = !words.every(word => terms[i].includes(word));
        if (!row.hidden) count++;
      });
      for (const group of groups) group.hidden = !group.querySelector(rowSelector + ':not([hidden])');
      if (isBook && query && !previousState) previousState = disclosures.map(panel => panel.open);
      if (previousState) {
        disclosures.forEach((panel, i) => { panel.open = query ? !panel.hidden : previousState[i]; });
        if (!query) previousState = undefined;
      }
      const unit = isBook ? 'book' : 'subject';
      status.textContent = query ? (count ? count + ' matching ' + unit + (count === 1 ? '' : 's') : 'No matching ' + unit + 's.') : '';
    }
    section.querySelectorAll('.year-jumps a').forEach(link => link.addEventListener('click', () => {
      if (field.value) { field.value = ''; filter(); }
    }));
    field.addEventListener('input', filter);
    search.hidden = false;
  }
})();
