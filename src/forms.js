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
// 「今日やる」は主担当が自分の作業だけ。最終期限を迎えた案件は外せない。
const planChange = (selected) => selected ? '今日の作業に追加' : '今日の作業から外す';
function togglePlan(id) {
  const t = task(id);
  if (t?.state !== 'self') return;
  if (db.day !== activeDay()) {
    const prev = returnFocus;
    db.day = activeDay();
    draw();
    if (prev && !prev.isConnected && prev.dataset?.do) {
      returnFocus =
        [...document.querySelectorAll('#view [data-do]')].find(
          (el) => el.dataset.do === prev.dataset.do && (el.dataset.id || '') === (prev.dataset.id || ''),
        ) || null;
    }
    detail(id);
    return error('日付が変わりました。今日の作業を確認してください。');
  }
  if (dueNow(t)) return;
  const selected = t.plan !== db.day;
  commit(
    () => {
      const current = task(id);
      current.plan = selected ? db.day : '';
      current.history.push({ date: db.day, text: planChange(selected), memo: '' });
    },
    selected ? '今日の作業に追加しました' : '今日の作業から外しました',
    null,
    id,
  );
}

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
 <dt>担当者</dt><dd class="between">${who(t.owner)}${!done && t.owner ? btn('move', isMine(t) ? '職員に任せる' : '担当変更', 'text', 'swap', id) : ''}</dd>
 ${t.state === 'self' ? `<dt>今日の作業</dt><dd>${dueNow(t) ? '期限のため自動表示' : btn('plan', t.plan === db.day ? '今日の作業から外す' : '今日やる', 'text', t.plan === db.day ? 'close' : 'plus', id)}</dd>` : ''}
 <dt>登録日</dt><dd>${fullDate(t.asked)}</dd>
 <dt>最終期限</dt><dd class="flex wrap">${fullDate(t.due)} ${!done && t.due && days(t.due) <= 0 ? tag(days(t.due) === 0 ? '本日期限' : -days(t.due) + '日超過', 'red') : ''}</dd>
 ${t.other ? `<dt>回答待ちの相手</dt><dd>${esc(t.other)}</dd>` : ''}
 ${t.check ? `<dt>次回確認日</dt><dd>${fullDate(t.check)} ${ask(t) ? tag('声かけ対象', 'green') : ''}</dd>` : ''}
 ${done ? `<dt>完了日</dt><dd>${fullDate(t.closed)}</dd>` : ''}
 </dl><div class="part"><h3>案件メモ</h3>${t.note ? '<p class="note">' + esc(t.note) + '</p>' : '<p class="sub">メモなし</p>'}</div>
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
function forecast(oldId, id, oldW, w, candidate = null) {
  const rows = [...new Set([oldId, id].filter(Boolean))];
  if (!rows.length) return '後で担当者を決められます。未割当の間はホームに表示します。';
  return rows
    .map((k) => {
      const who = candidate?.id === k ? candidate : person(k),
        n = score(k),
        future = n + (id === k ? w : 0) - (oldId === k ? oldW : 0);
      return `<div class="between"><span class="cut">${esc(who === candidate ? '新しい職員' : assigneeName(who))}</span><span class="flex"><span class="num">${n}点 → ${future}点</span>${loadTag(future, who.cap)}</span></div>`;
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
function editTask(id = '', prefill = '', adding = false, back = undefined, manualCheck = null) {
  const t = task(id),
    isEdit = !!t;
  if (t?.state === 'done') return;
  let owner = t ? t.owner : prefill,
    w = t?.w || 2,
    manual = manualCheck !== null || !!t?.check,
    planDay = activeDay(),
    lastState = t?.state || 'work';
  const lm = loadIndex();
  const pointsOf = (u) => lm.get(u.id)?.score || 0;
  const candidate = newMember();
  const surname = (u) => u.name.split(/[\s　]/)[0];
  const shortName = (u) =>
    normalizeName(u.name) === '自分' ||
    normalizeName(surname(u)) === '自分' ||
    db.team.some((v) => v.id !== u.id && surname(v) === surname(u))
      ? assigneeName(u)
      : surname(u);
  const ownerOpts = () => [
    ['', '未割当'],
    ...[manager(), ...members()].map((u) => [
      u.id,
      assigneeName(u) + '　' + pointsOf(u) + ' / ' + u.cap + '点',
    ]),
  ];
  const body = `<div class="formgrid">${field('件名', input('title', t?.title, '例　議会答弁の素案を作成'), '必須')}
 <div class="group"><div class="label">担当者${db.team.length < 500 ? btn('inlineMember', '職員を追加', 'text', 'plus') : '<small>現在の負荷</small>'}</div><div id="pickers"></div>
 <div id="inlineField" hidden>${field('新しい職員の表示名', input('inlineName', '', '例　田中 葵', 24), '案件と一緒に登録')}</div><div class="forecast strip" id="forecast"></div></div>
 <div class="group"><div class="label">最終期限<small>未定でも登録できます</small></div>${dateBar('due', t?.due || '')}</div>
 <div class="fields datefields"><div class="group"><div class="label">重さ</div><div id="weightpick"></div></div>${setupCheck(manualCheck ?? t?.check ?? '')}
 <div class="group" id="planArea" hidden><div class="label">作業の予定</div>
 <label class="planbox"><input type="checkbox" id="planToday" ${t?.state !== 'self' || t.plan === planDay ? 'checked' : ''}>今日やる</label>
 <div class="datehints" id="planHint"></div></div></div>
 <details ${isEdit ? 'open' : ''} id="more"><summary>登録日・種別・ボールの所在・メモ</summary><div class="formgrid">
 <div class="fields">${field('登録日', date('asked', t?.asked || activeDay()))}${field('種別', optSel('kind', kinds, t?.kind || kinds[0]))}</div>
 <div class="fields">${field(
   'ボールの所在',
   optSel('state', [], ''),
 )}<div id="otherArea">${field('回答を待つ相手先', input('other', t?.other, '例　財政課', 60), '必須')}</div></div>
 ${field('案件メモ', area('note', t?.note, '確認したいポイントなど'))}</div></details></div>`;
  function refreshPlan() {
    const forced = dueNow({ due: val('due') }, activeDay());
    $('planToday').disabled = forced;
    $('planToday').closest('label').hidden = forced;
    $('planHint').textContent = forced
      ? '期限を迎えているため、今日の対応に表示します。'
      : '当日だけ「今日の対応」に表示します。';
  }
  function refresh() {
    if (members().length <= 6) {
      $('pickers').innerHTML = `<div class="pick">${assignees()
        .map(
          (u) =>
            `<button type="button" class="${owner === u.id ? 'on' : ''}" ${cmd('pickowner', u.id)} aria-pressed="${owner === u.id}" title="${esc(assigneeName(u))}　${pointsOf(u)} / ${u.cap}点">${av(u.id)}${esc(shortName(u))}<small>${pointsOf(u)}点</small></button>`,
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
    const dest = adding ? candidate.id : owner;
    const personal = dest === SELF;
    const available = !dest ? ['none'] : personal ? ['self', 'wait'] : ['work', 'me', 'wait'];
    $('state').disabled = !dest;
    $('state').innerHTML = opt(
      available.map((k) => [k, roles[k]]),
      assignedState(dest, lastState),
    );
    $('planArea').hidden = val('state') !== 'self';
    refreshPlan();
    $('otherArea').hidden = val('state') !== 'wait';
    $('forecast').innerHTML = forecast(t?.owner, dest, t?.w || 0, w, adding ? candidate : null);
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
    const assignee = adding ? assigneeName(candidate) : nameOf(ownerAtSave);
    const day = activeDay();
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
        // 期限による自動表示中も、当日すでに選んだ「今日やる」は維持する。
        plan: state === 'self' && $('planToday').checked &&
          (!dueNow({ due: val('due') }, day) || t?.plan === day) ? day : '',
        other: state === 'wait' ? val('other') : '',
        kind: val('kind'),
        note: val('note'),
        closed: '',
        history: t ? t.history.slice() : [],
      };
    if (now.plan && planDay !== day) {
      planDay = day;
      refreshPlan();
      return error(
        '日付が変わりました。「今日やる」の選択を確認してから、もう一度保存してください。',
        'planToday',
      );
    }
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
    if (!t)
      changes.push(
        ownerAtSave === SELF ? '自分の担当で登録' : ownerAtSave ? assignee + 'さんに依頼' : '未割当で登録',
      );
    if (
      t?.state === 'self' &&
      state === 'self' &&
      !dueNow(now, day) &&
      now.plan !== t.plan &&
      (t.plan === day || now.plan)
    )
      changes.push(planChange(now.plan));
    if (t && t.owner !== ownerAtSave) changes.push('担当変更　' + nameOf(t.owner) + ' → ' + assignee);
    if (t && t.w !== w) changes.push('重さ　' + weights[t.w] + ' → ' + weights[w]);
    if (t && now.due !== t.due) {
      const fy =
        (t.due && t.due.slice(0, 4) !== yr) ||
        (now.due && now.due.slice(0, 4) !== yr) ||
        (t.due && now.due && t.due.slice(0, 4) !== now.due.slice(0, 4));
      changes.push('最終期限　' + histDate(t.due, yr, false, fy) + ' → ' + histDate(now.due, yr, false, fy));
    }
    if (t && now.asked !== t.asked) changes.push('登録日を' + histDate(now.asked, yr) + 'に変更');
    if (t && t.title !== now.title) changes.push('件名を「' + now.title + '」に変更');
    if (t && (t.note !== now.note || t.kind !== now.kind)) changes.push('案件内容を編集');
    if (
      (!t && state !== 'work' && state !== 'self' && ownerAtSave) ||
      (t && (t.state !== state || t.other !== now.other))
    )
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
        : ownerAtSave === SELF
          ? '自分の担当で登録しました'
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
          else if (page === 'home') {
            if (personalScope() && isMine(now)) tab = inHome(now) ? 'mine' : 'later';
            else tab = 'all';
          }
        }
      },
      now.id,
    );
  }
  dialog(
    isEdit ? '案件を編集' : '案件を登録',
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
    if (key === 'planToday') planDay = activeDay();
    if (key === 'state' && x !== 'none') lastState = x;
    if (key === 'check') manual = true;
    if (key === 'auto') manual = false;
    if (['pickowner', 'pickperson', 'weight', 'state'].includes(key)) {
      refresh();
      if (['pickowner', 'weight'].includes(key))
        modal.querySelector('[data-do="' + key + '"][data-id="' + x + '"]')?.focus({ preventScroll: true });
      if (key === 'pickperson') $('pickperson')?.focus({ preventScroll: true });
    }
    if (key === 'due') refreshPlan();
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
    .map((u) => [
      u.id,
      (u.id === SELF ? '自分で引き取る' : assigneeName(u)) +
        '　' +
        (lm.get(u.id)?.score || 0) +
        ' / ' +
        u.cap +
        '点',
    ]);
  const back = isDetail ? () => detail(id) : null;
  const addStaff = (check = null) => editTask(id, '', db.team.length < 500, back, check);
  if (!choices.length) return addStaff();
  const body =
    headline(t) +
    `<div class="formgrid">${field('新しい担当者', optSel('dest', [['', '選択してください'], ...choices], ''))}
    ${db.team.length < 500 ? btn('addForMove', '職員を追加して割り振る', 'text', 'plus') : ''}
    <div class="forecast strip" id="forecast">担当者を選ぶと変更前後の負荷を表示します。</div>
    <div class="sub" id="moveNote"></div>${setupCheck('')}</div>`;
  let manual = false;
  // 自分の作業から職員に任せるとき、または未割当から職員に依頼するときだけ日付を提案。
  const newCheck = (dest) => !!dest && dest !== SELF && ['none', 'self'].includes(t.state);
  function refresh() {
    const dest = val('dest');
    $('forecast').innerHTML = dest
      ? forecast(t.owner, dest, t.w, t.w)
      : '担当者を選ぶと変更前後の負荷を表示します。';
    const state = assignedState(dest, t.state);
    $('moveNote').textContent = !dest
      ? ''
      : state === 'self'
        ? '自分の作業として今日の対応に追加します。次回確認日は不要です。'
        : state === 'wait'
          ? '回答待ちの相手先と次回確認日を引き継ぎます。'
          : newCheck(dest)
            ? '職員に進捗を聞く日を決めます。'
            : 'ボールの所在と次回確認日を引き継ぎます。';
    refreshCheck(manual, false, t.due, newCheck(dest) ? 'work' : 'none');
  }
  dialog(
    isMine(t) ? '職員に任せる' : t.owner ? '担当を変更' : '担当を割り振る',
    body,
    cancel() + submit(t.owner ? '変更する' : '割り振る'),
    () => {
      const dest = val('dest');
      const target = person(dest);
      if (!target || target.archived || dest === t.owner)
        return error('新しい担当者を選んでください。', 'dest');
      if (newCheck(dest) && staleAutoCheck(manual, false, t.due, 'work')) return;
      const day = activeDay();
      const state = assignedState(dest, t.state);
      const now = {
        ...t,
        owner: dest,
        state,
        check: newCheck(dest) ? val('check') : needs(state) ? t.check : '',
        plan: state === 'self' ? day : '',
      };
      const err = problem(now, day);
      if (err) return error(err, 'check');
      const text =
        '担当変更　' +
        nameOf(t.owner) +
        ' → ' +
        nameOf(dest) +
        (state === t.state ? '' : '　／　' + roles[state]) +
        (newCheck(dest) ? '　次回確認 ' + histDate(now.check, day.slice(0, 4), true) : '');
      commit(
        () => {
          Object.assign(task(id), now, { history: [...t.history, { date: day, text, memo: '' }] });
        },
        dest === SELF ? '自分の担当に変更しました' : nameOf(dest) + 'さんに割り振りました',
        null,
        id,
      );
    },
    { back, focus: 'dest' },
  );
  changeFn = (k) => {
    if (k === 'addForMove') return addStaff(manual ? val('check') : null);
    if (k === 'check' || k === 'auto') manual = k === 'check';
    if (['dest', 'check', 'auto'].includes(k)) refresh();
  };
  refresh();
}
function logTask(id, isDetail = false) {
  const t = task(id);
  if (!t || t.state === 'done' || t.state === 'none') return;
  const own = isMine(t),
    me = t.state === 'me',
    ext = t.state === 'wait';
  let s = me ? 'done' : t.state,
    manual = false;
  const choices = own
    ? [
        ['self', ext ? '自分の作業に戻す' : '作業を続ける', 'edit'],
        ['wait', '回答待ち', 'chat'],
        ['done', '完了にする', 'verify'],
      ]
    : [
        ['work', me ? '担当者に戻す' : '担当者が作業', 'user'],
        ['me', me ? '確認を続ける' : '自分が確認', 'list'],
        ['wait', '回答待ち', 'chat'],
        ['done', '完了にする', 'verify'],
      ];
  const body =
    headline(t) +
    `<div class="formgrid">${t.note ? '<p class="sub break">' + esc(t.note) + '</p>' : ''}<div class="group"><div class="label">次に動く人・状態</div>
      <div id="states" class="choice"></div></div>
      <div id="otherArea">${field('回答を待つ相手先', input('other', t.other, '例　財政課', 60), '必須')}</div>${setupCheck('', true)}${field(own ? '進捗メモ' : me ? '確認結果・申し送り' : '声かけ・進捗メモ', area('memo', '', own ? '例　説明資料の原案を作成。次は数値を確認する。' : me ? '例　内容を確認。数値の出典を追記してもらう。' : '例　残り2課の回答を待っている。明日もう一度確認する。', 500), '任意')}<div class="sub" id="loghint"></div></div>`;
  function refresh() {
    $('states').innerHTML = choices
      .map(([k, l, ic]) => btn('newstate', l, k === s ? 'on' : '', ic, k, 'aria-pressed="' + (k === s) + '"'))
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
    me ? '確認結果を記録' : ext ? '回答状況を記録' : own ? '自分の進捗を記録' : '声かけを記録',
    body,
    cancel() + submit('記録する'),
    () => {
      const day = activeDay();
      if (staleAutoCheck(manual, true, t.due, s)) return;
      const next = {
        ...t,
        state: s,
        plan: s === 'self' ? (ext ? day : t.plan) : '',
        other: s === 'wait' ? val('other') : '',
        check: needs(s) ? val('check') : '',
        closed: s === 'done' ? day : '',
      };
      const err = problem(next, day);
      if (err) return error(err, s === 'wait' && !next.other ? 'other' : 'check');
      const memo = val('memo'),
        desc =
          (me ? '確認結果' : ext ? '回答状況を確認' : own ? '進捗を記録' : '声かけを記録') +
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
            : s === 'self'
              ? '自分の作業を記録しました'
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
      t.state = assignedState(t.owner, 'work');
      t.plan = isMine(t) ? db.day : '';
      t.check = isMine(t) ? '' : suggest(t.due, true);
      t.history.push({
        date: db.day,
        text: isMine(t)
          ? '自分の作業を再開'
          : '案件を再開　／　次回 ' + histDate(t.check, db.day.slice(0, 4), true),
        memo: '',
      });
    },
    isMine(t) ? '自分の作業を再開しました' : '担当者作業中に戻しました',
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
        (n, t) => [n, t.asked, t.closed, t.plan, t.due && t.check > t.due ? t.check : ''].sort().at(-1),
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
