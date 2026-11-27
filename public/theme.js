/* Applies the saved light/dark theme before the page paints (kept in a file so the security policy can forbid inline scripts). */
try { const t = localStorage.getItem('sp_theme'); if (t && t !== 'system') document.documentElement.dataset.theme = t; } catch (e) {}
