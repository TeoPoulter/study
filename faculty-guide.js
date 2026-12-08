(() => {
  const switcher = document.querySelector('[data-theme-switch]');
  if (switcher) {
    const setLabel = () => {
      switcher.textContent = document.documentElement.dataset.theme === 'light' ? 'Dark mode' : 'Light mode';
    };
    setLabel();
    switcher.hidden = false;
    switcher.addEventListener('click', () => {
      const theme = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light';
      document.documentElement.dataset.theme = theme;
      try { localStorage.setItem('theme', theme); } catch {}
      setLabel();
    });
  }

  // A reader can dismiss a source tooltip while keeping its link focused.
  if (document.querySelector('.reference-icon')) {
    document.addEventListener('keydown', event => {
      if (event.key !== 'Escape') return;
      for (const link of document.querySelectorAll('.reference-icon:is(:hover, :focus-visible)')) {
        link.dataset.tipDismissed = '';
      }
    });
    function restoreTooltip(event) {
      const link = event.target.closest?.('.reference-icon[data-tip-dismissed]');
      if (link && !link.contains(event.relatedTarget)) delete link.dataset.tipDismissed;
    }
    document.addEventListener('pointerover', restoreTooltip);
    document.addEventListener('focusin', restoreTooltip);
  }

  const box = document.querySelector('[data-search-box]');
  if (!box) return;
  const input = box.querySelector('input');
  const status = box.querySelector('[role="status"]');
  const empty = document.querySelector('[data-empty]');
  const unit = box.dataset.unit;
  const rows = [...document.querySelectorAll('[data-entry]')];
  const sections = [...document.querySelectorAll('[data-filter-section]')].reverse();

  const disclosures = [...document.querySelectorAll('[data-search-disclosure]')];
  let originalOpenState;

  function normalise(value) {
    return value.toLowerCase().normalize('NFKD').replace(/\p{M}/gu, '')
      .replace(/[’'ʿʾ‘ʼـ]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي')
      .replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  }

  const entries = rows.map(row => {
    const ownText = [...row.querySelectorAll('[data-search-text]')].map(node => node.textContent);
    return normalise([row.dataset.entry, ...ownText].join(' '));
  });

  function apply() {
    const query = normalise(input.value);
    const words = query.split(/\s+/).filter(Boolean);
    if (query && !originalOpenState) {
      originalOpenState = disclosures.map(element => element.open);
    }
    let matches = 0;
    rows.forEach((row, i) => {
      const shown = words.every(word => entries[i].includes(word));
      row.hidden = !shown;
      if (shown) matches += 1;
    });
    for (const section of sections) {
      section.hidden = !section.querySelector('[data-entry]:not([hidden])');
    }
    if (originalOpenState) {
      disclosures.forEach((element, index) => {
        element.open = query ? !element.hidden : originalOpenState[index];
      });
      if (!query) originalOpenState = undefined;
    }
    empty.hidden = matches !== 0;
    status.textContent = query ? matches + ' matching ' + (matches === 1 ? unit : box.dataset.plural) : '';
  }

  box.hidden = false;
  input.addEventListener('input', apply);
  for (const link of document.querySelectorAll('.jump-links a, [data-inpage]')) {
    link.addEventListener('click', () => {
      if (!input.value) return;
      input.value = '';
      apply();
    });
  }
  empty.querySelector('button').addEventListener('click', () => {
    input.value = '';
    apply();
    input.focus();
  });

})();
