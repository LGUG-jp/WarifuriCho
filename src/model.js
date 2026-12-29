const $ = (id) => document.getElementById(id);
const esc = (x) =>
  String(x ?? '').replace(
    /[&<>"']/g,
    (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch],
  );
const opt = (arr, cur) =>
  arr
    .map((o) => {
      const [v, l] = Array.isArray(o) ? o : [o, o];
      return `<option value="${esc(v)}" ${String(v) === String(cur) ? 'selected' : ''}>${esc(l)}</option>`;
    })
    .join('');
const uniq = () =>
  'k' + Array.from(crypto.getRandomValues(new Uint32Array(4)), (n) => n.toString(36)).join('-');
const roles = {
    me: '自分の確認待ち',
    work: '担当者作業中',
    wait: '回答待ち',
    none: '未割当',
    done: '完了',
  },
  weights = ['', '軽', '中', '重'];
const kinds = ['一般', '照会', '議会対応', '苦情対応', '定例業務', '他課調整', '予算', '庁内説明'],
  ekinds = ['決裁', '他課調整', '議会', '幹部説明', 'その他'];
const iso = (n) => new Date(n).toISOString().slice(0, 10);
const asDate = (d) => new Date(d + 'T00:00:00Z');
const validDate = (d) =>
  typeof d === 'string' &&
  /^(19|20|21)\d\d-\d\d-\d\d$/.test(d) &&
  !isNaN(+asDate(d)) &&
  iso(asDate(d)) === d;
const add = (d, n) => iso(+asDate(d) + 86400000 * n);
const days = (d, base = db.day) => (asDate(d) - asDate(base)) / 86400000;
const dow = (d) => '日月火水木金土'[asDate(d).getUTCDay()];
const md = (d) => (d ? Number(d.slice(5, 7)) + '/' + Number(d.slice(8, 10)) : '未定');
const shortDate = (d) => (d ? md(d) + '（' + dow(d) + '）' : '未定');
function fullDate(d) {
  return d ? `${d.slice(0, 4)}年${+d.slice(5, 7)}月${+d.slice(8, 10)}日（${dow(d)}）` : '未定';
}
function histDate(d, baseYear, withDow = false, forceYear = false) {
  if (!d) return '未定';
  const y = d.slice(0, 4);
  const body = (forceYear || (baseYear && y !== baseYear) ? y + '/' : '') + md(d);
  return withDow ? body + '（' + dow(d) + '）' : body;
}
function suggest(due, after = false, base = db.day) {
  if (!validDate(due)) due = '';
  let n = due && !after ? Math.max(1, Math.ceil(days(due, base) / 2)) : 1,
    dt = add(base, n);
  while ([0, 6].includes(asDate(dt).getUTCDay())) dt = add(dt, 1);
  if (due && due < dt) dt = due < base ? base : due;
  return dt > '2199-12-31' ? '2199-12-31' : dt;
}
// 表示中の日付は常に日本の暦日。勤務先 PC のタイムゾーンに依存しない。
function today(now = Date.now()) {
  return iso(Number(now) + 9 * 3600000);
}
function emptyLedger(day = today()) {
  return { v: 2, day, profile: { office: '', label: '' }, team: [], tasks: [], events: [] };
}
let db = emptyLedger(),
  demo = false;
const activeDay = () => (demo ? db.day : today());
const members = () => db.team.filter((u) => !u.archived);
const normalizeName = (s) => s.normalize('NFKC').replace(/\s+/g, '').toLowerCase();
function portrait(u) {
  if (!u) return face(-1);
  if (u.avatar >= 0) return face(u.avatar);
  const letter = Array.from(u.name.trim())[0] || '職';
  const tone = [...u.id].reduce((n, c) => n + c.charCodeAt(0), 0) % 6;
  return `<span class="avatar monogram tone${tone}" aria-hidden="true">${esc(letter)}</span>`;
}

const teamIndex = () => new Map(db.team.map((u) => [u.id, u]));
function loadIndex() {
  const m = new Map();
  for (const t of db.tasks) {
    if (t.state === 'done') continue;
    const k = t.owner || '';
    let entry = m.get(k);
    if (!entry) {
      entry = { tasks: [], score: 0, work: 0 };
      m.set(k, entry);
    }
    entry.tasks.push(t);
    entry.score += t.w;
    if (t.state === 'work') entry.work++;
  }
  return m;
}
const task = (id) => db.tasks.find((t) => t.id === id),
  eventBy = (id) => db.events.find((e) => e.id === id),
  person = (id, tm) => (tm ? tm.get(id) : db.team.find((u) => u.id === id)),
  nameOf = (id, tm) => person(id, tm)?.name || '未割当',
  av = (id, tm) => portrait(person(id, tm));
const active = () => db.tasks.filter((t) => t.state !== 'done'),
  assigned = (id) => active().filter((t) => t.owner === id),
  score = (id) => assigned(id).reduce((a, t) => a + t.w, 0);
const rank = (n, cap) => (n >= cap ? 'high' : n >= 0.8 * cap ? 'near' : 'normal');
const rankname = (n, cap) => ({ high: '高め', near: '注意', normal: '通常' })[rank(n, cap)];
const needs = (s) => s === 'work' || s === 'wait';
const late = (t) => !!t.due && t.due < db.day,
  ask = (t) => needs(t.state) && !!t.check && t.check <= db.day;
const inHome = (t) => late(t) || t.due === db.day || ask(t) || t.state === 'me' || t.state === 'none';
const before = (a, b) => (a || 'z').localeCompare(b || 'z');
const deadline = (a, b) => before(a.due, b.due);
const priority = (t) =>
  late(t) ? 0 : t.due === db.day ? 1 : t.state === 'me' ? 2 : t.state === 'none' ? 3 : 4;
const byPriority = (a, b) => priority(a) - priority(b) || deadline(a, b);
const openEvents = () => db.events.filter((e) => !e.done).sort((a, b) => before(a.date, b.date));
const checkLimit = (due, day) => (due && due < day ? day : due);
function problem(t, base) {
  if (!t.title.trim()) return '件名を入力してください。';
  if (!validDate(t.asked) || t.asked > base) return '依頼日は今日以前の日付を選んでください。';
  if (t.due && (!validDate(t.due) || t.due < t.asked))
    return '最終期限は依頼日以降の日付を選んでください。';
  if (t.state === 'wait' && !t.other.trim()) return '回答を待っている相手先を入力してください。';
  if (needs(t.state)) {
    if (!validDate(t.check) || t.check < t.asked) return '次回確認日は依頼日以降の日付を選んでください。';
    if (t.due && t.check > checkLimit(t.due, base))
      return t.due < base
        ? '期限を過ぎています。次回確認日を本日以前にするか、最終期限を見直してください。'
        : '次回確認日は最終期限までの日付にしてください。';
  }
  return '';
}
// ファイル復元時と保存前に同一の整合性ルールを適用する。
const LIMIT = 24 * 1024 * 1024;
function validated(o) {
  const arr = (a, max) => Array.isArray(a) && a.length <= max;
  const str = (s, n, req = false) =>
    typeof s === 'string' && s.length <= n && (!req || s.trim().length > 0);
  const key = (x) => typeof x === 'string' && /^[a-zA-Z0-9_-]{1,70}$/.test(x);
  const check = (ok, msg) => {
    if (!ok) throw new Error(msg || 'データ形式または項目が正しくありません。');
  };
  const ids = (a) => {
    const set = new Set(a.map((x) => x?.id));
    check(a.length === set.size && [...set].every(key), 'IDが正しくないか、重複しています。');
    return set;
  };
  check(
    o?.v === 2 && validDate(o.day) && arr(o.team, 500) && arr(o.tasks, 10000) && arr(o.events, 10000),
    '形式と上限を確認してください。職員500人、案件・日程は各1万件までです。',
  );
  check(str(o.profile?.office, 30) && str(o.profile.label, 24), '所属・表示名を確認してください。');
  const us = ids(o.team),
    ts = ids(o.tasks);
  ids(o.events);
  const hidden = new Set();
  for (const u of o.team) {
    check(
      str(u.name, 24, true) && Number.isInteger(u.cap) && u.cap >= 1 && u.cap <= 99,
      '職員名または目安点が正しくありません。',
    );
    check(
      typeof u.archived === 'boolean' && Number.isInteger(u.avatar) && u.avatar >= -1 && u.avatar <= 5,
      '職員の設定を確認してください。',
    );
    if (u.archived) hidden.add(u.id);
  }
  check(
    !us.has('none') && new Set(o.team.map((u) => normalizeName(u.name))).size === o.team.length,
    '職員の表示名やIDが重複しています。',
  );
  for (const t of o.tasks) {
    check(
      typeof t.state === 'string' &&
        Object.hasOwn(roles, t.state) &&
        str(t.title, 100, true) &&
        str(t.note, 1000) &&
        str(t.other, 60) &&
        kinds.includes(t.kind) &&
        [1, 2, 3].includes(t.w),
    );
    check(t.state === 'none' ? t.owner === '' : us.has(t.owner), '担当者が見つかりません。');
    check(t.state === 'done' || !hidden.has(t.owner), '在籍外の職員に未完了の案件が残っています。');
    check(
      (t.due === '' || validDate(t.due)) &&
        validDate(t.asked) &&
        (t.state === 'wait' ? t.other.trim() : t.other === '') &&
        (needs(t.state) ? validDate(t.check) : t.check === '') &&
        (t.state === 'done'
          ? validDate(t.closed) && t.closed <= o.day && t.closed >= t.asked
          : t.closed === ''),
      '案件の状態と日付が一致しません。',
    );
    const msg = problem(t, o.day);
    check(!msg, msg);
    check(
      arr(t.history, 20000) &&
        t.history.length &&
        t.history.every((h) => h && validDate(h.date) && str(h.text, 2400, true) && str(h.memo, 500)),
    );
  }
  for (const e of o.events)
    check(
      str(e.title, 100, true) &&
        validDate(e.date) &&
        ekinds.includes(e.kind) &&
        typeof e.done === 'boolean' &&
        (e.task === '' || ts.has(e.task)),
      '重要日程または関連案件を確認してください。',
    );
  return o;
}

function parseLedger(text, day = today()) {
  let input;
  try {
    input = JSON.parse(text.replace(/^\uFEFF/, ''));
  } catch {
    throw Error('JSONファイルの形式が正しくありません。');
  }
  // モックの形式1には所属・表示名と在籍状態がない。
  if (input?.v === 1 && Array.isArray(input.team)) {
    input = {
      ...input,
      v: 2,
      profile: { office: '', label: '' },
      team: input.team.map((u) => ({ ...u, avatar: -1, archived: false })),
    };
  }
  const clean = validated(input);
  // 読み込み元の拡張項目を実データにコピーしない。
  const pick = (obj, keys) => Object.fromEntries(keys.split(' ').map((k) => [k, obj[k]]));
  const data = {
    v: 2,
    day,
    profile: pick(clean.profile, 'office label'),
    team: clean.team.map((u) => pick(u, 'id name cap archived avatar')),
    events: clean.events.map((e) => pick(e, 'id title date kind task done')),
    tasks: clean.tasks.map((t) => ({
      ...pick(t, 'id title owner w state due check kind note asked other closed'),
      history: t.history.map((h) => pick(h, 'date text memo')),
    })),
  };
  return validated(data);
}
