(() => {
  const base = '/vellum/';
  const marker = '#vellum-route=';
  // Static Pages can serve the named screens directly. A shared set or a
  // saved session can have a new ID at any time, so it uses the site 404.
  const dynamicRoute = /^\/vellum\/(?:collection|set|edit|session|share|test)\/[^/]+\/?$/;
  if (document.currentScript.hasAttribute('data-missing-page')) {
    if (dynamicRoute.test(location.pathname)) {
      const target = location.pathname + location.search + location.hash;
      location.replace(base + marker + encodeURIComponent(target));
    }
    return;
  }

  let target = new URL(location.href);
  if (target.pathname === base && target.hash.startsWith(marker)) {
    try {
      const route = new URL(decodeURIComponent(target.hash.slice(marker.length)), location.origin);
      if (route.origin === location.origin && dynamicRoute.test(route.pathname)) target = route;
    } catch {
      return;
    }
  }
  // Pages serves directory indexes with a trailing slash. The Vellum router
  // matches the incoming path exactly, including the email callback screens.
  if (target.pathname !== base && target.pathname.startsWith(base)) {
    target.pathname = target.pathname.replace(/\/$/, '');
  }
  if (target.href !== location.href) history.replaceState(history.state, '', target.href);
})();
