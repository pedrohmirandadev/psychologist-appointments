export const THEME_STORAGE_KEY = 'psych-appointments-theme';
export type Theme = 'light' | 'dark';

/**
 * Runs before first paint so the page never flashes the wrong theme.
 * Order: saved cookie → saved localStorage → operating-system preference.
 */
export const THEME_BOOT_SCRIPT = `(function(){try{var k='${THEME_STORAGE_KEY}';var m=document.cookie.match(/(?:^|; )${THEME_STORAGE_KEY}=([^;]*)/);var t=(m&&m[1])||localStorage.getItem(k);if(t!=='light'&&t!=='dark'){t=window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';}var r=document.documentElement;r.classList.toggle('dark',t==='dark');r.style.colorScheme=t;}catch(e){}})();`;
