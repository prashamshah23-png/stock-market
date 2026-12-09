/* Applies the saved light/dark theme before the page paints (kept in a file so the security policy can forbid inline scripts). */
try { let t = localStorage.getItem('sp_theme');
  if (t !== 'dark' && t !== 'light') { t = matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark'; localStorage.setItem('sp_theme', t); }
  document.documentElement.dataset.theme = t; } catch (e) { document.documentElement.dataset.theme = 'dark'; }
/* On the public home page, an app link such as /#/alerts means the visitor wanted the app: send them to sign in. */
try { if (document.documentElement.dataset.page === 'home' && /^#\/./.test(location.hash)) { const h = location.hash; location.replace(h === '#/signup' ? '/signup' : '/login' + (h === '#/login' ? '' : h)); } } catch (e) {}
