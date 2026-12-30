// Retain the starting language when navigating back to a URL without ?lang.
let initialLanguage = navigator.language.startsWith('sl') ? 'sl' : 'en';
try {
  const saved = localStorage.getItem('nakanaka-language');
  if (saved === 'en' || saved === 'sl') initialLanguage = saved;
} catch { /* Storage may be disabled. */ }

const languages = document.querySelector('.language');
const translations = document.querySelectorAll('[data-sl]');
const localizedLinks = document.querySelectorAll('[data-href-sl]');
for (const el of translations) el.dataset.en = el.textContent;
for (const link of localizedLinks) link.dataset.hrefEn = link.href;

function showLanguage() {
  const shared = new URLSearchParams(location.search).get('lang');
  const lang = shared === 'sl' || shared === 'en' ? shared : initialLanguage;
  const sl = lang === 'sl';
  document.documentElement.lang = lang;
  for (const el of translations) el.textContent = sl ? el.dataset.sl : el.dataset.en;
  for (const link of localizedLinks) link.href = sl ? link.dataset.hrefSl : link.dataset.hrefEn;
  document.title = sl ? 'nakanaka — Projekti Vida Topolovca' : 'nakanaka — Projects by Vid Topolovec';
  document.querySelector('meta[name=description]').content =
    (sl ? 'Projekti Vida Topolovca, od skupnostnega financiranja in povezovanja ustvarjalcev do glasbenih in razvojnih orodij.'
        : 'Software projects by Vid Topolovec, from community funding and creative networks to music tools and developer infrastructure.');
  languages.setAttribute('aria-label', sl ? 'Jezik' : 'Language');
  for (const link of languages.children) {
    if (link.lang === lang) link.setAttribute('aria-current', 'true');
    else link.removeAttribute('aria-current');
  }
  languages.hidden = false;
}

languages.addEventListener('click', event => {
  const link = event.target.closest('a');
  if (!link || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
  event.preventDefault();
  if (location.href !== link.href) history.pushState(null, '', link.href);
  try { localStorage.setItem('nakanaka-language', link.lang); } catch {}
  showLanguage();
});
window.addEventListener('popstate', showLanguage);
showLanguage();
