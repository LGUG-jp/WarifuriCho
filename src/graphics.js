const paths = {
  home: 'M3 10.2 12 3l9 7.2v9.3a1.5 1.5 0 0 1-1.5 1.5H15v-7H9v7H4.5A1.5 1.5 0 0 1 3 19.5z',
  list: 'M8.5 5H5a1.7 1.7 0 0 0-1.7 1.7v13A1.7 1.7 0 0 0 5 21.4h14a1.7 1.7 0 0 0 1.7-1.7v-13A1.7 1.7 0 0 0 19 5h-3.5M8.5 2.5h7v5h-7zM8 12h.2m3.2 0h5M8 16.3h.2m3.2 0h5',
  users:
    'M14 20v-1.6c0-2.7-2-4.3-4.4-4.3H6.4C4 14.1 2 15.7 2 18.4V20m9.8-12a3.8 3.8 0 1 1-7.6 0 3.8 3.8 0 1 1 7.6 0ZM16 4.5a3.7 3.7 0 0 1 0 7.1M17.7 14.5c2.7.4 4.3 1.9 4.3 4.2V20',
  calendar:
    'M5 4.5h14a2 2 0 0 1 2 2v12.8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6.5a2 2 0 0 1 2-2ZM7.5 2.5v4m9-4v4M3 9.8h18M7.5 14h.1m4.4 0h.1m4.4 0h.1m-9.1 3.5h.1m4.4 0h.1',
  help: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM9 9a3.1 3.1 0 1 1 4.5 2.8c-1.3.8-1.5 1.2-1.5 2.4M12 17.5v.01',
  settings:
    'M10 2h4l.6 2.4 2 .85 2.2-1.25 2.8 2.85-1.22 2.1.82 2.05 2.1.4v2.9l-2.4.6-.9 1.9 1.15 1.95-2.8 2.8-2.25-1.2-1.9.75L13.8 23h-3.6l-.65-2.3-2-.8-2.1 1.2-2.7-2.8 1.2-2.1-.8-2L1 13.6v-3.4l2.3-.6.8-2L3 5.7 5.7 3l2 1.2 1.8-.7zM15.6 12a3.6 3.6 0 1 1-7.2 0 3.6 3.6 0 1 1 7.2 0Z',
  plus: 'M12 4v16M4 12h16',
  close: 'M5.5 5.5l13 13m0-13-13 13',
  down: 'M6 9l6 6 6-6',
  right: 'M9 6l6 6-6 6',
  search: 'M17.4 10.4a7 7 0 1 1-14 0 7 7 0 1 1 14 0ZM15.6 15.6 21 21',
  checklist: 'm2.5 6 1.8 1.8L8 4m3 2h10M2.5 12l1.8 1.8L8 10m3 2h10M2.5 18l1.8 1.8L8 16m3 2h10',
  check: 'm4 12 5.2 5.3L20 6.5',
  verify: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM7.5 12l3 3 6-6',
  chat: 'M5.2 3.8h13.6A2.7 2.7 0 0 1 21.5 6.5v8a2.7 2.7 0 0 1-2.7 2.7H10L4 21v-4.2a2.8 2.8 0 0 1-1.5-2.4V6.5a2.7 2.7 0 0 1 2.7-2.7ZM7.5 10.4h.1m4.3 0h.1m4.4 0h.1',
  sort: 'M3 6.5h18M3 12h13M3 17.5h7',
  info: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM12 11v5M12 7.5v.01',
  board: 'M3 4h18v16H3zM9 4v16m6-16v16',
  edit: 'm4 15-1 6 6-1L21 8l-5-5zm9-9 5 5',
  clock: 'M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 1 1 19 0ZM12 6v6l4 2.4',
  refresh: 'M4 10a8.3 8.3 0 1 1 .2 5M4 4v6h6',
  download: 'M12 3v12m-5-5 5 5 5-5M3 16v4h18v-4',
  upload: 'M12 15V3M7 8l5-5 5 5M3 16v4h18v-4',
  trash: 'M3 6h18M9 6V3h6v3M5.5 6l1 15h11l1-15M10 10v7m4-7v7',
  link: 'M10 13.5a4.5 4.5 0 0 0 6.8.5l3.1-3.1A4.7 4.7 0 0 0 13.2 4L11 6.2M14 10.5a4.5 4.5 0 0 0-6.8-.5l-3.1 3.1A4.7 4.7 0 0 0 10.8 20l2.2-2.2',
  user: 'M16.3 7a4.3 4.3 0 1 1-8.6 0 4.3 4.3 0 1 1 8.6 0ZM4 21v-1.7a5.2 5.2 0 0 1 5.2-5.2h5.6a5.2 5.2 0 0 1 5.2 5.2V21',
  swap: 'M4 7h16l-4-4M20 17H4l4 4',
  bars: 'M4 19v-5m8 5V5m8 14V9',
};
function icon(k, s = 21) {
  return `<svg class="ico" aria-hidden="true" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linejoin="round" stroke-linecap="round"><path d="${paths[k]}"/></svg>`;
}
const logo =
  '<svg viewBox="0 0 40 40" aria-hidden="true"><rect x="1" y="10" width="28" height="28" rx="8.5" fill="#38cdb0"/><rect x="9" y="2" width="29" height="29" rx="9" fill="#275fe0"/><path d="M9 10h11a9 9 0 019 9v12H18a9 9 0 01-9-9Z" fill="#1c53d3"/><path d="m16.3 16.6 5 5 9.6-10.2" fill="none" stroke="white" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
// 役割が分かる小さな挿絵。すべてファイルに内蔵
function art(k) {
  const palette = {
    me: ['#9dbeff', '#5e98ff', '#2661e1', '#184bba'],
    ask: ['#89e0c7', '#4ac6a3', '#0ba78d', '#007b6e'],
    late: ['#ffc2ad', '#ff927b', '#f36156', '#d24541'],
    open: ['#cbbefd', '#a48bfa', '#8661e8', '#633fc9'],
  };
  const [a, b, c, d] = palette[k];
  const id = 'paint' + k,
    grad = 'url(#' + id + ')';
  const drawing = {
    me: `<g transform="rotate(10 64 52)"><rect x="39" y="15" width="52" height="67" rx="8" fill="${a}"/></g><g transform="rotate(-9 53 54)"><rect x="24" y="16" width="57" height="69" rx="9" fill="${grad}"/><rect x="30" y="23" width="45" height="55" rx="5" fill="#fff"/><rect x="40" y="11" width="25" height="16" rx="5" fill="${c}"/><circle cx="52.5" cy="14" r="6.2" fill="${c}"/><circle cx="52.5" cy="14" r="2.4" fill="white"/><path d="M39 38h27m-27 10h21m-21 10h12" stroke="${a}" stroke-width="4.2" stroke-linecap="round"/></g><circle cx="83" cy="66" r="21" fill="${c}"/><circle cx="83" cy="66" r="17" fill="${grad}"/><path d="m74 66 6 6 12-13" stroke="white" fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width="5"/>`,
    ask: `<g transform="rotate(7 75 55)"><path d="M47 37h43a15 15 0 0 1 15 15v10a15 15 0 0 1-13 15l2 10-16-10H57a15 15 0 0 1-15-15V43Z" fill="${a}"/><path d="M76 55h16M64 64h28" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/></g><g transform="rotate(-7 50 44)"><path d="M30 17h34a18 18 0 0 1 18 18v10a18 18 0 0 1-18 18H41L24 75l2-13a17 17 0 0 1-14-17V35a18 18 0 0 1 18-18" fill="${grad}"/><g fill="#fff"><circle cx="31" cy="40" r="4.2"/><circle cx="47" cy="40" r="4.2"/><circle cx="63" cy="40" r="4.2"/></g></g>`,
    late: `<g transform="rotate(-9 53 48)"><rect x="16" y="17" width="72" height="62" rx="10" fill="${a}"/><rect x="16" y="16" width="72" height="59" rx="10" fill="white"/><path d="M16 36V26a10 10 0 0 1 10-10h52a10 10 0 0 1 10 10v10Z" fill="${grad}"/><path d="M34 10v14m36-14v14" stroke="${d}" stroke-width="6" stroke-linecap="round"/><path d="M30 47h1m12 0h1m12 0h1m-27 13h1m12 0h1m12 0h1" stroke="${a}" stroke-width="7" stroke-linecap="round"/></g><circle cx="84" cy="65" r="23" fill="${c}"/><circle cx="84" cy="65" r="18" fill="#fff8f4"/><path d="M84 54v12l8 5" stroke="${c}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`,
    open: `<g transform="rotate(-7 57 47)"><path d="M14 25a8 8 0 0 1 8-8h20l8 9h39a8 8 0 0 1 8 8v36a8 8 0 0 1-8 8H23a9 9 0 0 1-9-9Z" fill="${c}"/><rect x="30" y="23" width="56" height="46" rx="4" fill="${a}" transform="rotate(12 60 40)"/><rect x="23" y="27" width="64" height="44" rx="4" fill="white" transform="rotate(3 50 45)"/><path d="M14 46q-1-7 7-7h32l8 3h38q9 0 6 9l-9 24q-2 6-9 6H24q-7 0-8-8Z" fill="${grad}"/><path d="M29 53h20" stroke="white" opacity=".92" stroke-width="4.2" stroke-linecap="round"/></g>`,
  };
  return `<svg class="art" viewBox="0 0 120 100" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" y1="0" x2=".88" y2="1"><stop stop-color="${b}"/><stop offset="1" stop-color="${c}"/></linearGradient></defs><ellipse cx="61" cy="87" rx="39" ry="5" fill="${b}" opacity=".17"/><path d="M103 10q1.4 8 8 9-6.5 1-8 9-1.5-8-8-9 6.5-1 8-9M9 59q1 5 5.6 6Q10 66 9 71q-1-5-5.5-6Q8 64 9 59" fill="${b}"/><circle cx="15" cy="14" r="3" fill="${a}"/><circle cx="112" cy="43" r="2.5" fill="${a}"/>${drawing[k]}</svg>`;
}
function face(i) {
  if (i < 0)
    return (
      '<span class="avatar flex" style="justify-content:center;color:#73839c;background:#edf1f8">' +
      icon('user') +
      '</span>'
    );
  i = i % 6;
  const bg = ['#f8ded7', '#d2e7ff', '#ffedbc', '#d6eee7', '#e5dcff', '#d4e2ff'][i],
    hair = ['#593631', '#253450', '#6e4536', '#383747', '#392c3a', '#293957'][i],
    jacket = ['#cb6762', '#4163a4', '#f0aa3b', '#388e89', '#8463c4', '#264785'][i],
    female = i % 2 === 0,
    glasses = i === 3 || i === 5,
    skin = i === 3 ? '#f3b48a' : '#ffcea9';
  const back = [
    'M15 44Q8 5 32 6q19 1 18 27l-1 15-36 1Z',
    'M15 30Q11 8 30 8 50 6 48 32Z',
    'M12 34Q11 7 32 7 54 9 51 40L44 49H17Z',
    'M15 31Q11 7 31 8 51 6 49 32Z',
    'M12 49Q16 41 14 28 14 6 33 7 50 8 50 32q-2 10 3 15l-14 5Z',
    'M14 30Q12 6 33 8 51 8 49 30Z',
  ][i];
  const bang = [
    'M15 31Q12 6 32 7 50 7 49 30q-12-2-18-14-3 8-16 15',
    'M14 29 11 15l6 1-1-6 8 1Q47-2 49 25l-2 6-5-13q-9 7-21 6l-4 7',
    'M13 31Q10 9 30 8 51 6 50 32L40 21l-2 3-4-7-3 6-8-1-6 12',
    'M13 28Q13 4 37 8 51 9 48 30l-5-10-14 1-9-2-4 11',
    'M14 35Q11 7 33 7 51 8 49 31l-8-7-4-8Q31 26 19 27l-4 9',
    'M14 31Q10 9 29 7l6 2q15-2 14 19l-7-7-6-3q-6 5-16 6l-4 8',
  ][i];
  return `<svg class="avatar" viewBox="0 0 64 64" aria-hidden="true" style="background:${bg};overflow:hidden"><path d="${back}" fill="${hair}"/>${i === 0 ? '<circle cx="17" cy="37" r="10" fill="' + hair + '"/>' : ''}<path d="M5 68Q8 48 32 47 55 48 59 68" fill="${jacket}"/><path d="M22 48 32 65l10-17-10-3" fill="white"/><rect x="27" y="40" width="10" height="13" rx="4" fill="${skin}"/><ellipse cx="16" cy="32" rx="3" ry="4" fill="${skin}"/><ellipse cx="48" cy="32" rx="3" ry="4" fill="${skin}"/><rect x="16" y="11" width="32" height="35" rx="15.7" fill="${skin}"/><path d="${bang}" fill="${hair}"/><g fill="#2d2931"><ellipse cx="25.2" cy="30.6" rx="1.45" ry="1.9"/><ellipse cx="38.8" cy="30.6" rx="1.45" ry="1.9"/></g><g fill="none" stroke-linecap="round"><path d="M22 26q3-1.7 6-.6m8 0q3-1.1 6 .6" stroke="${hair}" stroke-width="1.2"/><path d="M28.4 37.1q3.5 3.8 7.2 0" stroke="#ad5a44" stroke-width="1.7"/>${glasses ? '<path d="M19 28h11v4q0 3-5 3t-6-4Zm15 0h11v3q0 4-5.5 4T34 31Zm-4 2h4" stroke="#363547" stroke-width="1.75"/>' : ''}</g>${female ? '<path d="M21.5 35h2.7m15.7 0h2.7" stroke="#ef9b85" stroke-linecap="round" stroke-width="2.75"/>' : '<path d="m28 52 4-1 4 1-2.5 4 2 8h-7l2-8Z" fill="' + (i === 5 ? '#487bdb' : '#244879') + '"/>'}</svg>`;
}
