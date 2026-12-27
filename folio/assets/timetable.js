fetch('/api/timetable').then(r => r.json()).then(d => {
  const h = document.createElement('h1'), p = document.createElement('p'), i = document.createElement('img');
  h.textContent = 'January mock timetable'; p.className = 'lead'; p.textContent = 'From your school portal, saved 9 December 2026.';
  i.src = d.image; i.alt = 'Your January 2027 mock timetable from the school portal'; i.style.cssText = 'width:100%;height:auto;border:1px solid var(--line);border-radius:12px';
  document.getElementById('main').replaceChildren(h, p, i);
}).catch(() => { document.getElementById('main').textContent = 'The timetable could not be opened. Check your connection, then refresh.'; });
