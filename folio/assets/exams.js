(() => {
  const list = [...document.querySelectorAll('[data-exam]')], line = document.getElementById('next-exam');
  const london = () => {
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', {timeZone:'Europe/London', year:'numeric', month:'2-digit', day:'2-digit'}).formatToParts(new Date()).map(x => [x.type, x.value]));
    return p.year + '-' + p.month + '-' + p.day;
  };
  const day = d => Date.parse(d + 'T00:00:00Z') / 864e5;
  function update() {
    const today = london(), ahead = list.filter(e => e.dataset.exam >= today);
    for (const e of list) e.classList.toggle('calendar-past', e.dataset.exam < today);
    if (!line) return;
    if (!ahead.length) { line.textContent = 'All written papers are finished.'; return; }
    const date = ahead[0].dataset.exam, days = day(date) - day(today);
    const names = ahead.filter(e => e.dataset.exam === date).map(e => e.dataset.name).join(' and ');
    line.textContent = 'Next: ' + names + ', ' + (days === 0 ? 'today' : days === 1 ? 'tomorrow' : 'in ' + days + ' days') + '.';
  }
  update(); setInterval(update, 60000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) update(); });
  window.addEventListener('pageshow', update);
})();
