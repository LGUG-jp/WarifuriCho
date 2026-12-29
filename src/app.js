function resetView() {
  page = 'home';
  tab = 'all';
  sortBy = 'priority';
  staff = members()[0]?.id || '';
  mode = 'list';
  filter = initFilters();
  listLimit = LIST_PAGE;
  evSet = 'open';
  evKind = '';
  window.scrollTo(0, 0);
}
function search() {
  go('list');
  $('query').focus();
}
function dispatch(a, id, el) {
  if (a === 'reload') {
    location.reload();
    return;
  }
  if (a === 'rescue') {
    downloadRescue();
    return;
  }
  if (busy || !loaded) return;
  if (
    modal.open &&
    [
      'pickowner',
      'weight',
      'newstate',
      'chooseDate',
      'inlineMember',
      'auto',
      'simday',
      'addmember',
      'cycleFace',
      'archiveMember',
      'discardMember',
    ].includes(a)
  ) {
    modal.dataset.dirty = 'yes';
    if ($('error')) $('error').hidden = true;
  }
  if (!modal.open) refreshDate();
  const inSheet = modal.open && modal.classList.contains('sheet');
  switch (a) {
    case 'nav':
      if (id === 'load') staff = sortedTeam()[0]?.id || '';
      go(id);
      break;
    case 'scope':
      tab = id;
      draw();
      break;
    case 'plan':
      togglePlan(id);
      break;
    case 'metric':
    case 'tab':
      if (id === 'open') return go('list');
      tab = id;
      draw();
      if (a === 'metric' && window.innerWidth < 781) $('actions').scrollIntoView({ block: 'start' });
      if (a === 'tab')
        document.querySelector('[data-do="tab"][data-id="' + id + '"]')?.focus({ preventScroll: true });
      break;
    case 'search':
      search();
      break;
    case 'new':
      editTask('', personalScope() ? SELF : '');
      break;
    case 'newfor':
      editTask('', id);
      break;
    case 'close':
      closeDialog();
      break;
    case 'back':
      if (backView) backView();
      else closeDialog();
      break;
    case 'detail':
      detail(id);
      break;
    case 'log':
      logTask(id, inSheet);
      break;
    case 'edit':
      editTask(id);
      break;
    case 'move':
      moveTask(id, inSheet);
      break;
    case 'reopen':
      reopen(id);
      break;
    case 'discardTask': {
      const entry = task(id);
      if (!entry || entry.state !== 'none') break;
      confirmation(
        '未割当の案件を削除しますか？',
        '「' + entry.title + '」とその履歴を削除します。関連する重要日程は課全体の予定として残します。',
        '削除する',
        () =>
          commit(() => {
            db.tasks = db.tasks.filter((item) => item.id !== id);
            for (const e of db.events) if (e.task === id) e.task = '';
          }, '未割当の案件を削除しました'),
        () => detail(id),
        true,
      );
      break;
    }
    case 'chooseDate': {
      const [key, n] = id.split(':');
      $(key).value = n === 'x' ? '' : add(activeDay(), +n);
      changeFn?.(key, val(key));
      break;
    }
    case 'day':
      if (demo) dayDialog();
      break;
    case 'simday':
      $('simday').value = id === 'start' ? DAY : add(db.day, +id);
      break;
    case 'staff':
      staff = id;
      if (page === 'load') {
        draw();
        if (innerWidth < 781)
          document.querySelector('.stafflayout>.stack').scrollIntoView({ block: 'start' });
      } else go('load');
      break;
    case 'set':
      filter.set = id;
      filter.time = '';
      filter.state = '';
      listLimit = LIST_PAGE;
      draw();
      break;
    case 'mode':
      mode = id;
      listLimit = LIST_PAGE;
      draw();
      break;
    case 'clear':
      filter = initFilters();
      listLimit = LIST_PAGE;
      draw();
      break;
    case 'morecases': {
      const prev = listLimit;
      listLimit += LIST_PAGE;
      cases();
      const rows = document.querySelectorAll('#records .colrow:not(.legend)');
      (rows[prev] || rows[rows.length - 1])?.focus({ preventScroll: true });
      break;
    }
    case 'evset':
      evSet = id;
      draw();
      break;
    case 'addevent':
      editEvent('', id, inSheet ? () => detail(id) : null);
      break;
    case 'event': {
      const from = modal.dataset.task;
      editEvent(id, '', inSheet ? () => detail(from) : null);
      break;
    }
    case 'eventdone': {
      if (modal.open && submitFn) {
        submitFn(true);
        break;
      }
      const e = eventBy(id);
      if (!e) break;
      commit(
        () => (eventBy(id).done = !e.done),
        e.done ? '未確認に戻しました' : '日程を確認済みにしました',
      );
      break;
    }
    case 'deleteevent': {
      const targetEvent = eventBy(id);
      if (!targetEvent) break;
      const prevBack = backView;
      const draft = {
        title: val('etitle'),
        date: val('edate'),
        kind: val('ekind'),
        task: val('etask'),
        showDone: !modal.querySelector('[data-do="showDoneTasks"]'),
        dirty: modal.dataset.dirty === 'yes',
      };
      confirmation(
        '重要日程を削除しますか？',
        '「' + targetEvent.title + '」を削除します。関連案件は残ります。',
        '削除する',
        () => commit(() => (db.events = db.events.filter((e) => e.id !== id)), '重要日程を削除しました'),
        () => editEvent(id, '', prevBack, draft),
        true,
        draft.dirty,
      );
      break;
    }
    case 'help':
      help();
      break;
    case 'settings':
      settings();
      break;
    case 'team':
      teamDialog(modal.open ? settings : null);
      break;
    case 'profile':
      profileDialog();
      break;
    case 'startStaff':
      teamDialog(null, true);
      break;
    case 'sample':
      switchSample(true);
      break;
    case 'endDemo':
      switchSample(false);
      break;
    case 'export':
      backup();
      break;
    case 'import':
      $('importFile').click();
      break;
    case 'reset':
      if (demo)
        confirmation(
          'サンプルを初期状態に戻しますか？',
          '入力した案件や変更をすべて取り消し、6月16日のサンプルデータに戻します。',
          '初期状態に戻す',
          () => commit(() => (db = seed()), 'サンプルを初期状態に戻しました', resetView),
          settings,
          true,
        );
      break;
    case 'undo':
      if (undoData) commit(() => (db = structuredClone(undoData)), '変更を取り消しました', null, '', true);
      break;
    case 'untoast':
      $('toast').hidden = true;
      break;
    default:
      if (modal.open) changeFn?.(a, id, el);
  }
}
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-do]');
  if (el && !el.disabled) dispatch(el.dataset.do, el.dataset.id || '', el);
});
document.addEventListener('change', (e) => {
  let k = e.target.id,
    x = e.target.value;
  if (k === 'importFile') return;
  if (modal.open) {
    if ($('error')) $('error').hidden = true;
    modal.dataset.dirty = 'yes';
    changeFn?.(k, x);
    return;
  }
  if (k === 'sorting') {
    sortBy = x;
    draw();
    $('sorting').focus({ preventScroll: true });
  }
  if (k === 'evkind') {
    evKind = x;
    draw();
    $('evkind').focus({ preventScroll: true });
  }
  if (['fstate', 'ftime', 'fowner'].includes(k)) {
    filter[k.slice(1)] = x;
    listLimit = LIST_PAGE;
    cases();
  }
});
document.addEventListener('input', (e) => {
  if (e.target.id === 'query') {
    filter.query = e.target.value;
    listLimit = LIST_PAGE;
    cases();
  }
  if (modal.open && $('error')) {
    $('error').hidden = true;
    modal.dataset.dirty = 'yes';
  }
});
modal.addEventListener('submit', (e) => {
  e.preventDefault();
  if (!busy && !e.isComposing) submitFn?.();
});
modal.addEventListener('cancel', (e) => {
  e.preventDefault();
  if (!busy) closeDialog();
});
document.addEventListener('keydown', (e) => {
  if (
    !loaded ||
    busy ||
    e.isComposing ||
    e.defaultPrevented ||
    e.ctrlKey ||
    e.altKey ||
    e.metaKey ||
    modal.open ||
    e.target.matches('input,textarea,select')
  )
    return;
  if (e.key === '/' || e.key === 'n' || e.key === 'N') {
    e.preventDefault();
    dispatch(e.key === '/' ? 'search' : 'new');
  }
});
openLedger();
