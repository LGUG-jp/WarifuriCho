const modal = $('dialog');
let toastTimer,
  undoData = null,
  backView = null,
  submitFn = null,
  returnFocus = null,
  changeFn = null;
function flash(message, undo = false, viewId = '') {
  clearTimeout(toastTimer);
  $('toast').hidden = false;
  $('toast').innerHTML =
    `<span class="break">${esc(message)}</span>${viewId ? btn('detail', '詳細を見る', '', '', viewId) : ''}${undo ? btn('undo', '元に戻す', '') : ib('untoast', '閉じる', 'close').replace('class="ib"', 'class=""')}`;
  toastTimer = setTimeout(
    () => {
      $('toast').hidden = true;
      undoData = null;
    },
    undo ? 9000 : 4500,
  );
}
function closeDialog() {
  importSeq++;
  backView = null;
  submitFn = null;
  changeFn = null;
  if (modal.open) modal.close();
  modal.innerHTML = '';
  if (returnFocus?.isConnected) returnFocus.focus({ preventScroll: true });
}
function error(message, id) {
  $('error').textContent = message;
  $('error').hidden = false;
  if (id && $(id)) $(id).focus();
}
function dialog(title, body, foot = '', done = null, opts = {}) {
  if (!opts.keepImport) importSeq++;
  const already = modal.open;
  modal.dataset.dirty = opts.dirty ? 'yes' : 'no';
  if (!already) returnFocus = document.activeElement;
  $('toast').hidden = true;
  modal.className = opts.cls || '';
  backView = opts.back || null;
  submitFn = done;
  changeFn = null;
  modal.innerHTML = `<div class="dialoghd"><h2 id="modtitle">${esc(title)}</h2>${ib('close', '閉じる', 'close')}</div>${done ? '<form id="dialogform" class="dialogform" novalidate>' : ''}<div class="dialogbody">${body}</div>
      <div class="formerror" role="alert" id="error" hidden></div>${foot ? '<div class="dialogfoot">' + foot + '</div>' : ''}${done ? '</form>' : ''}`;
  if (!already) modal.showModal();
  const f = (opts.focus && $(opts.focus)) || modal.querySelector('button');
  f?.focus({ preventScroll: true });
}
const submit = (label) => `<button class="btn primary" type="submit">${esc(label)}</button>`;
const cancel = (l = 'キャンセル') => btn('back', l, 'btn ghost');
const field = (label, body, note = '', cls = '') =>
  `<label class="field ${cls}"><span class="label">${label}${note ? '<small class="' + (note === '必須' ? 'req' : '') + '">' + note + '</small>' : ''}</span>${body}</label>`;
const input = (id, value = '', hint = '', max = 100) =>
  `<input type="text" id="${id}" value="${esc(value)}" placeholder="${esc(hint)}" autocomplete="off" maxlength="${max}">`;
const date = (id, value = '', extra = '') =>
  `<input type="date" id="${id}" min="1900-01-01" max="2199-12-31" value="${esc(value)}" ${extra}>`;
const area = (id, value = '', hint = '', max = 1000) =>
  `<textarea id="${id}" rows="2" placeholder="${esc(hint)}" maxlength="${max}">${esc(value)}</textarea>`;
const val = (id) => $(id)?.value.trim() || '';
const headline = (t) => `<div class="titlecard"><h3 class="break">${esc(t.title)}</h3>
      <div class="flex wrap sub">${stateTag(t)}<span class="break">${t.owner ? esc(nameOf(t.owner)) : ''}${t.other ? ' ・ ' + esc(t.other) : ''}</span><span>期限　${shortDate(t.due)}</span></div></div>`;
function detail(id) {
  const t = task(id);
  if (!t) return;
  const done = t.state === 'done',
    evs = db.events.filter((e) => e.task === id).sort((a, b) => before(a.date, b.date));
  const mainBtn = done
    ? btn('reopen', '再開する', 'btn primary', 'refresh', id)
    : !t.owner
      ? btn('move', '割り振る', 'btn primary', 'users', id)
      : btn(
          'log',
          t.state === 'me' ? '確認結果を記録' : '進捗を記録',
          'btn primary',
          t.state === 'me' ? 'verify' : 'chat',
          id,
        );
  const body = `<div class="chips">${stateTag(t)}${tag(t.kind, 'gray')}${tag(weights[t.w] + '・' + t.w + '点', t.w === 3 ? 'yellow' : 'gray')}</div><h2 class="bigtitle break">${esc(t.title)}</h2><dl class="facts">
 <dt>担当者</dt><dd class="between">${who(t.owner)}${!done && t.owner ? btn('move', '担当変更', 'text', 'swap', id) : ''}</dd>
 <dt>依頼日</dt><dd>${fullDate(t.asked)}</dd>
 <dt>最終期限</dt><dd class="flex wrap">${fullDate(t.due)} ${!done && t.due && days(t.due) <= 0 ? tag(days(t.due) === 0 ? '本日期限' : -days(t.due) + '日超過', 'red') : ''}</dd>
 ${t.other ? `<dt>回答待ちの相手</dt><dd>${esc(t.other)}</dd>` : ''}
 ${t.check ? `<dt>次回確認日</dt><dd>${fullDate(t.check)} ${ask(t) ? tag('声かけ対象', 'green') : ''}</dd>` : ''}
 ${done ? `<dt>完了日</dt><dd>${fullDate(t.closed)}</dd>` : ''}
 </dl><div class="part"><h3>依頼メモ</h3>${t.note ? '<p class="note">' + esc(t.note) + '</p>' : '<p class="sub">メモなし</p>'}</div>
 <div class="part"><div class="between"><h3>関連する重要日程</h3>${btn('addevent', '日程を追加', 'text', 'plus', id)}</div>${evs.map((e) => `<button class="lineevt" ${cmd('event', e.id)}>${e.done ? tag('確認済み', 'gray') : etag(e.kind)}<span class="grow cut">${esc(e.title)}</span><span class="sub">${shortDate(e.date)}</span>${icon('right', 17)}</button>`).join('') || '<p class="sub">日程は登録されていません。</p>'}</div>
 <div class="part"><h3>対応履歴</h3>
      <div class="history">${[...t.history]
        .reverse()
        .map(
          (h) =>
            `<div class="record"><small>${fullDate(h.date)}</small><div class="break">${esc(h.text)}</div>${h.memo ? '<p class="note">' + esc(h.memo) + '</p>' : ''}</div>`,
        )
        .join('')}</div></div>`;
  dialog(
    '案件詳細',
    body,
    (t.state === 'none' ? btn('discardTask', '削除', 'text danger', 'trash', id) : '') +
      (done ? btn('close', '閉じる', 'btn ghost') : btn('edit', '編集', 'btn outline', 'edit', id)) +
      mainBtn,
    null,
    { cls: 'sheet' },
  );
  modal.dataset.task = id;
}
function forecast(oldId, id, oldW, w) {
  const rows = [...new Set([oldId, id].filter(Boolean))];
  if (!rows.length) return '後で担当者を決められます。未割当の間はホームに表示します。';
  return rows
    .map((k) => {
      const who = person(k),
        n = score(k),
        future = n + (id === k ? w : 0) - (oldId === k ? oldW : 0);
      return `<div class="between"><span class="cut">${esc(who.name)}</span><span class="flex"><span class="num">${n}点 → ${future}点</span>${loadTag(future, who.cap)}</span></div>`;
    })
    .join('');
}
function dateBar(which, cur, follow = false) {
  return `<div class="datepicks">${date(which, cur, 'aria-label="' + (follow ? '次回確認日' : '最終期限') + '"')}${(follow
    ? [
        [1, '明日'],
        [3, '3日後'],
        [7, '1週間後'],
      ]
    : [
        [0, '今日'],
        [1, '明日'],
        [7, '1週間後'],
      ]
  )
    .map(([n, l]) => btn('chooseDate', l, 'pillbtn', '', which + ':' + n))
    .join('')}${follow ? '' : btn('chooseDate', '未定', 'pillbtn', '', 'due:x')}</div>`;
}
function setupCheck(cur, asLog = false) {
  return `<div id="checkArea" class="group"><div class="label">次回確認日 <small id="autoCheck"></small></div>${asLog ? dateBar('check', cur, true) : date('check', cur, 'aria-label="次回確認日"')}<div class="datehints" id="hint"></div></div>`;
}
function editTask(id = '', prefill = '', adding = false, back = undefined) {
  const t = task(id),
    isEdit = !!t;
  if (t?.state === 'done') return;
  let owner = t ? t.owner : prefill,
    w = t?.w || 2,
    manual = !!t?.check,
    lastState = t?.state && t.state !== 'none' ? t.state : 'work';
  const candidate = newMember();
  const surname = (u) => u.name.split(/[\s　]/)[0];
  const shortName = (u) =>
    db.team.some((v) => v.id !== u.id && surname(v) === surname(u)) ? u.name : surname(u);
  const ownerOpts = () => [
    ['', '未割当'],
    ...members().map((u) => [u.id, u.name + '　' + score(u.id) + ' / ' + u.cap + '点']),
  ];
  const body = `<div class="formgrid">${field('件名', input('title', t?.title, '例　議会答弁の素案を作成'), '必須')}
 <div class="group"><div class="label">担当者${db.team.length < 500 ? btn('inlineMember', '職員を追加', 'text', 'plus') : '<small>現在の負荷</small>'}</div><div id="pickers"></div>
 <div id="inlineField" hidden>${field('新しい職員の表示名', input('inlineName', '', '例　田中 葵', 24), '案件と一緒に登録')}</div><div class="forecast strip" id="forecast"></div></div>
 <div class="group"><div class="label">最終期限<small>未定でも登録できます</small></div>${dateBar('due', t?.due || '')}</div>
 <div class="fields datefields"><div class="group"><div class="label">重さ</div><div id="weightpick"></div></div>${setupCheck(t?.check || '')}</div>
 <details ${isEdit ? 'open' : ''} id="more"><summary>依頼日・種別・ボールの所在・メモ</summary><div class="formgrid">
 <div class="fields">${field('依頼日', date('asked', t?.asked || activeDay()))}${field('種別', optSel('kind', kinds, t?.kind || kinds[0]))}</div>
 <div class="fields">${field(
   'ボールの所在',
   optSel(
     'state',
     [
       ['work', roles.work],
       ['me', roles.me],
       ['wait', roles.wait],
     ],
     t?.state || 'work',
   ),
 )}<div id="otherArea">${field('回答を待つ相手先', input('other', t?.other, '例　財政課', 60), '必須')}</div></div>
 ${field('依頼メモ', area('note', t?.note, '確認したいポイントなど'))}</div></details></div>`;
  function refresh() {
    if (members().length <= 6) {
      $('pickers').innerHTML = `<div class="pick">${members()
        .map(
          (u) =>
            `<button type="button" class="${owner === u.id ? 'on' : ''}" ${cmd('pickowner', u.id)} aria-pressed="${owner === u.id}" title="${esc(u.name)}　${score(u.id)} / ${u.cap}点">${av(u.id)}${esc(shortName(u))}<small>${score(u.id)}点</small></button>`,
        )
        .join(
          '',
        )}<button type="button" class="${!owner ? 'on' : ''}" ${cmd('pickowner')} aria-pressed="${!owner}">${icon('user', 18)}未割当</button></div>`;
    } else {
      const sel = $('pickperson');
      if (sel) sel.innerHTML = opt(ownerOpts(), owner);
      else $('pickers').innerHTML = optSel('pickperson', ownerOpts(), owner, '担当者');
    }
    $('weightpick').innerHTML = seg(
      'weight',
      [
        [1, '軽 1'],
        [2, '中 2'],
        [3, '重 3'],
      ],
      w,
    );
    $('pickers').hidden = adding;
    $('inlineField').hidden = !adding;
    const inlineButton = modal.querySelector('[data-do="inlineMember"]');
    if (inlineButton)
      inlineButton.innerHTML = adding ? '登録済みの職員から選ぶ' : icon('plus', 18) + '職員を追加';
    $('state').disabled = !owner && !adding;
    if (!owner && !adding) {
      const curState = val('state');
      if (curState && curState !== 'none') lastState = curState;
      $('state').innerHTML = opt([['none', '未割当']], 'none');
    } else if (val('state') === 'none')
      $('state').innerHTML = opt(
        [
          ['work', roles.work],
          ['me', roles.me],
          ['wait', roles.wait],
        ],
        lastState,
      );
    $('otherArea').hidden = val('state') !== 'wait';
    $('forecast').innerHTML = adding
      ? '新しい職員の負荷は ' + w + ' / 10点になります。'
      : forecast(t?.owner, owner, t?.w || 0, w);
    refreshCheck(manual);
  }
  function save() {
    if ($('due').validity.badInput)
      return error('最終期限の日付が入力途中です。日付を完成するか、未定を選んでください。', 'due');
    let ownerAtSave = owner;
    if (adding) {
      candidate.name = val('inlineName');
      const issue = staffProblem([...db.team, candidate]);
      if (issue) return error(issue[0], 'inlineName');
      ownerAtSave = candidate.id;
    }
    const assignee = adding ? candidate.name : nameOf(ownerAtSave);
    const state = ownerAtSave ? val('state') : 'none',
      now = {
        id: t?.id || uniq(),
        owner: ownerAtSave,
        w,
        title: val('title'),
        state,
        asked: val('asked'),
        due: val('due'),
        check: needs(state) ? val('check') : '',
        other: state === 'wait' ? val('other') : '',
        kind: val('kind'),
        note: val('note'),
        closed: '',
        history: t ? t.history.slice() : [],
      };
    const day = activeDay();
    if (staleAutoCheck(manual, false, now.due, state)) return;
    const err = problem(now, day);
    if (err) {
      if (!now.asked || now.asked > day || (state === 'wait' && !now.other)) $('more').open = true;
      return error(
        err,
        !now.title
          ? 'title'
          : !now.asked || now.asked > day
            ? 'asked'
            : state === 'wait' && !now.other
              ? 'other'
              : err.includes('次回')
                ? 'check'
                : 'due',
      );
    }
    const yr = day.slice(0, 4);
    const changes = [];
    if (!t) changes.push(ownerAtSave ? assignee + 'さんに依頼' : '未割当で登録');
    if (t && t.owner !== ownerAtSave) changes.push('担当変更　' + nameOf(t.owner) + ' → ' + assignee);
    if (t && t.w !== w) changes.push('重さ　' + weights[t.w] + ' → ' + weights[w]);
    if (t && now.due !== t.due) {
      const fy =
        (t.due && t.due.slice(0, 4) !== yr) ||
        (now.due && now.due.slice(0, 4) !== yr) ||
        (t.due && now.due && t.due.slice(0, 4) !== now.due.slice(0, 4));
      changes.push('最終期限　' + histDate(t.due, yr, false, fy) + ' → ' + histDate(now.due, yr, false, fy));
    }
    if (t && now.asked !== t.asked) changes.push('依頼日を' + histDate(now.asked, yr) + 'に変更');
    if (t && t.title !== now.title) changes.push('件名を「' + now.title + '」に変更');
    if (t && (t.note !== now.note || t.kind !== now.kind)) changes.push('依頼内容を編集');
    if ((!t && state !== 'work' && ownerAtSave) || (t && (t.state !== state || t.other !== now.other)))
      changes.push((now.other ? now.other + 'の' : '') + roles[state] + 'に変更');
    if (now.check && t?.check !== now.check) changes.push('次回確認　' + histDate(now.check, yr, true));
    if (!changes.length) return closeDialog();
    now.history.push({ date: day, text: changes.join('　／　'), memo: '' });
    commit(
      () => {
        if (adding) db.team.push(candidate);
        if (t) Object.assign(task(id), now);
        else db.tasks.unshift(now);
      },
      t
        ? '案件を更新しました'
        : ownerAtSave
          ? assignee + 'さんへの依頼を登録しました' + (now.check ? '　次回 ' + md(now.check) : '')
          : '未割当で登録しました',
      () => {
        if (!t) {
          if (!ownerAtSave) {
            page = 'home';
            tab = 'all';
          } else if (page === 'load') staff = ownerAtSave;
          else if (page === 'list') filter = initFilters();
          else if (page === 'home') tab = 'all';
        }
      },
      now.id,
    );
  }
  dialog(
    isEdit ? '依頼を編集' : '依頼を登録',
    body,
    cancel() + submit(isEdit ? '変更を保存' : '登録する'),
    save,
    { focus: adding ? 'inlineName' : 'title', back: back !== undefined ? back : t ? () => detail(id) : null },
  );
  changeFn = (key, x) => {
    if (key === 'inlineMember') {
      adding = !adding;
      refresh();
      if (adding) $('inlineName').focus();
      return;
    }
    if (key === 'pickowner' || key === 'pickperson') owner = x;
    if (key === 'weight') w = +x;
    if (key === 'state' && x !== 'none') lastState = x;
    if (key === 'check') manual = true;
    if (key === 'auto') manual = false;
    if (['pickowner', 'pickperson', 'weight', 'state'].includes(key)) {
      refresh();
      if (['pickowner', 'weight'].includes(key))
        modal.querySelector('[data-do="' + key + '"][data-id="' + x + '"]')?.focus({ preventScroll: true });
      if (key === 'pickperson') $('pickperson')?.focus({ preventScroll: true });
    }
    if (['due', 'check', 'auto'].includes(key)) refreshCheck(manual);
  };
  refresh();
}
function refreshCheck(manual, asLog = false, due = val('due'), state = val('state')) {
  const base = activeDay();
  $('checkArea').hidden = !needs(state);
  if (!manual) {
    $('check').value = suggest(due, asLog, base);
    $('checkArea').dataset.suggestDay = base;
  }
  $('autoCheck').textContent = manual ? '手動指定' : '自動提案';
  $('hint').innerHTML = manual
    ? btn('auto', '自動提案に戻す', '')
    : due && due <= base
      ? '期限を迎えているため、本日も表示します。'
      : asLog
        ? '翌平日を目安にしています。'
        : due
          ? '期限までの中間日が目安です。'
          : '期限未定のため翌平日を提案。';
}
function staleAutoCheck(manual, asLog, due, state) {
  if (manual || !needs(state)) return false;
  const base = activeDay();
  if ($('checkArea')?.dataset.suggestDay === base) return false;
  const prev = val('check');
  refreshCheck(false, asLog, due, state);
  const next = val('check');
  if (next === prev) return false;
  error(
    '日付が変わったため、次回確認日の自動提案を ' +
      histDate(next, base.slice(0, 4), true) +
      ' に更新しました。内容を確認してもう一度押してください。',
    'check',
  );
  return true;
}

function moveTask(id, isDetail = false) {
  const t = task(id);
  if (!t || t.state === 'done') return;
  const lm = loadIndex();
  const choices = sortedTeam(lm)
    .reverse()
    .filter((u) => u.id !== t.owner)
    .map((u) => [u.id, u.name + '　' + (lm.get(u.id)?.score || 0) + ' / ' + u.cap + '点']);
  if (!choices.length)
    return editTask(id, '', db.team.length < 500, isDetail ? () => detail(id) : null);
  const body =
    headline(t) +
    `<div class="formgrid">${field('新しい担当者', optSel('dest', [['', '選択してください'], ...choices], ''))}<div class="forecast strip" id="forecast">担当者を選ぶと変更前後の負荷を表示します。</div>${t.owner ? '<p class="sub">ボールの所在・期限・次回確認日・関連日程は引き継がれます。</p>' : setupCheck(suggest(t.due, false, activeDay()))}</div>`;
  dialog(
    t.owner ? '担当を変更' : '担当を割り振る',
    body,
    cancel() + submit(t.owner ? '変更する' : '割り振る'),
    () => {
      const dest = val('dest');
      if (!person(dest)) return error('新しい担当者を選んでください。', 'dest');
      const now = { ...t, owner: dest };
      if (!t.owner) {
        if (staleAutoCheck(manual, false, t.due, 'work')) return;
        now.state = 'work';
        now.check = val('check');
      }
      const day = activeDay();
      const err = problem(now, day);
      if (err) return error(err, 'check');
      const text =
        '担当変更　' +
        nameOf(t.owner) +
        ' → ' +
        nameOf(dest) +
        (t.owner ? '' : '　次回確認 ' + histDate(now.check, day.slice(0, 4), true));
      commit(
        () => {
          Object.assign(task(id), now, { history: [...t.history, { date: day, text, memo: '' }] });
        },
        nameOf(dest) + 'さんに割り振りました',
      );
    },
    { back: isDetail ? () => detail(id) : null, focus: 'dest' },
  );
  let manual = false;
  changeFn = (k, x) => {
    if (k === 'dest')
      $('forecast').innerHTML = x
        ? forecast(t.owner, x, t.w, t.w)
        : '担当者を選ぶと変更前後の負荷を表示します。';
    if (k === 'check' || k === 'auto') {
      manual = k === 'check';
      refreshCheck(manual, false, t.due, 'work');
    }
  };
  if (!t.owner) refreshCheck(false, false, t.due, 'work');
}
function logTask(id, isDetail = false) {
  const t = task(id);
  if (!t || t.state === 'done' || t.state === 'none') return;
  const me = t.state === 'me',
    ext = t.state === 'wait';
  let s = me ? 'done' : t.state,
    manual = false;
  const choices = [
    ['work', me ? '担当者に戻す' : '担当者が作業', 'user'],
    ['me', me ? '確認を続ける' : '自分が確認', 'list'],
    ['wait', '回答待ち', 'chat'],
    ['done', '完了にする', 'verify'],
  ];
  const body =
    headline(t) +
    `<div class="formgrid">${t.note ? '<p class="sub break">' + esc(t.note) + '</p>' : ''}<div class="group"><div class="label">次に動く人・状態</div>
      <div id="states" class="choice"></div></div>
      <div id="otherArea">${field('回答を待つ相手先', input('other', t.other, '例　財政課', 60), '必須')}</div>${setupCheck('', true)}${field(me ? '確認結果・申し送り' : '声かけ・進捗メモ', area('memo', '', me ? '例　内容を確認。数値の出典を追記してもらう。' : '例　残り2課の回答を待っている。明日もう一度確認する。', 500), '任意')}<div class="sub" id="loghint"></div></div>`;
  function refresh() {
    $('states').innerHTML = choices
      .map(([k, l, ic]) =>
        btn('newstate', l, k === s ? 'on' : '', ic, k, 'aria-pressed="' + (k === s) + '"'),
      )
      .join('');
    $('otherArea').hidden = s !== 'wait';
    refreshCheck(manual, true, t.due, s);
    $('loghint').textContent =
      s === 'done'
        ? '完了後も未確認の重要日程は残ります。正式な決裁や送信は行いません。'
        : '手元の記録に反映します。担当者や相手先への送信は行いません。';
    modal.querySelector('[type=submit]').textContent = s === 'done' ? '記録して完了' : '記録する';
  }
  dialog(
    me ? '確認結果を記録' : ext ? '回答状況を記録' : '声かけを記録',
    body,
    cancel() + submit('記録する'),
    () => {
      const day = activeDay();
      if (staleAutoCheck(manual, true, t.due, s)) return;
      const next = {
        ...t,
        state: s,
        other: s === 'wait' ? val('other') : '',
        check: needs(s) ? val('check') : '',
        closed: s === 'done' ? day : '',
      };
      const err = problem(next, day);
      if (err) return error(err, s === 'wait' && !next.other ? 'other' : 'check');
      const memo = val('memo'),
        desc =
          (me ? '確認結果' : ext ? '回答状況を確認' : '声かけを記録') +
          '　／　' +
          (next.other ? next.other + 'の' : '') +
          roles[s] +
          (next.check ? '　／　次回 ' + histDate(next.check, day.slice(0, 4), true) : '');
      commit(
        () => {
          Object.assign(task(id), next, { history: [...t.history, { date: day, text: desc, memo }] });
        },
        s === 'done'
          ? '記録して案件を完了しました'
          : next.check
            ? '記録しました。次回確認は' + shortDate(next.check) + 'です'
            : '自分の確認待ちにしました',
      );
    },
    { back: isDetail ? () => detail(id) : null },
  );
  changeFn = (k, x) => {
    if (k === 'newstate') {
      s = x;
      refresh();
      modal.querySelector('[data-do="newstate"][data-id="' + s + '"]').focus({ preventScroll: true });
    }
    if (k === 'auto' || k === 'check') {
      manual = k === 'check';
      refreshCheck(manual, true, t.due, s);
    }
  };
  refresh();
}
function reopen(id) {
  const t = task(id);
  if (!t || t.state !== 'done') return;
  if (person(t.owner)?.archived) {
    return confirmation(
      '未割当で再開しますか？',
      '元の担当者が候補から外れています。未割当で再開すると、ホームから担当者を選べます。',
      '再開する',
      () => {
        commit(
          () => {
            const t = task(id);
            t.history.push({
              date: db.day,
              text: nameOf(t.owner) + 'さんの完了案件を未割当で再開',
              memo: '',
            });
            t.closed = '';
            t.owner = '';
            t.state = 'none';
          },
          '未割当で再開しました',
          resetView,
        );
      },
      () => detail(id),
    );
  }
  commit(
    () => {
      const t = task(id);
      t.closed = '';
      t.state = 'work';
      t.check = suggest(t.due, true);
      t.history.push({
        date: db.day,
        text: '案件を再開　／　次回 ' + histDate(t.check, db.day.slice(0, 4), true),
        memo: '',
      });
    },
    '担当者作業中に戻しました',
    () => {
      if (page === 'list') filter = initFilters();
    },
  );
}
function editEvent(id = '', link = '', back = null, draft = null) {
  const e = eventBy(id);
  const curTitle = draft ? draft.title : e?.title || '';
  const curDate = draft ? draft.date : e?.date || activeDay();
  const curKind = draft ? draft.kind : e?.kind || '決裁';
  const linkedId = draft ? draft.task : e?.task || link;
  const showDone = !!draft?.showDone;
  const formatTaskOpt = (t) => [t.id, (t.state === 'done' ? '［完了］' : '') + t.title];
  const hiddenDone = showDone ? 0 : db.tasks.filter((t) => t.state === 'done' && t.id !== linkedId).length;
  const taskOpts = [
    ['', 'なし（課全体の予定）'],
    ...db.tasks.filter((t) => showDone || t.state !== 'done' || t.id === linkedId).map(formatTaskOpt),
  ];
  const body = `<div class="formgrid">${field('名称', input('etitle', curTitle, '例　市長への事前説明'), '必須')}<div class="fields">${field('日付', date('edate', curDate), '必須')}${field('種別', optSel('ekind', ekinds, curKind))}</div><div class="group"><div class="label">関連案件${hiddenDone ? btn('showDoneTasks', '完了案件も表示（' + hiddenDone + '件）', 'text') : ''}</div>${optSel('etask', taskOpts, linkedId, '関連案件')}</div><p class="sub">案件の最終期限とは別に管理します。日程の確認が済むまで表示されます。</p>${e ? btn('eventdone', e.done ? '未確認に戻す' : '確認済みにする', 'btn tonal', e.done ? 'refresh' : 'check', e.id) : ''}</div>`;
  dialog(
    e ? '重要日程の詳細・編集' : '重要日程を追加',
    body,
    (e ? btn('deleteevent', '削除', 'text danger', 'trash', id) : '') +
      cancel() +
      submit(e ? '変更を保存' : '追加する'),
    (toggle = false) => {
      const title = val('etitle'),
        day = val('edate');
      if (!title) return error('日程の名称を入力してください。', 'etitle');
      if (!validDate(day)) return error('日付を入力してください。', 'edate');
      const obj = {
        id: id || uniq(),
        title,
        date: day,
        kind: val('ekind'),
        task: val('etask'),
        done: toggle ? !e.done : !!e?.done,
      };
      commit(
        () => {
          if (e) Object.assign(eventBy(id), obj);
          else db.events.push(obj);
        },
        toggle
          ? obj.done
            ? '日程を確認済みにしました'
            : '未確認に戻しました'
          : e
            ? '重要日程を更新しました'
            : '重要日程を追加しました',
        () => {
          if (page === 'schedule' && !e) {
            evSet = 'open';
            evKind = '';
          }
        },
      );
    },
    { back, focus: id ? null : 'etitle' },
  );
  if (draft?.dirty) modal.dataset.dirty = 'yes';
  changeFn = (key) => {
    if (key === 'showDoneTasks') {
      const cur = val('etask');
      const allOpts = [['', 'なし（課全体の予定）'], ...db.tasks.map(formatTaskOpt)];
      $('etask').innerHTML = opt(allOpts, cur);
      modal.querySelector('[data-do="showDoneTasks"]')?.remove();
      $('etask').focus({ preventScroll: true });
    }
  };
}
function confirmation(title, message, label, act, back = null, negative = false, dirty = false) {
  dialog(
    title,
    `<p class="break">${esc(message)}</p>`,
    cancel() + btn('yes', label, 'btn ' + (negative ? 'negative' : 'primary')),
    null,
    { cls: 'smallwin', back, dirty },
  );
  changeFn = (k) => {
    if (k === 'yes') act();
  };
}
function dayDialog() {
  dialog(
    'サンプルの基準日を変更',
    `<div class="formgrid">${field('「今日」として扱う日付', date('simday', db.day))}<div class="chips">${btn('simday', '初期日（6/16）', 'pillbtn', '', 'start')}${btn('simday', '翌日', 'pillbtn', '', '1')}${btn('simday', '3日後', 'pillbtn', '', '3')}${btn('simday', '1週間後', 'pillbtn', '', '7')}</div>
      <div class="strip">基準日を進めると、声かけや期限超過の対象が変わります。記録した内容はそのまま残ります。</div></div>`,
    cancel() + submit('日付を変更'),
    () => {
      const d = val('simday');
      if (!validDate(d) || d > '2199-12-20')
        return error('基準日は1900年1月1日から2199年12月20日の範囲で入力してください。', 'simday');
      const min = db.tasks.reduce(
        (n, t) => [n, t.asked, t.closed, t.due && t.check > t.due ? t.check : ''].sort().at(-1),
        '1900-01-01',
      );
      if (d < min)
        return error(
          '現在の記録と日付が矛盾します。' +
            fullDate(min) +
            '以降を選ぶか、設定からサンプルを初期化してください。',
          'simday',
        );
      commit(
        () => {
          db.day = d;
        },
        '基準日を' + shortDate(d) + 'に変更しました',
        () => (tab = 'all'),
      );
    },
    { cls: 'smallwin' },
  );
}
