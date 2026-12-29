const navs = [
  ['home', 'ホーム', 'home'],
  ['list', '案件一覧', 'list'],
  ['load', '担当別の負荷', 'users'],
  ['schedule', '重要日程', 'calendar'],
];
const initFilters = () => ({ query: '', owner: '', state: '', time: '', set: 'open' });
const LIST_PAGE = 100;
let page = 'home',
  tab = 'all',
  sortBy = 'priority',
  filter = initFilters(),
  listLimit = LIST_PAGE,
  mode = 'list',
  staff = '',
  evSet = 'open',
  evKind = '';
const cmd = (a, id = '') => `data-do="${a}" data-id="${esc(id)}"`;
const btn = (a, label, cls = 'btn tonal', ic = '', id = '', extra = '') =>
  `<button type="button" class="${cls}" ${cmd(a, id)} ${extra}>${ic ? icon(ic, cls.includes('sm') ? 18 : 20) : ''}${esc(label)}</button>`;
const ib = (a, label, ic, id = '') =>
  `<button type="button" class="ib" ${cmd(a, id)} aria-label="${label}" title="${label}">${icon(ic, 22)}</button>`;
const optSel = (id, arr, cur, aria = '', attrs = '') =>
  `<span class="selectwrap"><select id="${id}" ${aria ? 'aria-label="' + esc(aria) + '"' : ''} ${attrs}>${opt(arr, cur)}</select>${icon('down', 17)}</span>`;
const seg = (action, labels, cur) =>
  `<div class="seg">${labels.map(([id, l, ic]) => btn(action, l, id == cur ? 'on' : '', ic, id, 'aria-pressed="' + (cur == id) + '"')).join('')}</div>`;
const chips = (action, labels, cur) =>
  `<div class="chips">${labels.map(([id, l]) => btn(action, l, 'pillbtn ' + (id === cur ? 'on' : ''), id === cur ? 'check' : '', id, 'aria-pressed="' + (cur === id) + '"')).join('')}</div>`;
const empty = (title, note = '', ic = 'verify') =>
  `<div class="empty">${icon(ic, 35)}<strong>${esc(title)}</strong>${note ? '<span>' + esc(note) + '</span>' : ''}</div>`;
const tag = (label, cls = '') => `<span class="tag ${cls}">${esc(label)}</span>`;
const etag = (k) =>
  tag(k, { 決裁: '', 幹部説明: 'purple', 議会: 'red', 他課調整: 'green', その他: 'gray' }[k]);
const stateTag = (t) =>
  tag(roles[t.state], { work: 'green', me: '', wait: 'purple', none: 'yellow', done: 'gray' }[t.state]);
const loadTag = (n, c) => tag(rankname(n, c), 'level ' + rank(n, c));
const who = (id, tm) => `<span class="load-name">${av(id, tm)}<span class="cut">${esc(nameOf(id, tm))}</span></span>`;
function when(t) {
  const due = t.due,
    n = due ? days(due) : null;
  if (t.state === 'done') return `<span class="when">${md(t.closed)} 完了</span>`;
  if (n === null) return '<span class="when">期限未定</span>';
  return `<span class="when ${n < 0 ? 'late' : n === 0 ? 'today' : ''}" title="最終期限　${fullDate(due)}">${n <= 0 ? `<strong>${n < 0 ? -n + '日超過' : '本日期限'}</strong><span class="sdate">${shortDate(due)}</span>` : shortDate(due) + 'まで'}</span>`;
}
function sec(title, ic, after = '') {
  return `<div class="panelhead"><h2 class="section-title">${icon(ic, 23)}${title}</h2>${after}</div>`;
}
function render() {
  statusNotice();
  const { office, label } = db.profile;
  $('top').innerHTML =
    `<button class="brand" ${cmd('nav', 'home')} aria-label="わりふり帳 ホーム">${logo}わりふり帳</button>
      <nav class="nav" aria-label="メインメニュー">${navs.map(([k, l, ic]) => btn('nav', l, page === k ? 'current' : '', ic, k, page === k ? 'aria-current="page"' : '')).join('')}</nav>
      <div class="utility flex">${ib('help', '使い方', 'help')}${ib('settings', '設定・データ管理', 'settings')}<button class="profile" ${cmd('profile')} title="所属と表示名を設定">${demo ? face(5) : portrait({ id: 'manager', name: label || '管', avatar: -1 })}<span class="profileLabel"><small class="cut">${esc(office || '所属を設定')}</small><strong class="cut">${esc(label || '管理職')}</strong></span></button></div>`;
  const heading = page === 'home' ? '今日の状況' : navs.find((n) => n[0] === page)[1];
  $('main').innerHTML =
    `<div class="headline"><div class="new-title"><h1>${heading}</h1>${demo ? `<button class="datebtn" ${cmd('day')} title="デモの基準日を変更">${fullDate(db.day)}${icon('down', 17)}<span class="demo">サンプル</span></button>` : `<span class="todayDate">${fullDate(db.day)}</span>`}</div>
      <div class="controls">${page === 'list' ? '' : `<button class="searchbtn" title="案件を検索（/）" ${cmd('search')}>${icon('search', 20)}<span>案件を検索</span><kbd>/</kbd></button>`}${btn('new', '依頼を登録', 'btn primary quick', 'plus', '', 'title="依頼を登録（N）"')}</div></div>
      <div id="view"></div>`;
  $('view').innerHTML = { home: homeView, list: caseView, load: loadView, schedule: eventView }[page]();
  document.title = heading + ' ｜ わりふり帳';
}
function homeView() {
  const tm = teamIndex(),
    lm = loadIndex(),
    all = active(),
    now = all.filter(inHome);
  const g = {
    all: now,
    me: now.filter((t) => t.state === 'me'),
    ask: now.filter(ask),
    late: now.filter(late),
    none: now.filter((t) => !t.owner),
    open: all,
  };
  if (!g[tab] || (tab === 'none' && !g.none.length)) tab = 'all';
  const cards = [
    ['me', '自分の確認待ち'],
    ['ask', '今日の声かけ'],
    ['late', '期限超過'],
    ['open', '未完了の案件'],
  ];
  const tabs = [
    ['all', 'すべて'],
    ['me', '自分の確認'],
    ['ask', '声かけ'],
    ['late', '期限超過'],
  ];
  if (g.none.length) tabs.push(['none', '未割当']);
  const sort = `<div class="sort">${icon('sort', 18)}${optSel(
    'sorting',
    [
      ['priority', '優先順'],
      ['due', '期限順'],
      ['asked', '依頼日順'],
    ],
    sortBy,
    '対応の並び順',
  )}</div>`;
  const list = g[tab]
    .slice()
    .sort(
      sortBy === 'priority' ? byPriority : sortBy === 'due' ? deadline : (a, b) => before(a.asked, b.asked),
    );
  return `<section class="metrics" aria-label="未完了案件の集計">${cards.map(([k, l]) => `<button class="metric ${k}" ${cmd('metric', k)} title="${l}を表示"><span><span class="label">${l}</span><span class="metric-value"><span class="num">${g[k].length}</span><small>件</small></span></span>${art(k)}</button>`).join('')}</section>
      <div class="dash ${list.length === 6 ? 'balanced' : ''}"><section class="panel" id="actions">${sec('今日の対応', 'checklist', sort)}<div class="tabbar">${tabs.map(([k, l]) => `<button class="${tab === k ? 'on' : ''}" ${cmd('tab', k)} aria-pressed="${tab === k}">${l}<span class="count num">${g[k].length}</span></button>`).join('')}</div>
      <div class="actionlist">${list.map((t) => actionRow(t, tm)).join('') || (tab === 'all' && !db.tasks.length ? firstSteps() : empty(tab === 'all' ? '今日の対応はありません' : '該当する案件はありません', tab !== 'all' ? '「すべて」で他の対応を確認できます。' : ''))}</div></section>
      <aside class="right"><section class="panel">${sec('担当別の負荷', 'users', members().length ? btn('nav', '詳しく見る', 'text', '', 'load') : btn('startStaff', '職員を追加', 'text', 'plus'))}<div class="board-load">${sortedTeam(lm).slice(0, 5).map((u) => personline(u, tm, lm)).join('') || '<p class="sub emptyNote">職員を追加すると、担当件数と負荷がここに表示されます。</p>'}<div class="load-foot">${icon('info', 16)}${members().length > 5 ? '負荷が高い順に5人 / 全' + members().length + '人' : '負荷の目安　軽 1点 ・ 中 2点 ・ 重 3点'}</div></div></section>
      <section class="panel">${sec('直近の重要日程', 'calendar', openEvents().length ? btn('nav', 'すべて見る', 'text', '', 'schedule') : btn('addevent', '日程を追加', 'text', 'plus'))}<div class="soon">${
        openEvents()
          .slice(0, 3)
          .map(
            (e) =>
              `<button class="dateitem" ${cmd('event', e.id)}><time class="${e.date < db.day ? 'late-text' : ''}">${shortDate(e.date)}${e.date < db.day ? ' 超過' : ''}</time>${etag(e.kind)}<span class="cut">${esc(e.title)}</span></button>`,
          )
          .join('') || '<p class="sub emptyNote">決裁・議会・幹部説明などの予定を登録できます。</p>'
      }</div></section></aside></div>`;
}
function firstSteps() {
  const hasTeam = members().length > 0;
  return `<div class="welcome">
   <div class="welcomeArt">${art(hasTeam ? 'open' : 'ask').replaceAll('paint', 'landing')}</div>
   <h2>${hasTeam ? '最初の依頼を記録しましょう' : 'まずは担当する職員を追加しましょう'}</h2>
   <p>${hasTeam ? '件名だけでも登録できます。期限を決めると、途中で確認する日を提案します。' : '職員の名前だけで始められます。職員のログインやメールアドレスは不要です。'}</p>
   <div class="flex wrap center">${hasTeam ? btn('new', '依頼を登録', 'btn primary', 'plus') : btn('startStaff', '職員を追加', 'btn primary', 'plus')}
   ${!demo ? btn('sample', 'サンプルで試す', 'btn outline') : ''}</div></div>`;
}
function actionRow(t, tm) {
  const me = t.state === 'me',
    none = !t.owner;
  const sub = me
    ? '自分の確認待ち'
    : t.state === 'wait'
      ? t.other + 'の回答待ち'
      : none
        ? '担当者を決めてください'
        : '進捗を確認';
  return `<div class="actionrow"><button class="rowmain plain" ${cmd('detail', t.id)} title="${esc(t.title)}の詳細">${av(t.owner, tm)}<span class="grow"><span class="rowtitle cut">${esc(t.title)}</span><span class="rowmeta"><span class="cut">${esc(nameOf(t.owner, tm))}</span><i class="bar"></i><span class="cut">${esc(sub)}</span></span></span>${when(t)}</button>${btn(none ? 'move' : 'log', none ? '割り振る' : me ? '確認する' : '声かけ', 'act ' + (me ? '' : none ? 'none' : 'ask'), none ? 'users' : me ? 'verify' : 'chat', t.id)}</div>`;
}
function sortedTeam(lm = loadIndex()) {
  return members().sort(
    (a, b) => (lm.get(b.id)?.score || 0) / b.cap - (lm.get(a.id)?.score || 0) / a.cap,
  );
}
const meter = (n, cap) =>
  `<span class="bartrack" aria-hidden="true"><span style="--level:${Math.min(100, (n / cap) * 100)}%"></span></span>`;
const points = (n, c) => `<span class="pt"><b class="num">${n}</b> / ${c}点</span>`;
function personline(u, tm, lm = loadIndex()) {
  const st = lm.get(u.id),
    n = st?.score || 0,
    c = u.cap,
    level = rank(n, c),
    count = st?.tasks.length || 0,
    work = st?.work || 0;
  return `<button class="personline ${level}" ${cmd('staff', u.id)} title="${esc(u.name)}　${rankname(n, c)}　作業中 ${work}件">${who(u.id, tm)}${meter(n, c)}${points(n, c)}<span class="ncount">${count}件</span></button>`;
}
const teamOptions = () =>
  (filter.set === 'done' ? db.team : members()).map((u) => [
    u.id,
    u.name + (u.archived ? '（候補外）' : ''),
  ]);
function caseView() {
  return `<section class="panel pad stack" style="margin-bottom:19px"><div class="filters"><label class="searchbox">${icon('search')}<input type="search" id="query" placeholder="件名・担当者・回答待ちの相手・メモを検索" aria-label="案件を検索" maxlength="100" value="${esc(filter.query)}"></label>${optSel('fowner', [['', '担当者すべて'], ['none', '未割当'], ...teamOptions()], filter.owner, '担当者')}${optSel('fstate', [['', 'ボールの所在'], ...Object.entries(roles).filter(([k]) => k !== 'done')], filter.state, 'ボールの所在', filter.set === 'done' ? 'disabled' : '')}${optSel(
    'ftime',
    [
      ['', '期限すべて'],
      ['late', '期限超過'],
      ['today', '本日期限'],
      ['week', '今日から7日間'],
      ['none', '期限未定'],
    ],
    filter.time,
    '期限',
    filter.set === 'done' ? 'disabled' : '',
  )}${btn('clear', '条件クリア', 'text')}</div></section>
      <div class="tools"><div class="flex wrap">${chips(
        'set',
        [
          ['open', '未完了'],
          ['done', '完了済み'],
        ],
        filter.set,
      )}<strong id="resultCount" style="margin-left:5px" aria-live="polite"></strong></div>${
        filter.set === 'done'
          ? ''
          : seg(
              'mode',
              [
                ['list', '一覧', 'list'],
                ['board', 'ボール別', 'board'],
              ],
              mode,
            )
      }</div>
      <div id="records"></div>`;
}
function cases() {
  const tm = teamIndex();
  const q = filter.query.trim().normalize('NFKC').toLowerCase().replace(/\s+/g, '');
  const finished = filter.set === 'done';
  const list = db.tasks
    .filter((t) => {
      if ((t.state === 'done') !== finished) return false;
      if (filter.owner && (t.owner || 'none') !== filter.owner) return false;
      if (filter.state && t.state !== filter.state) return false;
      if (
        filter.time &&
        !{
          late: late(t),
          today: t.due === db.day,
          week: t.due && days(t.due) >= 0 && days(t.due) < 7,
          none: !t.due,
        }[filter.time]
      )
        return false;
      return (
        !q ||
        [t.title, t.note, t.other, nameOf(t.owner, tm), t.kind].some((s) =>
          s.normalize('NFKC').replace(/\s+/g, '').toLowerCase().includes(q),
        )
      );
    })
    .sort(finished ? (a, b) => before(b.closed, a.closed) : deadline);
  $('resultCount').textContent = list.length + '件';
  if (!list.length) {
    $('records').innerHTML =
      '<div class="panel">' +
      empty('条件に合う案件はありません', '検索語や絞り込み条件を変えてください。', 'search') +
      '</div>';
    return;
  }
  if (mode === 'board' && !finished) {
    const lanes = ['work', 'me', 'wait'];
    if (list.some((t) => !t.owner)) lanes.push('none');
    $('records').innerHTML = `<div class="lanes" style="--n:${lanes.length}">${lanes
      .map((k) => {
        const ls = list.filter((t) => t.state === k);
        return `<div class="lane ${k}"><h3>${roles[k]}<span class="count num">${ls.length}</span></h3>${ls.map((t) => `<button class="casebtn" ${cmd('detail', t.id)}><span class="between">${tag(t.kind, 'gray')}<small>${weights[t.w]}・${t.w}点</small></span><span class="rowtitle">${esc(t.title)}</span><span class="between">${who(t.owner, tm)}${when(t)}</span>${t.check ? `<span class="mark">${t.other ? esc(t.other) + '　' : ''}次回確認 ${shortDate(t.check)}</span>` : ''}</button>`).join('') || empty('案件なし', '', 'list')}</div>`;
      })
      .join('')}</div>`;
    return;
  }
  const shown = list.slice(0, listLimit);
  const remain = list.length - shown.length;
  $('records').innerHTML =
    `<section class="panel datawrap"><div class="colrow legend"><span>案件名・重さ</span><span>担当者</span><span>ボールの所在</span><span class="checkpoint">次回確認</span><span>${finished ? '完了日' : '最終期限'}</span><span></span></div>${shown.map((t) => `<button class="colrow" ${cmd('detail', t.id)}><span class="grow"><span class="rowtitle cut">${esc(t.title)}</span><span class="mark">${t.kind}　・　${weights[t.w]}（${t.w}点）</span></span>${who(t.owner, tm)}<span class="grow">${stateTag(t)}${t.other ? '<span class="mark cut">' + esc(t.other) + '</span>' : ''}</span><span class="checkpoint ${ask(t) ? 'late-text' : ''}">${t.check ? shortDate(t.check) : '—'}</span>${when(t)}${icon('right', 18)}</button>`).join('')}${remain ? `<div class="morebar"><span class="sub">${shown.length} / ${list.length}件を表示中</span>${btn('morecases', 'さらに' + Math.min(LIST_PAGE, remain) + '件表示', 'btn outline sm')}</div>` : ''}</section>`;
}

const dueSoon = (t) => !!t.due && days(t.due) >= 0 && days(t.due) < 7;
function loadView() {
  const tm = teamIndex(),
    lm = loadIndex(),
    un = lm.get('')?.tasks || [];
  if (!members().length)
    return `<section class="panel pad">${empty('担当候補を登録しましょう', '職員名と負荷の目安を登録すると、ここから担当の内訳を確認できます。', 'users')}
 <div class="flex wrap center">${btn('startStaff', '職員を追加', 'btn primary', 'plus')}${db.team.length ? btn('team', '候補に戻す', 'btn outline') : ''}</div>
 ${un.length ? '<div class="part"><h3>未割当</h3>' + un.map(staffTask).join('') + '</div>' : ''}</section>`;
  const ordered = sortedTeam(lm);
  if (!person(staff, tm) || person(staff, tm).archived) staff = ordered[0].id;
  const sel = person(staff, tm),
    ls = (lm.get(staff)?.tasks || []).slice().sort(deadline);
  return `<div class="tools"><p class="sub">未完了案件の重さを合計します。軽 1点、中 2点、重 3点。目安点は職員ごとに変更できます。</p><div class="flex wrap">${btn('team', '職員の管理', 'btn outline sm', 'settings')}${btn('startStaff', '職員を追加', 'btn tonal sm', 'plus')}</div></div>
      <div class="stafflayout"><section class="panel" style="padding:10px">${ordered
        .map((u) => {
          const st = lm.get(u.id),
            n = st?.score || 0,
            c = u.cap,
            a = st?.tasks || [],
            work = st?.work || 0;
          return `<button class="member ${rank(n, c)} ${staff === u.id ? 'on' : ''}" ${cmd('staff', u.id)} aria-pressed="${staff === u.id}"><span class="between"><span class="grow flex">${who(u.id, tm)}${loadTag(n, c)}</span>${points(n, c)}</span>${meter(n, c)}<span class="between"><small>担当 ${a.length}件　作業中 ${work}件</small><small>今日から7日間の期限 ${a.filter(dueSoon).length}件</small></span></button>`;
        })
        .join(
          '',
        )}<div class="strip" style="margin:8px">目安の8割から「注意」、目安以上は「高め」です。回答や決裁を待つ案件も含めて、割り振りの参考にしてください。</div></section>
      <div class="stack"><section class="panel pad"><div class="between wrap"><h2 class="flex">${av(staff, tm)}${esc(sel.name)}<span class="sub">${ls.length}件</span></h2>${btn('newfor', 'この人に依頼', 'btn tonal sm', 'plus', staff)}</div>
      <div class="chips" style="margin:16px 0 20px">${['work', 'me', 'wait'].map((k) => tag(roles[k] + ' ' + ls.filter((t) => t.state === k).length + '件', k === 'work' ? 'green' : k === 'me' ? '' : 'purple')).join('')}</div>${ls.map(staffTask).join('') || empty('担当案件はありません')}</section>${un.length ? `<section class="panel pad"><h3 style="margin-bottom:15px">未割当　${un.length}件</h3>${un.map(staffTask).join('')}</section>` : ''}</div></div>`;
}
function staffTask(t) {
  return `<div class="stafftask"><button class="grow" ${cmd('detail', t.id)}><span class="rowtitle linkitem">${esc(t.title)}</span><span class="mark">${weights[t.w]}・${t.w}点　｜　${roles[t.state]}${t.other ? '（' + esc(t.other) + '）' : ''}</span></button>${when(t)}${btn('move', t.owner ? '担当変更' : '割り振る', 'btn outline sm', '', t.id)}</div>`;
}
function eventView() {
  const done = evSet === 'done',
    list = db.events
      .filter((e) => e.done === done && (!evKind || e.kind === evKind))
      .sort((a, b) => (done ? before(b.date, a.date) : before(a.date, b.date)));
  const parts = done
    ? [['確認済み', list]]
    : [
        ['期限超過', list.filter((e) => e.date < db.day)],
        ['今日から7日間', list.filter((e) => days(e.date) >= 0 && days(e.date) < 7)],
        ['その後の予定', list.filter((e) => days(e.date) >= 7)],
      ];
  return `<div class="tools"><div class="flex wrap">${seg(
    'evset',
    [
      ['open', '未確認'],
      ['done', '確認済み'],
    ],
    evSet,
  )}${optSel('evkind', [['', 'すべての種別'], ...ekinds], evKind, '日程の種別')}</div>${btn('addevent', '日程を追加', 'btn outline', 'plus')}</div>
      <div class="agenda">${
        parts
          .filter((p) => p[1].length)
          .map(
            ([
              name,
              ls,
            ]) => `<section><div class="headingline"><h2 class="${name === '期限超過' ? 'late-text' : ''}">${name}</h2>${tag(ls.length + '件', 'gray')}</div>
      <div class="panel">${ls
        .map(
          (
            e,
          ) => `<div class="stevent"><div class="edate ${!done && days(e.date) < 0 ? 'late-text' : ''}"><small>${e.date.slice(0, 4)}年</small><strong class="num">${md(e.date)}</strong><span>${days(e.date) === 0 ? '今日' : dow(e.date) + '曜日'}</span></div>
      <div class="flex eventbody">${etag(e.kind)}<div class="grow"><button class="linkitem break" ${cmd('event', e.id)}>${esc(e.title)}</button>${e.task ? `<button class="text cut" ${cmd('detail', e.task)}>${icon('link', 16)} ${esc(task(e.task).title)}${task(e.task).state === 'done' ? '（完了）' : ''}</button>` : '<span class="mark">課全体の予定</span>'}</div></div>
      <div class="controls">${ib('event', '日程を編集', 'edit', e.id)}${btn('eventdone', done ? '未確認に戻す' : '確認済みにする', 'btn tonal sm', done ? 'refresh' : 'check', e.id)}</div></div>`,
        )
        .join('')}</div></section>`,
          )
          .join('') ||
        '<section class="panel">' +
          empty('該当する日程はありません', '「日程を追加」から課全体の予定も作れます。', 'calendar') +
          '</section>'
      }</div>`;
}
function captureFocus() {
  const el = document.activeElement;
  if (!el || el === document.body || modal.open) return null;
  if (el.id) return { type: 'id', id: el.id };
  if (el.dataset?.do) {
    const action = el.dataset.do,
      id = el.dataset.id || '';
    const same = [...document.querySelectorAll('[data-do]')].filter(
      (n) => n.dataset.do === action && (n.dataset.id || '') === id,
    );
    return { type: 'cmd', action, id, cls: el.className, index: same.indexOf(el) };
  }
  return null;
}
function restoreFocus(saved) {
  if (!saved || modal.open) return;
  let target = null;
  if (saved.type === 'id') target = $(saved.id);
  else if (saved.type === 'cmd') {
    const same = [...document.querySelectorAll('[data-do]')].filter(
      (n) => n.dataset.do === saved.action && (n.dataset.id || '') === saved.id,
    );
    target = same[saved.index] || same.find((n) => n.className === saved.cls) || same[0] || null;
  }
  if (!target) target = document.querySelector('.nav [data-do="nav"][aria-current="page"]');
  target?.focus({ preventScroll: true });
}
function draw() {
  const savedFocus = captureFocus();
  if (filter.owner && filter.owner !== 'none' && !teamOptions().some(([id]) => id === filter.owner))
    filter.owner = '';
  render();
  if (page === 'list') cases();
  restoreFocus(savedFocus);
}
function go(k, reset = true) {
  if (reset) {
    filter = initFilters();
    listLimit = LIST_PAGE;
    evSet = 'open';
    evKind = '';
    tab = 'all';
    mode = 'list';
    sortBy = 'priority';
  }
  page = k;
  draw();
  window.scrollTo(0, 0);
}
