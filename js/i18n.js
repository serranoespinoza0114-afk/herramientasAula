// Idioma de la interfaz: español neutro (es) o inglés (en).
let lang = 'es';
export const setLang = (l) => { lang = l === 'en' ? 'en' : 'es'; document.documentElement.lang = lang; };
export const getLang = () => lang;
export const t = (es, en) => (lang === 'en' ? en : es);
export const locale = () => (lang === 'en' ? 'en-US' : 'es-CR');
