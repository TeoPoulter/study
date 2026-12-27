(() => {
  const links = Array.from(document.querySelectorAll('[data-resource-subject]'));
  const sections = Array.from(document.querySelectorAll('.subject-section'));

  function displaySubject() {
    const requested = window.location.hash.slice(1);
    const selected = sections.some(section => section.id === requested) ? requested : sections[0].id;
    for (const section of sections) section.hidden = section.id !== selected;
    for (const link of links) {
      if (link.dataset.resourceSubject === selected) link.setAttribute('aria-current', 'true');
      else link.removeAttribute('aria-current');
    }
  }

  if (!sections.length) return;
  for (const link of links) {
    link.addEventListener('click', event => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      if (window.location.hash !== link.hash) window.history.pushState(null, '', link.hash);
      displaySubject();
    });
  }
  window.addEventListener('hashchange', displaySubject);
  window.addEventListener('popstate', displaySubject);
  displaySubject();
})();
