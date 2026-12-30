const icon=(name,size=22)=>{
  const paths={
    sunrise:'<path d="M2 17h20M6 21h12M6 17a6 6 0 0 1 12 0M12 3v4M3.5 8l2.2 2.2M20.5 8l-2.2 2.2"/>',
    camera:'<rect x="2" y="6" width="20" height="15" rx="3"/><path d="m7 6 2-3h6l2 3"/><circle cx="12" cy="13" r="4"/>',
    gallery:'<rect x="3" y="3" width="18" height="18" rx="4"/><circle cx="8.5" cy="8" r="1.5"/><path d="m3 17 5-5 4 4 4-5 5 5"/>',
    plus:'<path d="M5 12h14M12 5v14"/>',
    gear:'<path d="m10 3 .3-1h3.4l.6 2.2 2.3 1.3 2.2-.6 1.9 3.2-1.6 1.7v3.8l1.6 1.7-1.9 3.2-2.2-.6-2.3 1.3-.6 2.2h-3.4l-.6-2.2-2.3-1.3-2.2.6-1.9-3.2 1.6-1.7V9.8L3.3 8.1l1.9-3.2 2.2.6 2.3-1.3z"/><circle cx="12" cy="11.7" r="3.3"/>',
    left:'<path d="m15 6-6 6 6 6"/>',right:'<path d="m9 6 6 6-6 6"/>',down:'<path d="m6 9 6 6 6-6"/>',
    back:'<path d="M20 12H4m7-7-7 7 7 7"/>',
    calendar:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18M8 14h2m4 0h2m-8 3h2"/>',
    home:'<path d="M5 20V5a2 2 0 0 1 2-2h12v15H7a2 2 0 0 0 0 4h12M9 3v15m3-10h4m-4 4h3"/>',
    history:'<path d="M3 11a9 9 0 1 1 2 7m-2-7V5m0 6h5m4-4v5l3 2"/>',
    chart:'<path d="M4 20V10m8 10V4m8 16v-7" stroke-width="3.3"/>',
    trash:'<path d="M3 6h18M9 6V3h6v3m4 0-1 14q0 1-1 1H7q-1 0-1-1L5 6m5 4v7m4-7v7"/>',
    x:'<path d="m6 6 12 12M18 6 6 18"/>',check:'<path d="m4 12 5 5L20 6"/>',
    search:'<circle cx="10.5" cy="10.5" r="7"/><path d="m16 16 5 5"/>',
    download:'<path d="M4 16v4h16v-4M12 3v12m-5-5 5 5 5-5"/>',
    refresh:'<path d="M20 10a8 8 0 1 0-1 7M20 4v6h-6"/>',
    lock:'<rect x="4" y="10" width="16" height="11" rx="3"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 4v3"/>',
    heart:'<path d="M3 11C0 3 8 1 12 6c4-5 12-3 9 5-1 3-6 8-9 10-2-1-5-4-7-6m-3-3h6l2-3 3 6 2-3h5"/>',
    pen:'<path d="m4 16 12-12q1-1 2 0l2 2q1 1 0 2L8 20l-5 1zM14 6l4 4"/>'
  };
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name]}</svg>`;
};
const mark = `<svg width="42" height="42" viewBox="0 0 56 56" aria-hidden="true">
<rect width="56" height="56" rx="18" fill="#185844"/>
<path d="M10 15Q19 13 27 18V45Q19 40 10 42ZM30 23V45Q38 40 46 42V27Q38 31 33 29Z" fill="#fff9dc"/>
<path d="M30 27Q25 12 46 10Q45 26 33 26L42 16Q34 20 30 27" fill="#c6e69b"/>
<path d="M15 21V27Q18.4 31 22 27V21M18.5 21V36" stroke="#185844" stroke-width="1.9" fill="none" stroke-linecap="round"/></svg>`;

// Each small illustration belongs to one meal category.
const art=i=>`<svg class="art a${i}" viewBox="0 0 68 68" aria-hidden="true">${[
  `<g transform="rotate(-14 34 35)">
  <path fill="#bc682a" d="M15 29C4 18 19 10 34 10S64 19 54 30V51Q54 56 48 56H21Q15 56 15 51Z"/>
  <path fill="#e69f4e" d="M15 27C5 17 20 9 34 9S63 17 53 28V49Q53 54 47 54H21Q15 54 15 49Z"/>
  <path fill="#ffdb8d" d="M19 26C11 18 23 13 34 13S56 18 49 26V47Q49 50 46 50H22Q19 50 19 47Z"/>
  <path fill="#bf7c34" d="M21 21h2v2h-2zm21-3h3v2h-3zM23 45h2v2h-2zm22-1h2v2h-2z"/>
  <path fill="#fffdf3" d="M25 42C16 39 22 29 26 27Q34 16 41 24T46 38Q42 47 34 45Z"/>
  <circle cx="35" cy="33" r="8" fill="#f3a01d"/><circle cx="34" cy="32" r="7" fill="#ffc638"/><ellipse cx="32" cy="30" rx="2.6" ry="1.7" fill="#fff099"/></g>
  <path d="M44 56Q41 44 56 42Q55 55 44 56" fill="#528452"/><path d="M44 56Q51 46 62 52Q56 62 44 56" fill="#95b953"/>`,
  `<path d="M14 36Q4 18 20 22Q20 9 32 19Q43 8 46 22Q59 17 56 34Z" fill="#487b49"/>
  <path d="M15 35Q8 23 24 25C27 16 35 23 33 31Q43 19 51 24L54 35Z" fill="#91ba56"/>
  <circle cx="25" cy="30" r="8" fill="#ec6447"/><circle cx="23" cy="27" r="2" fill="#ffac84"/>
  <path d="M36 32Q39 15 53 25L50 35Z" fill="#e8ecb2"/><path d="M39 32Q40 20 51 26L49 34Z" fill="#afc65e"/>
  <path d="M10 32H58Q57 51 40 54V57H28V54Q11 51 10 32" fill="#377b70"/>
  <path d="M10 32H51Q49 51 29 52Q13 49 10 32" fill="#68a397"/><path d="M10 33H58" stroke="#fff9de" stroke-width="4" stroke-linecap="round"/>
  <path d="M18 38Q20 43 26 46" fill="none" stroke="#bce2cc" stroke-width="3" stroke-linecap="round"/>`,
  `<circle cx="34" cy="35" r="25" fill="#a2afbf"/><circle cx="34" cy="33" r="25" fill="#fffdf6"/><circle cx="34" cy="33" r="19" fill="#e4e6ed"/>
  <g transform="rotate(-32 33 33)"><path d="M17 35Q18 20 29 20H44Q50 21 50 29L47 36Q34 42 17 35" fill="#c25c3f"/><path d="M17 32Q19 17 29 17H44Q51 17 49 27L46 33Q34 38 17 32" fill="#f28964"/>
  <path d="M25 19Q30 24 25 34M32 17Q37 24 33 35M40 17Q45 24 41 34" fill="none" stroke="#ffd0a1" stroke-width="2.4"/></g>
  <path d="M34 47L44 36L49 40L42 48" fill="#588855"/><circle cx="42" cy="41" r="6" fill="#6ba454"/><circle cx="48" cy="36" r="5" fill="#48794b"/>
  <path d="M24 19Q14 23 15 34L27 31Z" fill="#ffbc39"/><path d="M23 23Q18 26 18 31L24 29Z" fill="#ffec96"/>`,
  `<path d="M32 24Q35 13 28 9" fill="none" stroke="#7d5136" stroke-width="3.3" stroke-linecap="round"/>
  <path d="M33 18Q38 5 50 11Q46 21 33 18" fill="#65954c"/>
  <path d="M31 23C17 16 7 28 14 44Q21 60 31 54Q40 59 47 47C56 27 46 16 31 23" fill="#cb4e40"/>
  <path d="M31 23C18 16 7 28 14 44Q21 57 29 51Q41 46 39 22Z" fill="#ed7756"/>
  <path d="M18 33Q18 28 23 27" stroke="#ffc3a1" stroke-width="3" fill="none" stroke-linecap="round"/>
  <circle cx="51" cy="43" r="8" fill="#526194"/><circle cx="42" cy="51" r="7" fill="#6c7cb3"/><circle cx="52" cy="40" r="2.7" fill="#98a9d8"/><path d="m41 47 2 2 3-1-2 3 1 2-3-1-3 1 1-3-2-1 3 0Z" fill="#434f82"/>`
][i]}</svg>`;
