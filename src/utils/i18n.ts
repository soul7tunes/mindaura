export type Lang = 'en'|'hi'|'es'|'fr'|'ar';
export const LANGS: {id:Lang;label:string;native:string}[] = [
  {id:'en',label:'English',native:'English'},
  {id:'hi',label:'Hindi',native:'हिन्दी'},
  {id:'es',label:'Spanish',native:'Español'},
  {id:'fr',label:'French',native:'Français'},
  {id:'ar',label:'Arabic',native:'العربية'},
];
const dict: Record<Lang,Record<string,string>> = {
  en:{home:'Home',studio:'Studio',immersive:'Immersive',sounds:'Sounds',more:'More',settings:'Settings',language:'Language',confirm:'Confirm',appIcon:'App Icon',theme:'Theme'},
  hi:{home:'होम',studio:'स्टूडियो',immersive:'इमर्सिव',sounds:'ध्वनियाँ',more:'और',settings:'सेटिंग्स',language:'भाषा',confirm:'पुष्टि करें',appIcon:'ऐप आइकन',theme:'थीम'},
  es:{home:'Inicio',studio:'Estudio',immersive:'Inmersivo',sounds:'Sonidos',more:'Más',settings:'Ajustes',language:'Idioma',confirm:'Confirmar',appIcon:'Icono de la app',theme:'Tema'},
  fr:{home:'Accueil',studio:'Studio',immersive:'Immersif',sounds:'Sons',more:'Plus',settings:'Réglages',language:'Langue',confirm:'Confirmer',appIcon:"Icône de l'app",theme:'Thème'},
  ar:{home:'الرئيسية',studio:'الاستوديو',immersive:'غامر',sounds:'الأصوات',more:'المزيد',settings:'الإعدادات',language:'اللغة',confirm:'تأكيد',appIcon:'أيقونة التطبيق',theme:'المظهر'},
};
export function getLang(): Lang { const v=localStorage.getItem('mindaura_language'); return (LANGS.some(l=>l.id===v)?v:'en') as Lang; }
export function t(key:string): string { return dict[getLang()][key] || dict.en[key] || key; }
