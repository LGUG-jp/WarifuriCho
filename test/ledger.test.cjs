const { test } = require('node:test');
const assert = require('node:assert/strict');
const { JSDOM, VirtualConsole } = require('jsdom');
const { IDBFactory, IDBObjectStore } = require('fake-indexeddb');
const { readFileSync } = require('node:fs');
const { createHash } = require('node:crypto');
const { join } = require('node:path');
const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');

const tick = () => new Promise((resolve) => setImmediate(resolve));
async function until(condition, msg) {
  for (let i = 0; i < 120; i++) {
    if (condition()) return;
    await tick();
  }
  assert.fail(msg);
}
async function start(t, idb = new IDBFactory(), nowFn = null) {
  const errors = [];
  let exported,
    lastDownload = '';
  const vc = new VirtualConsole();
  vc.on('jsdomError', (error) => errors.push(error.message));
  const instance = new JSDOM(html, {
    url: 'https://intranet.invalid/work/index.html',
    runScripts: 'dangerously',
    virtualConsole: vc,
    beforeParse(w) {
      w.indexedDB = idb;
      w.structuredClone = structuredClone;
      w.HTMLDialogElement.prototype.showModal = function () {
        this.open = true;
      };
      w.HTMLDialogElement.prototype.close = function () {
        this.open = false;
      };
      w.scrollTo = () => {};
      w.HTMLElement.prototype.scrollIntoView = () => {};
      w.URL.createObjectURL = (blob) => {
        exported = blob;
        return 'blob:test';
      };
      w.URL.revokeObjectURL = () => {};
      w.HTMLAnchorElement.prototype.click = function () {
        lastDownload = this.download || '';
      };
      if (nowFn) w.Date.now = () => nowFn();
    },
  });
  const w = instance.window,
    doc = w.document;
  const find = (selector) => doc.querySelector(selector);
  const required = (sel) => {
    const el = find(sel);
    assert.ok(el, sel + ' がありません');
    return el;
  };
  const byId = (id) => required('#' + id);
  const click = (action, id) =>
    required(
      (find('dialog[open]') ? 'dialog ' : '') +
        '[data-do="' +
        action +
        '"]' +
        (id == null ? '' : '[data-id="' + id + '"]'),
    ).click();
  const fill = (id, value) => {
    const el = byId(id);
    el.value = value;
    el.dispatchEvent(new w.Event('input', { bubbles: true }));
    el.dispatchEvent(new w.Event('change', { bubbles: true }));
  };
  const idle = () => until(() => !doc.body.hasAttribute('aria-busy'), '保存未完了');
  const submit = async () => {
    required('dialog [type=submit]').click();
    await idle();
  };
  const text = () => doc.body.textContent.split('"use strict"')[0];
  const view = () => byId('main').textContent;
  const file = async (content) => {
    const f = byId('importFile');
    Object.defineProperty(f, 'files', {
      configurable: true,
      value: [{ size: content.length, text: async () => content }],
    });
    f.dispatchEvent(new w.Event('change', { bubbles: true }));
    await tick();
  };
  t.after(() => {
    w.close();
    assert.deepEqual(errors, []);
  });
  await until(() => find('main h1') || errors.length, '初期表示が完了しません');
  assert.deepEqual(errors, []);
  const download = async () => {
    exported = null;
    click('settings');
    click('export');
    await idle();
    assert.ok(exported);
    const reader = new w.FileReader();
    const ready = new Promise((resolve, reject) => {
      reader.onload = () => resolve(JSON.parse(reader.result));
      reader.onerror = () => reject(reader.error);
    });
    reader.readAsText(exported);
    return ready;
  };
  const readExported = async () => {
    assert.ok(exported);
    const reader = new w.FileReader();
    const ready = new Promise((resolve, reject) => {
      reader.onload = () => resolve(JSON.parse(reader.result));
      reader.onerror = () => reject(reader.error);
    });
    reader.readAsText(exported);
    return ready;
  };
  return {
    click,
    fill,
    submit,
    text,
    view,
    byId,
    find,
    required,
    doc,
    w,
    idb,
    idle,
    file,
    download,
    readExported,
    lastDownload: () => lastDownload,
  };
}

test('単独HTMLのスクリプトはCSPと一致し、外部読み込みがない', () => {
  const script = html.split('<script>')[1].split('</script>')[0];
  const hash = createHash('sha256').update(script).digest('base64');
  assert.ok(html.includes("script-src 'sha256-" + hash + "'"));
  assert.ok(html.includes("connect-src 'none'"));
  assert.doesNotMatch(html, /<script[^>]+src=|<link[^>]+href="https?:|@import |fetch\(|XMLHttpRequest/i);
});

test('初期データは空。全画面にアクセスでき、ログインを求めない', async (t) => {
  const x = await start(t);
  for (const page of ['list', 'load', 'schedule', 'home']) {
    x.click('nav', page);
    assert.ok(x.find('h1'));
    assert.doesNotMatch(x.view(), /佐藤 美咲|高橋 課長|undefined/);
  }
  assert.equal(x.find('input[type=password]'), null);
  assert.match(x.view(), /職員を追加/);
  x.click('new');
  x.fill('title', '未割当の口頭依頼');
  await x.submit();
  assert.match(x.view(), /未割当の口頭依頼/);
  x.click('move');
  assert.ok(x.find('#dest option[value="@self"]'));
  x.click('addForMove');
  x.fill('inlineName', '甲さん');
  await x.submit();
  assert.match(x.view(), /甲さん/);
});

test('複数職員の登録・負荷の設定・同名検知・再起動・割当・異動', async (t) => {
  const x = await start(t);
  x.click('startStaff');
  x.fill('memberName0', '山田 花子');
  x.fill('memberCap0', '8');
  x.click('addmember');
  x.fill('memberName1', '山田　花子');
  await x.submit();
  assert.match(x.byId('error').textContent, /同名/);
  x.fill('memberName1', '山田 太郎');
  await x.submit();
  const y = await start(t, x.idb);
  assert.match(y.view(), /山田 花子/);
  assert.match(y.view(), /8点/);
  y.click('new');
  y.fill('title', '照会対応');
  y.click('pickowner');
  y.click('weight', '3');
  y.click('chooseDate', 'due:0');
  await y.submit();
  assert.match(y.view(), /照会対応/);
  assert.match(y.view(), /3 \/ 8点/);
  y.click('settings');
  y.click('team');
  const rows = y.doc.querySelectorAll('[data-do=archiveMember]');
  assert.ok(rows[0].disabled);
  assert.ok(!rows[1].disabled);
  rows[1].click();
  await y.submit();
  const z = await start(t, y.idb);
  assert.doesNotMatch(z.view(), /山田 太郎/);
  assert.match(z.view(), /照会対応/);
  z.click('settings');
  z.click('team');
  z.click('archiveMember', '1');
  await z.submit();
  assert.match(z.view(), /山田 太郎/);
});

test('依頼から直接職員を登録、入力文字をテキストとして扱い、取消も保存する', async (t) => {
  const x = await start(t);
  x.click('new');
  x.fill('title', '<b>予算案</b>');
  x.click('inlineMember');
  x.fill('inlineName', '試験者');
  x.click('chooseDate', 'due:0');
  await x.submit();
  assert.match(x.view(), /<b>予算案<.b>/);
  assert.match(x.view(), /試験者/);
  x.click('undo');
  await x.idle();
  const y = await start(t, x.idb);
  assert.doesNotMatch(y.view(), /試験者|予算案/);
});

test('サンプルの職員・日付・変更は本体に保存しない', async (t) => {
  const x = await start(t);
  x.click('new');
  x.fill('title', '実台帳の案件');
  await x.submit();
  x.click('settings');
  x.click('sample');
  assert.match(x.view(), /補正予算/);
  assert.doesNotMatch(x.view(), /実台帳の案件/);
  x.click('log', 't1');
  await x.submit();
  assert.doesNotMatch(x.view(), /補正予算/);
  x.click('endDemo');
  assert.match(x.view(), /実台帳の案件/);
  assert.doesNotMatch(x.view(), /補正予算/);
  const y = await start(t, x.idb);
  assert.match(y.view(), /実台帳の案件/);
  assert.doesNotMatch(y.view(), /補正予算/);
});

test('2タブ目の古い保存を拒否し、入力と先に保存した台帳を両方保持', async (t) => {
  const x = await start(t),
    y = await start(t, x.idb);
  x.click('new');
  x.fill('title', '先に確定した案件');
  await x.submit();
  y.click('new');
  y.fill('title', '後からの案件');
  await y.submit();
  assert.match(y.byId('error').textContent, /別のタブ/);
  assert.equal(y.byId('title').value, '後からの案件');
  const z = await start(t, x.idb);
  assert.match(z.view(), /先に確定/);
  assert.doesNotMatch(z.view(), /後からの案件/);
});

test('空の台帳の復元・キャンセル・壊れたファイルの拒否・復元前の退避・取消', async (t) => {
  const x = await start(t);
  x.click('new');
  x.fill('title', '復元前');
  await x.submit();
  const raw = JSON.stringify({
    v: 2,
    day: '2025-08-12',
    team: [],
    tasks: [],
    events: [],
    profile: { office: '会計課', label: '' },
  });
  x.click('settings');
  await x.file('{');
  assert.match(x.byId('error').textContent, /変更していません/);
  await x.file(raw);
  x.click('back');
  assert.match(x.view(), /復元前/);
  await x.file(raw);
  x.click('prebackup');
  await x.idle();
  x.click('restore');
  await x.idle();
  const y = await start(t, x.idb);
  assert.doesNotMatch(y.view(), /復元前/);
  assert.match(y.byId('top').textContent, /会計課/);
  x.click('undo');
  await x.idle();
  const z = await start(t, x.idb);
  assert.match(z.view(), /復元前/);
});

test('担当変更の見込み・決定・取消で双方の負荷を再集計', async (t) => {
  const x = await start(t);
  x.click('sample');
  x.click('nav', 'load');
  x.click('move', 't7');
  x.fill('dest', 'u4');
  assert.match(x.byId('forecast').textContent, /12点 → 9点/);
  assert.match(x.byId('forecast').textContent, /3点 → 6点/);
  await x.submit();
  const load = (id) => x.required('[data-do="staff"][data-id="' + id + '"] .pt').textContent;
  assert.match(load('u0'), /^9 /);
  assert.match(load('u4'), /^6 /);
  x.click('undo');
  await x.idle();
  assert.match(load('u0'), /^12 /);
  assert.match(load('u4'), /^3 /);
});

test('ホームの重複排除・声かけ日・差し戻し・回答待ち・検索・ボール別表示', async (t) => {
  const x = await start(t);
  x.click('sample');
  assert.deepEqual(
    [...x.doc.querySelectorAll('.metric-value .num')].map((el) => +el.textContent),
    [3, 3, 1, 18],
  );
  assert.equal(x.doc.querySelectorAll('.actionrow').length, 7);
  x.click('log', 't5');
  x.click('newstate', 'work');
  x.fill('memo', '重点施策を追記');
  await x.submit();
  assert.ok(!x.find('.actionrow [data-id=t5]'));
  x.click('day');
  x.click('simday', '1');
  await x.submit();
  x.click('tab', 'ask');
  x.click('detail', 't5');
  assert.match(x.byId('dialog').textContent, /重点施策を追記/);
  x.click('log', 't5');
  x.click('newstate', 'wait');
  await x.submit();
  assert.match(x.byId('error').textContent, /相手先/);
  x.fill('other', '産業振興課');
  await x.submit();
  assert.ok(!x.find('.actionrow [data-id=t5]'));
  x.click('nav', 'list');
  x.click('mode', 'board');
  x.fill('query', '産業　振興課');
  assert.equal(x.byId('resultCount').textContent, '1件');
  assert.ok(x.find('.lane.wait [data-id=t5]'));
  x.click('clear');
  x.fill('fstate', 'work');
  assert.ok(!x.find('.lane.wait [data-id=t5]'));
});

test('新しい依頼の確認日を自動提案し、期限が早まっても手動の指定を勝手に書き換えない', async (t) => {
  const x = await start(t);
  x.click('sample');
  x.click('new');
  x.fill('title', '次回確認のテスト');
  x.click('pickowner', 'u1');
  x.fill('due', '2026-06-22');
  assert.equal(x.byId('check').value, '2026-06-19');
  x.fill('check', '2026-06-21');
  x.fill('due', '2026-06-20');
  await x.submit();
  assert.equal(x.byId('check').value, '2026-06-21');
  assert.match(x.byId('error').textContent, /最終期限まで/);
  x.click('auto');
  await x.submit();
  x.click('day');
  x.click('simday', '3');
  await x.submit();
  x.click('tab', 'ask');
  assert.match(x.view(), /次回確認のテスト/);
});

test('完了と重要日程の確認を別々に記録。日程の編集と同時に確認済みにできる', async (t) => {
  const x = await start(t);
  x.click('sample');
  x.click('detail', 't2');
  x.click('addevent', 't2');
  x.fill('etitle', '委員長説明');
  await x.submit();
  x.click('log', 't2');
  await x.submit();
  x.click('nav', 'schedule');
  assert.match(x.view(), /委員長説明/);
  assert.match(x.view(), /6月議会の答弁案を決裁（完了）/);
  x.click('event', 'e0');
  x.fill('etitle', '一般質問の確認終了');
  x.click('eventdone', 'e0');
  await x.idle();
  assert.ok(!x.find('[data-do=event][data-id=e0]'));
  x.click('evset', 'done');
  assert.match(x.view(), /一般質問の確認終了/);
  x.click('eventdone', 'e0');
  await x.idle();
  x.click('evset', 'open');
  assert.match(x.view(), /一般質問の確認終了/);
});

test('異動した職員の完了案件は履歴を残し、未割当で再開', async (t) => {
  const x = await start(t);
  x.click('new');
  x.fill('title', '引継ぎの案件');
  x.click('inlineMember');
  x.fill('inlineName', '異動前 担当');
  x.click('chooseDate', 'due:0');
  await x.submit();
  x.click('log');
  x.click('newstate', 'done');
  await x.submit();
  x.click('settings');
  x.click('team');
  x.click('archiveMember', '0');
  await x.submit();
  x.click('nav', 'list');
  x.click('set', 'done');
  assert.match(x.view(), /異動前 担当/);
  x.click('detail');
  x.click('reopen');
  x.click('yes');
  await x.idle();
  assert.match(x.view(), /引継ぎの案件/);
  assert.match(x.view(), /未割当/);
  const data = await x.download();
  assert.equal(data.team[0].archived, true);
  assert.equal(data.tasks[0].owner, '');
  assert.match(data.tasks[0].history.at(-1).text, /異動前 担当/);
});

test('未割当の依頼を取り消しても重要日程は残り、元に戻すと関連も復元', async (t) => {
  const x = await start(t);
  x.click('new');
  x.fill('title', '仮の依頼');
  await x.submit();
  x.click('detail');
  x.click('addevent');
  x.fill('etitle', '庁議');
  await x.submit();
  x.click('detail');
  x.click('discardTask');
  x.click('yes');
  await x.idle();
  assert.match(x.view(), /庁議/);
  assert.doesNotMatch(x.view(), /仮の依頼/);
  x.click('undo');
  await x.idle();
  const data = await x.download();
  assert.equal(data.events[0].task, data.tasks[0].id);
});

test('書込失敗の後、開いたままのフォームから再試行して進捗メモが一度だけ保存される', async (t) => {
  const x = await start(t);
  x.click('new');
  x.fill('title', '保存のテスト');
  x.click('inlineMember');
  x.fill('inlineName', '職員A');
  x.click('chooseDate', 'due:0');
  await x.submit();
  x.click('log');
  x.click('newstate', 'me');
  x.fill('memo', '再試行後の確認');
  const failing = t.mock.method(IDBObjectStore.prototype, 'put', () => {
    throw new DOMException('容量不足', 'QuotaExceededError');
  });
  await x.submit();
  failing.mock.restore();
  assert.match(x.byId('error').textContent, /容量/);
  assert.equal(x.byId('memo').value, '再試行後の確認');
  await x.submit();
  const y = await start(t, x.idb);
  const data = await y.download();
  assert.equal(data.tasks[0].state, 'me');
  assert.equal(data.tasks[0].history.length, 2);
  assert.equal(data.tasks[0].history.at(-1).memo, '再試行後の確認');
});

test('JSONで台帳全体を別環境に移行。旧モックの形式も読み込め、参照切れを拒否する', async (t) => {
  const x = await start(t);
  x.click('new');
  x.fill('title', '移行する依頼');
  x.click('inlineMember');
  x.fill('inlineName', '登録職員');
  x.click('chooseDate', 'due:0');
  await x.submit();
  x.click('detail');
  x.click('addevent');
  x.fill('etitle', '幹部説明');
  await x.submit();
  x.click('log');
  x.fill('memo', '履歴のテスト');
  await x.submit();
  const data = await x.download();
  const y = await start(t);
  y.click('settings');
  await y.file(JSON.stringify(data));
  y.click('restore');
  await y.idle();
  assert.deepEqual(await y.download(), data);
  const legacy = structuredClone(data);
  legacy.v = 1;
  delete legacy.profile;
  delete legacy.team[0].avatar;
  delete legacy.team[0].archived;
  y.click('settings');
  await y.file(JSON.stringify(legacy));
  y.click('restore');
  await y.idle();
  assert.deepEqual(await y.download(), data);
  legacy.events[0].task = 'missing';
  y.click('settings');
  await y.file(JSON.stringify(legacy));
  assert.match(y.byId('error').textContent, /関連案件/);
  y.click('close');
  assert.deepEqual(await y.download(), data);
});

test('名簿が7人以上のときも担当者を選べ、同姓の区別と過負荷の表示ができる', async (t) => {
  const x = await start(t);
  x.click('startStaff');
  for (let i = 0; i < 7; i++) {
    if (i) x.click('addmember');
    x.fill('memberName' + i, '佐藤 職員' + i);
  }
  x.fill('memberCap6', '2');
  await x.submit();
  x.click('new');
  x.fill('title', '割り振り先の確認');
  assert.ok(x.find('#pickperson option[value="@self"]'));
  const opt = x.byId('pickperson').options[8];
  assert.match(opt.textContent, /佐藤 職員6/);
  x.fill('pickperson', opt.value);
  assert.match(x.byId('forecast').textContent, /高め/);
  await x.submit();
  const ledger = await x.download();
  assert.equal(ledger.tasks[0].owner, ledger.team[6].id);
});

test('日またぎ直後の確定・取消で当日を維持し、サンプルの任意基準日と取消も維持する', async (t) => {
  let now = Date.parse('2026-06-16T14:59:00Z'); // 2026-06-16 23:59 JST
  const x = await start(t, new IDBFactory(), () => now);
  x.click('new');
  x.fill('title', '日またぎテスト');
  x.click('inlineMember');
  x.fill('inlineName', '職員A');
  x.click('chooseDate', 'due:0');
  await x.submit();
  x.click('log');
  x.click('newstate', 'done');
  now = Date.parse('2026-06-16T15:01:00Z'); // 2026-06-17 00:01 JST
  await x.submit();
  const saved = await start(t, x.idb, () => now);
  const afterDone = await saved.download();
  assert.equal(afterDone.day, '2026-06-17');
  assert.equal(afterDone.tasks[0].closed, '2026-06-17');
  assert.equal(afterDone.tasks[0].history.at(-1).date, '2026-06-17');

  // 翌日の確定直後に元に戻しても保存日が前日に戻らない
  x.click('undo');
  await x.idle();
  const afterUndo = await x.download();
  assert.equal(afterUndo.day, '2026-06-17');
  assert.equal(afterUndo.tasks[0].state, 'work');

  // サンプルモードでは任意基準日と取消を維持する
  x.click('settings');
  x.click('sample');
  x.click('day');
  x.click('simday', '3');
  await x.submit();
  assert.match(x.view(), /2026年6月19日/);
  x.click('undo');
  await x.idle();
  assert.match(x.view(), /2026年6月16日/);
});

test('日またぎ中の相対日付ボタンと自動提案は当日基準になり、手動指定は保持される', async (t) => {
  let now = Date.parse('2026-06-16T14:59:00Z'); // 2026-06-16 23:59 JST
  const x = await start(t, new IDBFactory(), () => now);
  x.click('new');
  x.fill('title', '日またぎ相対日付');
  x.click('inlineMember');
  x.fill('inlineName', '職員B');
  // 00:01 JST (2026-06-17) に切り替わってから「今日」を押す
  now = Date.parse('2026-06-16T15:01:00Z');
  x.click('chooseDate', 'due:0');
  assert.equal(x.byId('due').value, '2026-06-17');
  assert.equal(x.byId('check').value, '2026-06-17');
  // 手動指定は期限を変えても勝手に書き換えない
  x.fill('due', '2026-06-22');
  x.fill('check', '2026-06-20');
  x.fill('due', '2026-06-24');
  assert.equal(x.byId('check').value, '2026-06-20');
  await x.submit();

  // フォロー記録ダイアログで翌日に「明日」を押すと翌日基準+1日になる
  now = Date.parse('2026-06-17T14:59:00Z'); // 2026-06-17 23:59 JST
  x.click('nav', 'list');
  x.click('detail');
  x.click('log');
  now = Date.parse('2026-06-17T15:01:00Z'); // 2026-06-18 00:01 JST
  x.click('chooseDate', 'check:1');
  assert.equal(x.byId('check').value, '2026-06-19');
});

test('モーダル内のボタン操作でエラー表示が消え、日程削除キャンセルで案件詳細へ戻れる', async (t) => {
  const x = await start(t);
  x.click('sample');
  x.click('log', 't5');
  x.click('newstate', 'wait');
  await x.submit();
  assert.equal(x.byId('error').hidden, false);
  x.click('newstate', 'done');
  assert.equal(x.byId('error').hidden, true);
  assert.equal(x.byId('dialog').dataset.dirty, 'yes');
  x.click('close');

  x.click('detail', 't2');
  x.click('event', 'e0');
  x.click('deleteevent', 'e0');
  x.click('back');
  assert.match(x.byId('modtitle').textContent, /重要日程の詳細・編集/);
  x.click('back');
  assert.match(x.byId('modtitle').textContent, /案件詳細/);
});

test('依頼編集の未割当切替で状態が保持され、職員管理の目安点空欄が0に書き換わらない', async (t) => {
  const x = await start(t);
  x.click('sample');
  x.click('detail', 't4');
  x.click('edit', 't4');
  assert.equal(x.byId('state').value, 'wait');
  x.click('pickowner', '');
  assert.equal(x.byId('state').value, 'none');
  x.click('pickowner', 'u3');
  assert.equal(x.byId('state').value, 'wait');
  x.click('close');

  x.click('settings');
  x.click('team');
  x.fill('memberCap0', '');
  x.click('addmember');
  assert.equal(x.byId('memberCap0').value, '');
});

test('ボール別表示の3条件とfocus-visible肯定検査・コントラスト比4.5以上を満たす', async (t) => {
  const x = await start(t);
  x.click('sample');
  x.click('nav', 'list');
  x.click('mode', 'board');
  const workMark = x.required('.lane.work .casebtn .mark').textContent;
  assert.ok(!workMark.startsWith('　'), '先頭に不要な全角スペースがあります: ' + workMark);
  assert.match(workMark, /^次回確認 /);
  const waitMark = x.required('.lane.wait .casebtn .mark').textContent;
  assert.match(waitMark, /^教育総務課　次回確認 /);
  assert.equal(x.find('.lane.me .casebtn .mark'), null);

  assert.doesNotMatch(html, /outline:\s*none\s*!important/i);
  assert.match(
    html,
    /input:focus-visible,[\s\S]*?select:focus-visible,[\s\S]*?textarea:focus-visible[^{]*\{[^}]*outline:\s*3px\s+solid/i,
  );
  const lum = (hex) => {
    const [r, g, b] = [1, 3, 5]
      .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
      .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const ratio = (a, b) => {
    const l1 = Math.max(lum(a), lum(b)),
      l2 = Math.min(lum(a), lum(b));
    return (l1 + 0.05) / (l2 + 0.05);
  };
  const paper = html.match(/--paper:\s*(#[0-9a-f]{6})/i)[1];
  const muted = html.match(/--muted:\s*(#[0-9a-f]{6})/i)[1];
  const placeholder = html.match(/input::placeholder,[\s\S]*?color:\s*(#[0-9a-f]{6})/i)[1];
  assert.ok(ratio(muted, paper) >= 4.5, '--muted on --paper が 4.5 未満');
  assert.ok(ratio(placeholder, '#ffffff') >= 4.5, 'placeholder on #fff が 4.5 未満');
});

test('起動時の整合性エラー画面から保存済み原本を改変せずJSON退避でき、日付修正後に復元できる', async (t) => {
  const originalData = {
    v: 2,
    day: '2099-01-01',
    profile: { office: '退避テスト課', label: '' },
    team: [],
    tasks: [
      {
        id: 't1',
        title: '未来日付の案件',
        owner: '',
        w: 2,
        state: 'none',
        due: '',
        check: '',
        kind: '一般',
        note: '',
        asked: '2099-01-01',
        other: '',
        closed: '',
        history: [{ date: '2099-01-01', text: '未割当で登録', memo: '' }],
      },
    ],
    events: [],
  };
  const idb = new IDBFactory();
  await new Promise((resolve, reject) => {
    const req = idb.open('warifuricho-ledger', 1);
    req.onupgradeneeded = () => req.result.createObjectStore('ledgers');
    req.onsuccess = () => {
      const db = req.result;
      const tx = db.transaction('ledgers', 'readwrite');
      tx.objectStore('ledgers').put({ revision: 'rev1', data: structuredClone(originalData) }, '/work/');
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onabort = () => reject(tx.error);
    };
    req.onerror = () => reject(req.error);
  });
  const x = await start(t, idb, () => Date.parse('2026-12-29T00:00:00Z'));
  assert.match(x.view(), /台帳を開けませんでした/);
  x.click('rescue');
  const rescued = await x.readExported();
  assert.deepEqual(rescued, originalData);
  assert.equal(x.byId('rescueNote').hidden, false);

  // 端末日付を修正した別環境で退避JSONがそのまま復元できる
  const y = await start(t, new IDBFactory(), () => Date.parse('2099-01-01T00:00:00Z'));
  y.click('settings');
  await y.file(JSON.stringify(rescued));
  y.click('restore');
  await y.idle();
  assert.match(y.view(), /未来日付の案件/);
  assert.deepEqual(await y.download(), {
    ...originalData, v: 3,
    profile: { ...originalData.profile, cap: 10 },
    tasks: originalData.tasks.map((a) => ({ ...a, plan: '' })),
  });
});

test('大量完了案件は100件ずつ段階表示され、重要日程の関連案件は未完了と紐づき済み完了案件に絞られる', async (t) => {
  const team = [
    { id: 'u1', name: '佐藤 健', cap: 10, avatar: 0, archived: false },
    { id: 'u2', name: '鈴木 花', cap: 10, avatar: 1, archived: false },
  ];
  const tasks = [];
  for (let i = 0; i < 5; i++) {
    tasks.push({
      id: 'o' + i,
      owner: 'u1',
      w: 2,
      title: '進行中案件 ' + (i + 1),
      state: 'work',
      asked: '2026-06-01',
      due: '2026-06-20',
      check: '2026-06-18',
      other: '',
      kind: '一般',
      note: '',
      closed: '',
      history: [{ date: '2026-06-01', text: '登録', memo: '' }],
    });
  }
  for (let i = 0; i < 120; i++) {
    tasks.push({
      id: 'd' + i,
      owner: 'u2',
      w: 1,
      title: '完了案件 ' + (i + 1),
      state: 'done',
      asked: '2026-05-01',
      due: '2026-05-20',
      check: '',
      other: '',
      kind: '一般',
      note: '',
      closed: '2026-05-15',
      history: [{ date: '2026-05-15', text: '完了', memo: '' }],
    });
  }
  const events = [
    { id: 'e1', title: '完了案件の決裁', date: '2026-06-25', kind: '決裁', task: 'd0', done: false },
  ];
  const idb = new IDBFactory();
  await new Promise((resolve, reject) => {
    const req = idb.open('warifuricho-ledger', 1);
    req.onupgradeneeded = () => req.result.createObjectStore('ledgers');
    req.onsuccess = () => {
      const db = req.result;
      const tx = db.transaction('ledgers', 'readwrite');
      tx.objectStore('ledgers').put(
        {
          revision: 'rev1',
          data: { v: 2, day: '2026-06-16', profile: { office: '総務課', label: '課長' }, team, tasks, events },
        },
        '/work/',
      );
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onabort = () => reject(tx.error);
    };
    req.onerror = () => reject(req.error);
  });
  const x = await start(t, idb, () => Date.parse('2026-06-16T03:00:00Z'));
  x.click('nav', 'list');
  x.click('set', 'done');
  assert.equal(x.byId('resultCount').textContent, '120件');
  assert.equal(x.doc.querySelectorAll('#records .colrow:not(.legend)').length, 100);
  assert.match(x.required('.morebar').textContent, /さらに20件表示/);
  x.click('morecases');
  const rowsAfterMore = x.doc.querySelectorAll('#records .colrow:not(.legend)');
  assert.equal(rowsAfterMore.length, 120);
  assert.equal(x.find('.morebar'), null);
  // P2-1: さらに表示後に追加された最初の案件行（index 100）へフォーカスが移る
  assert.equal(x.doc.activeElement, rowsAfterMore[100]);

  // P3-2: ホーム経由（search / metric）で一覧へ戻ると listLimit が 100 にリセットされる
  x.click('nav', 'home');
  x.click('search');
  x.click('set', 'done');
  assert.equal(x.doc.querySelectorAll('#records .colrow:not(.legend)').length, 100);

  // P2-2: 重要日程追加では初期は未完了案件のみ（なし + 5件 = 6件）だが、完了案件を展開して紐付け・保存できる
  x.click('nav', 'schedule');
  x.click('addevent');
  assert.equal(x.doc.querySelectorAll('#etask option').length, 6);
  x.click('showDoneTasks');
  assert.equal(x.doc.querySelectorAll('#etask option').length, 126);
  assert.equal(x.doc.activeElement, x.byId('etask'));
  x.fill('etitle', '完了案件Bへの新規日程');
  x.fill('etask', 'd1');
  await x.submit();
  assert.match(x.view(), /完了案件Bへの新規日程/);
  assert.match(x.view(), /完了案件 2（完了）/);

  // P2-2: 完了案件A（d0）に紐づいた既存日程を編集する場合、初期は未完了+A（7件）で、展開して別の完了案件B（d2）へ変更・保存できる
  x.click('event', 'e1');
  assert.equal(x.doc.querySelectorAll('#etask option').length, 7);
  assert.equal(x.byId('etask').value, 'd0');
  x.click('showDoneTasks');
  assert.equal(x.doc.querySelectorAll('#etask option').length, 126);
  assert.equal(x.byId('etask').value, 'd0');
  x.fill('etask', 'd2');
  await x.submit();
  assert.match(x.view(), /完了案件 3（完了）/);
});

test('職員1名時に負荷画面から担当変更をキャンセルすると案件詳細へ遷移せずモーダルを閉じる', async (t) => {
  const x = await start(t);
  x.click('startStaff');
  x.fill('memberName0', '田中 太郎');
  await x.submit();

  // 担当変更では、自分で引き取るか新規職員を追加できる。
  x.click('nav', 'load');
  x.click('newfor');
  x.fill('title', '単独担当の案件');
  await x.submit();

  // 負荷画面から「担当変更」→ 職員追加 → キャンセルで閉じる
  x.click('move');
  assert.ok(x.find('dialog[open]'));
  assert.ok(x.find('#dest option[value="@self"]'));
  x.click('addForMove');
  assert.match(x.find('dialog h2').textContent, /案件を編集/);
  assert.equal(x.byId('inlineField').hidden, false);
  x.click('back');
  assert.equal(x.find('dialog[open]'), null);

  // 案件詳細から「担当変更」→ 職員追加 → キャンセルで案件詳細へ戻る
  x.click('detail');
  assert.ok(x.find('dialog.sheet[open]'));
  x.click('move');
  assert.equal(x.find('dialog.sheet[open]'), null);
  assert.ok(x.find('#dest option[value="@self"]'));
  x.click('addForMove');
  assert.match(x.find('dialog h2').textContent, /案件を編集/);
  assert.equal(x.byId('inlineField').hidden, false);
  x.click('back');
  assert.ok(x.find('dialog.sheet[open]'));
});

test('日またぎ後に設定モーダルからのバックアップ日付とフォーム既定日が当日になる', async (t) => {
  let now = Date.parse('2026-06-16T14:50:00Z'); // JST 2026-06-16 23:50
  const x = await start(t, new IDBFactory(), () => now);
  x.click('new');
  x.fill('title', '前日登録の案件');
  await x.submit();

  // 設定モーダルを開いたまま日またぎ（JST 2026-06-17 00:05）
  x.click('settings');
  now = Date.parse('2026-06-16T15:05:00Z');
  x.click('export');
  await x.idle();
  assert.match(x.lastDownload(), /^わりふり帳_2026-06-17_/);
  assert.equal(x.w.localStorage.getItem('warifuricho:backup:/work/'), '2026-06-17');

  // 案件詳細を開いたまま日またぎしても、重要日程追加の日付初期値が当日になる
  let now2 = Date.parse('2026-06-16T14:50:00Z');
  const y = await start(t, new IDBFactory(), () => now2);
  y.click('new');
  y.fill('title', '日程テスト案件');
  await y.submit();
  y.click('detail');
  now2 = Date.parse('2026-06-16T15:05:00Z');
  y.click('addevent');
  assert.equal(y.byId('edate').value, '2026-06-17');
  y.click('back');
  y.click('close');

  // ショートカットキー N（dispatchを経由しない経路）でも新規依頼の依頼日が当日になる
  let now3 = Date.parse('2026-06-16T14:50:00Z');
  const z = await start(t, new IDBFactory(), () => now3);
  now3 = Date.parse('2026-06-16T15:05:00Z');
  z.doc.body.dispatchEvent(new z.w.KeyboardEvent('keydown', { key: 'n', bubbles: true }));
  assert.equal(z.byId('asked').value, '2026-06-17');
});

test('古いタブからのバックアップは世代不一致を検知して拒否し、バックアップ日も更新しない', async (t) => {
  const idb = new IDBFactory();
  const a = await start(t, idb, () => Date.parse('2026-06-16T03:00:00Z'));
  const b = await start(t, idb, () => Date.parse('2026-06-16T03:00:00Z'));
  a.click('new');
  a.fill('title', '先に確定した架空案件');
  await a.submit();

  // タブBは再読み込みせずバックアップを実行 → 拒否される
  b.click('settings');
  b.click('export');
  await b.idle();
  assert.equal(b.lastDownload(), '');
  assert.match(b.byId('error').textContent, /別のタブで台帳が更新されています/);
  assert.equal(b.w.localStorage.getItem('warifuricho:backup:/work/'), null);
});

test('重要日程の削除確認をキャンセルしても編集中の4項目・完了案件展開・dirty・戻り先を保持する', async (t) => {
  const x = await start(t, new IDBFactory(), () => Date.parse('2026-06-16T03:00:00Z'));
  x.click('startStaff');
  x.fill('memberName0', '佐藤 健');
  await x.submit();
  x.click('nav', 'load');
  x.click('newfor');
  x.fill('title', '進行中案件A');
  await x.submit();
  x.click('new');
  x.fill('title', '完了させる案件B');
  x.required('dialog [data-do="pickowner"]:not([data-id=""])').click();
  await x.submit();
  // 案件Bを完了にする
  x.click('nav', 'list');
  const rows = [...x.doc.querySelectorAll('#records .colrow:not(.legend)')];
  rows.find((r) => r.textContent.includes('完了させる案件B')).click();
  x.click('log');
  x.click('newstate', 'done');
  await x.submit();

  // 進行中案件Aの詳細から重要日程を追加
  x.click('nav', 'list');
  x.required('#records .colrow:not(.legend)').click();
  x.click('addevent');
  x.fill('etitle', '元の重要日程');
  x.fill('edate', '2026-06-20');
  await x.submit();

  // 案件詳細から日程を開き、4項目を変更＋完了案件を展開して、削除→キャンセル
  x.click('detail');
  x.click('event');
  x.click('showDoneTasks');
  x.fill('etitle', '編集後の日程名');
  x.fill('edate', '2026-06-30');
  x.fill('ekind', 'その他');
  x.fill('etask', '');
  assert.equal(x.byId('dialog').dataset.dirty, 'yes');
  x.click('deleteevent');
  assert.equal(x.byId('dialog').dataset.dirty, 'yes');
  const leaveEv = new x.w.Event('beforeunload', { cancelable: true });
  x.w.dispatchEvent(leaveEv);
  assert.equal(leaveEv.defaultPrevented, true);
  x.click('back');

  assert.equal(x.byId('etitle').value, '編集後の日程名');
  assert.equal(x.byId('edate').value, '2026-06-30');
  assert.equal(x.byId('ekind').value, 'その他');
  assert.equal(x.byId('etask').value, '');
  assert.equal(x.find('[data-do="showDoneTasks"]'), null);
  assert.equal(x.byId('dialog').dataset.dirty, 'yes');
  // 次のキャンセルで元の案件詳細へ戻る
  x.click('back');
  assert.ok(x.find('dialog.sheet[open]'));
});

test('復元用JSONを続けて選択しても最新の選択だけが有効になり、古い遅延結果や失敗を無視する', async (t) => {
  const x = await start(t);
  const makeJson = (office) =>
    JSON.stringify({ v: 2, day: '2026-06-16', profile: { office, label: '' }, team: [], tasks: [], events: [] });
  const selectDeferred = (name, size = 100) => {
    let resolve, reject;
    const promise = new Promise((res, rej) => {
      resolve = res;
      reject = rej;
    });
    const f = x.byId('importFile');
    Object.defineProperty(f, 'files', {
      configurable: true,
      value: [{ name, size, text: () => promise }],
    });
    f.dispatchEvent(new x.w.Event('change', { bubbles: true }));
    return { resolve, reject };
  };

  // パターン1: A→Bの順で選択し、Aが先・Bが後に完了してもBだけがプレビュー・復元される
  x.click('settings');
  const a = selectDeferred('a.json');
  const b = selectDeferred('b.json');
  a.resolve(makeJson('古いファイルA課'));
  await tick();
  assert.doesNotMatch(x.byId('dialog').textContent, /古いファイルA課/);
  b.resolve(makeJson('最新ファイルB課'));
  await tick();
  assert.match(x.byId('dialog').textContent, /最新ファイルB課/);

  // パターン2: キャンセルして設定へ戻り、C→D選択→D成功・C失敗でもDが維持される
  x.click('back');
  const c = selectDeferred('c.json');
  const d = selectDeferred('d.json');
  d.resolve(makeJson('最新ファイルD課'));
  await tick();
  assert.match(x.byId('dialog').textContent, /最新ファイルD課/);
  c.reject(new Error('read error'));
  await tick();
  assert.match(x.byId('dialog').textContent, /最新ファイルD課/);
  assert.equal(x.byId('error').hidden, true);

  // パターン3: F→G選択でGが失敗しても古い読み込み中表示が残らず固定説明に戻る
  x.click('back');
  const f = selectDeferred('f.json');
  const g = selectDeferred('g.json');
  g.reject(new Error('broken'));
  await tick();
  assert.equal(
    x.required('dialog [data-do="import"] small').textContent,
    '件数を確認して、今の台帳を置き換えます',
  );
  f.resolve(makeJson('古いF課'));
  await tick();
  assert.doesNotMatch(x.byId('dialog').textContent, /古いF課/);

  // パターン4: 読み込み中にダイアログを閉じると遅延完了しても画面を変更しない
  const e = selectDeferred('e.json');
  x.click('close');
  e.resolve(makeJson('閉じた後のE課'));
  await tick();
  assert.equal(x.find('dialog[open]'), null);
});

test('7名以上の担当者セレクト変更やナビ・絞り込み再描画でもフォーカスがBODYに落ちない', async (t) => {
  const x = await start(t);
  x.click('startStaff');
  for (let i = 0; i < 7; i++) {
    if (i) x.click('addmember');
    x.fill('memberName' + i, '職員 ' + (i + 1));
  }
  await x.submit();

  // 7名以上の依頼登録で #pickperson を変更してもフォーカスが維持される
  x.click('new');
  const sel = x.byId('pickperson');
  sel.focus();
  assert.equal(x.doc.activeElement, sel);
  x.fill('pickperson', sel.options[2].value);
  assert.equal(x.doc.activeElement, x.byId('pickperson'));
  assert.equal(x.doc.activeElement.isConnected, true);
  x.click('close');

  // ナビボタンにフォーカスして画面遷移してもフォーカスが維持される
  const listNav = x.required('.nav [data-do="nav"][data-id="list"]');
  listNav.focus();
  listNav.click();
  assert.equal(x.doc.activeElement, x.required('.nav [data-do="nav"][data-id="list"]'));

  // 同一コマンドを持つブランドボタンではなく、操作したメインナビのホームボタンへ復帰する
  const homeNav = x.required('.nav [data-do="nav"][data-id="home"]');
  homeNav.focus();
  homeNav.click();
  assert.equal(x.doc.activeElement, x.required('.nav [data-do="nav"][data-id="home"]'));
  listNav.focus();
  x.required('.nav [data-do="nav"][data-id="list"]').click();

  // 絞り込みチップにフォーカスして再描画してもフォーカスが維持される
  const doneChip = x.required('[data-do="set"][data-id="done"]');
  doneChip.focus();
  doneChip.click();
  assert.equal(x.doc.activeElement, x.required('[data-do="set"][data-id="done"]'));
});

test('年をまたぐ期限変更と次回確認日は対応履歴に年を含めて記録される', async (t) => {
  const x = await start(t, new IDBFactory(), () => Date.parse('2026-12-29T03:00:00Z'));
  x.click('startStaff');
  x.fill('memberName0', '高橋 一郎');
  await x.submit();

  x.click('new');
  x.fill('title', '複数年の計画案件');
  x.fill('due', '2027-12-29');
  await x.submit();

  // 2027-12-29 -> 2028-12-29
  x.click('detail');
  x.click('edit');
  x.fill('due', '2028-12-29');
  await x.submit();
  x.click('detail');
  assert.match(x.byId('dialog').textContent, /最終期限　2027\/12\/29 → 2028\/12\/29/);

  // 2028-12-29 -> 未定 -> 2027-12-29 + 担当者割当で年またぎ次回確認日
  x.click('edit');
  x.fill('due', '');
  await x.submit();
  x.click('detail');
  assert.match(x.byId('dialog').textContent, /最終期限　2028\/12\/29 → 未定/);

  x.click('edit');
  x.fill('due', '2027-12-29');
  const staffBtn = x.required('dialog [data-do="pickowner"]:not([data-id=""])');
  staffBtn.click();
  x.fill('check', '2027-01-04');
  await x.submit();
  x.click('detail');
  assert.match(x.byId('dialog').textContent, /最終期限　未定 → 2027\/12\/29/);
  assert.match(x.byId('dialog').textContent, /次回確認　2027\/1\/4（月）/);
});

test('日またぎ中に開いた進捗記録の自動提案は確定前に新基準で更新通知され、手動指定は保持される', async (t) => {
  let now = Date.parse('2026-06-16T14:59:00Z'); // JST 2026-06-16 (火) 23:59
  const x = await start(t, new IDBFactory(), () => now);
  x.click('startStaff');
  x.fill('memberName0', '中村 花子');
  await x.submit();

  x.click('nav', 'load');
  x.click('newfor');
  x.fill('title', '日またぎ自動提案案件');
  await x.submit();

  // 6/16 23:59 に進捗記録を開く（自動提案は 6/17）
  x.click('detail');
  x.click('log');
  assert.equal(x.byId('check').value, '2026-06-17');

  // 入力に触れず 6/17 00:01 JST になって「記録する」を押す → 確定前に 6/18 へ更新通知
  now = Date.parse('2026-06-16T15:01:00Z');
  x.required('dialog [type=submit]').click();
  assert.equal(x.byId('check').value, '2026-06-18');
  assert.match(x.byId('error').textContent, /日付が変わったため/);
  assert.ok(x.find('dialog[open]'));

  // 確認後にもう一度押すと確定され、今日の声かけ対象（0件）に残らない
  await x.submit();
  x.click('nav', 'home');
  assert.match(x.required('.metric.ask').textContent, /0件/);

  // 手動指定していた場合は日またぎ後も上書きせずそのまま保存される
  x.click('nav', 'list');
  x.required('#records .colrow:not(.legend)').click();
  x.click('log');
  x.fill('check', '2026-06-22');
  now = Date.parse('2026-06-17T15:01:00Z'); // JST 2026-06-18 00:01
  await x.submit();
  x.click('detail');
  assert.match(x.byId('dialog').textContent, /2026年6月22日/);
});

test('自分は名簿なしで担当できる。今日の選択・目安点・完了と再開が保存される', async (t) => {
  const x = await start(t);
  x.click('scope', 'mine');
  x.click('new');
  assert.ok(x.byId('checkArea').hidden);
  assert.equal(x.byId('state').value, 'self');
  assert.ok(x.byId('planToday').checked);
  x.fill('title', '自分の資料作成');
  x.click('weight', '3');
  await x.submit();
  assert.equal(x.find('.metric.ask .num').textContent, '0');
  assert.equal(x.find('.metric.me .num').textContent, '0');
  assert.match(x.byId('actions').textContent, /自分の資料作成/);
  x.click('profile');
  x.fill('manager', '高橋 課長');
  x.fill('managerCap', '5');
  await x.submit();
  assert.match(x.view(), /3 \/ 5点/);
  const data = await x.download();
  assert.equal(data.team.length, 0);
  assert.equal(data.tasks[0].owner, '@self');
  assert.equal(data.tasks[0].plan, data.day);
  assert.equal(data.tasks[0].check, '');
  assert.doesNotMatch(data.tasks[0].history[0].text, /さんに依頼/);
  const y = await start(t, x.idb);
  y.click('log');
  assert.equal(y.find('[data-do=newstate][data-id=me]'), null);
  y.click('newstate', 'done');
  await y.submit();
  y.click('nav', 'list');
  y.click('set', 'done');
  y.fill('fowner', '@self');
  y.click('detail');
  y.click('reopen');
  await y.idle();
  const after = await y.download();
  assert.equal(after.tasks[0].state, 'self');
  assert.equal(after.tasks[0].check, '');
  assert.equal(after.tasks[0].plan, after.day);
  assert.equal(after.profile.cap, 5);
});

test('自分の担当に絞っても集計は課全体。今日やるを変えても期限・負荷は変わらない', async (t) => {
  const x = await start(t);
  x.click('sample');
  const summary = () =>
    [...x.doc.querySelectorAll('.metric-value .num, .board-load .pt')].map((n) => n.textContent);
  const all = summary();
  x.click('scope', 'mine');
  assert.equal(x.doc.querySelectorAll('.actionrow').length, 1);
  assert.ok(!x.find('.actionrow [data-id=t1]'));
  assert.deepEqual(summary(), all);
  x.click('tab', 'later');
  x.click('plan', 't20');
  assert.deepEqual(summary(), all);
  x.click('tab', 'mine');
  assert.equal(x.doc.querySelectorAll('.actionrow').length, 2);
  x.click('detail', 't20');
  x.click('plan');
  assert.equal(x.doc.querySelectorAll('.actionrow').length, 1);
  x.click('metric', 'me');
  assert.ok(x.find('.actionrow [data-id=t1]'));
  assert.equal(x.required('[data-do=scope][data-id=all]').getAttribute('aria-pressed'), 'true');
  x.click('nav', 'list');
  x.fill('fowner', '@self');
  x.click('mode', 'board');
  assert.equal(x.doc.querySelectorAll('.lane.self .casebtn').length, 2);
  assert.equal(x.byId('resultCount').textContent, '2件');
});

test('自分と職員間の担当変更で確認日と作業を切り替え、関連日程と履歴を引き継ぐ', async (t) => {
  const x = await start(t);
  x.click('sample');
  x.click('detail', 't2');
  x.click('move');
  x.fill('dest', '@self');
  assert.ok(x.byId('checkArea').hidden);
  await x.submit();
  assert.equal(x.find('.metric.me .num').textContent, '2');
  x.click('scope', 'mine');
  x.click('detail', 't2');
  assert.match(x.byId('dialog').textContent, /一般質問の答弁案/);
  assert.match(x.byId('dialog').textContent, /鈴木 健太 → 自分/);
  x.click('move');
  x.fill('dest', 'u1');
  assert.ok(!x.byId('checkArea').hidden);
  assert.equal(x.byId('check').value, '2026-06-16');
  await x.submit();
  assert.ok(!x.find('.actionrow [data-id=t2]'));
  x.click('metric', 'ask');
  x.click('detail', 't2');
  assert.match(x.byId('dialog').textContent, /自分 → 鈴木 健太/);
  assert.match(x.byId('dialog').textContent, /一般質問の答弁案/);
  x.click('close');
  x.click('detail', 't4');
  x.click('move');
  x.fill('dest', '@self');
  await x.submit();
  x.click('scope', 'mine');
  x.click('log', 't4');
  assert.equal(x.byId('other').value, '教育総務課');
  x.click('newstate', 'self');
  await x.submit();
  assert.ok(x.find('.actionrow [data-id=t4]'));
  assert.equal(x.find('.metric.ask .num').textContent, '3');
});

test('今日やるは日本時間の当日だけ。期限当日・超過は選択と無関係に残り、取消後も期限は変わらない', async (t) => {
  let now = Date.parse('2026-06-16T14:59:00Z');
  const x = await start(t, new IDBFactory(), () => now);
  x.click('scope', 'mine');
  x.doc.body.dispatchEvent(new x.w.KeyboardEvent('keydown', { key: 'n', bubbles: true }));
  x.fill('title', '今日だけ選んだ作業');
  await x.submit();
  x.click('new');
  x.fill('title', '明日が期限の作業');
  x.click('chooseDate', 'due:1');
  x.byId('planToday').click();
  await x.submit();
  assert.match(x.byId('actions').textContent, /明日が期限/);
  x.click('tab', 'mine');
  assert.doesNotMatch(x.byId('actions').textContent, /明日が期限/);
  x.click('detail');
  now += 120000;
  x.click('plan');
  assert.match(x.byId('error').textContent, /日付が変わり/);
  x.click('close');
  assert.match(x.byId('actions').textContent, /本日期限/);
  assert.doesNotMatch(x.byId('actions').textContent, /今日だけ選んだ/);
  x.click('detail');
  assert.equal(x.find('dialog [data-do=plan]'), null);
  x.click('close');
  x.click('tab', 'later');
  x.click('plan');
  await x.idle();
  x.click('undo');
  await x.idle();
  assert.match(x.byId('actions').textContent, /今日だけ選んだ/);
  now += 86400000;
  x.w.dispatchEvent(new x.w.Event('focus'));
  x.click('tab', 'mine');
  assert.match(x.byId('actions').textContent, /1日超過/);
  assert.equal(x.find('.metric.ask .num').textContent, '0');
  assert.equal((await x.download()).tasks[0].due, '2026-06-17');
});

test('編集中に日をまたいだら「今日やる」を再確認し、入力済みの変更を保持する', async (t) => {
  let now = Date.parse('2026-06-16T14:59:00Z');
  const x = await start(t, new IDBFactory(), () => now);
  x.click('scope', 'mine');
  x.click('new');
  x.fill('title', '予定を確認');
  await x.submit();
  x.click('detail');
  x.click('edit');
  x.fill('note', '会議前に日程を確認する');
  now += 120000;
  await x.submit();
  assert.match(x.byId('error').textContent, /日付が変わり.*今日やる/);
  assert.equal(x.byId('note').value, '会議前に日程を確認する');
  x.byId('planToday').click();
  await x.submit();
  assert.equal(x.find('.actionrow'), null);
  x.click('tab', 'later');
  assert.match(x.byId('actions').textContent, /予定を確認/);
  assert.equal((await x.download()).tasks[0].note, '会議前に日程を確認する');
});

test('旧版の名簿の表示名では本人を推測しない。本人の目安・今日やるの復元と不正な組み合わせの拒否', async (t) => {
  const x = await start(t);
  x.click('profile');
  x.fill('manager', '高橋');
  x.fill('managerCap', '0');
  await x.submit();
  assert.match(x.byId('error').textContent, /目安点/);
  x.fill('managerCap', '8');
  await x.submit();
  x.click('new');
  x.fill('title', '管理職の持ち分');
  x.click('pickowner', '@self');
  await x.submit();
  const data = await x.download();
  assert.equal(data.v, 3);
  const y = await start(t);
  y.click('settings');
  await y.file(JSON.stringify(data));
  y.click('restore');
  await y.idle();
  assert.deepEqual(await y.download(), data);
  y.click('settings');
  for (const bad of [
    { state: 'me', plan: '' },
    { owner: 'removed' },
    { plan: '9999-01-01' },
    { check: data.day },
  ]) {
    await y.file(JSON.stringify({ ...data, tasks: [{ ...data.tasks[0], ...bad }] }));
    assert.match(y.byId('error').textContent, /変更していません/);
    assert.equal(y.find('[data-do=restore]'), null);
  }
  y.click('close');
  assert.deepEqual(await y.download(), data);

  const old = {
    ...data,
    v: 2,
    profile: { office: '', label: '高橋' },
    team: [
      { id: 'self', name: '高橋', avatar: -1, cap: 10, archived: false },
      { id: 'legacy', name: '自分', avatar: -1, cap: 10, archived: false },
    ],
    tasks: [{ ...data.tasks[0], owner: 'self', state: 'work', check: data.day }],
  };
  delete old.tasks[0].plan;
  y.click('settings');
  await y.file(JSON.stringify(old));
  y.click('restore');
  await y.idle();
  assert.equal(y.find('.metric.ask .num').textContent, '1');
  y.click('scope', 'mine');
  assert.equal(y.find('.actionrow'), null);
  const migrated = await y.download();
  assert.equal(migrated.tasks[0].owner, 'self');
  assert.equal(migrated.tasks[0].plan, '');
  assert.equal(migrated.profile.cap, 10);
  assert.equal(migrated.team[1].name, '自分');
  y.click('new');
  assert.match(y.find('[data-do=pickowner][data-id=legacy]').textContent, /自分（職員）/);
  assert.doesNotMatch(y.find('[data-do=pickowner][data-id="@self"]').textContent, /職員/);
});

test('自分の作業・回答待ち・職員への依頼・未割当を編集で切り替え、不要な入力を残さない', async (t) => {
  const x = await start(t);
  x.click('sample');
  x.click('detail', 't1');
  x.click('edit');
  x.click('pickowner', '@self');
  assert.equal(x.byId('state').value, 'self');
  x.click('pickowner', 'u0');
  assert.equal(x.byId('state').value, 'me');
  x.click('pickowner', '@self');
  x.fill('state', 'wait');
  x.fill('other', '財政課');
  x.fill('check', '2026-06-16');
  await x.submit();
  x.click('scope', 'mine');
  x.click('detail', 't1');
  assert.match(x.byId('dialog').textContent, /財政課/);
  x.click('edit');
  x.fill('state', 'self');
  assert.ok(x.byId('checkArea').hidden && x.byId('otherArea').hidden);
  await x.submit();
  x.click('detail', 't1');
  assert.doesNotMatch(x.required('dialog .facts').textContent, /次回確認日|回答待ち/);
  x.click('edit');
  x.click('pickowner', 'u2');
  assert.equal(x.byId('state').value, 'work');
  assert.equal(x.byId('check').value, '2026-06-16');
  x.click('pickowner', '');
  await x.submit();
  x.click('scope', 'all');
  x.click('tab', 'none');
  x.click('move', 't1');
  x.fill('dest', '@self');
  await x.submit();
  x.click('scope', 'mine');
  assert.ok(x.find('.actionrow [data-id=t1]'));
  assert.equal(x.find('.metric.ask .num').textContent, '3');
});

test('職員を追加して任せる場合も手動の確認日と双方の負荷を維持する', async (t) => {
  const x = await start(t);
  x.click('sample');
  x.click('detail', 't19');
  x.click('move');
  x.fill('dest', 'u1');
  x.fill('check', '2026-06-16');
  x.click('addForMove');
  x.fill('inlineName', '新任職員');
  x.click('weight', '3');
  assert.equal(x.byId('check').value, '2026-06-16');
  assert.equal(x.byId('autoCheck').textContent, '手動指定');
  assert.match(x.byId('forecast').textContent, /自分3点 → 1点/);
  assert.match(x.byId('forecast').textContent, /新しい職員0点 → 3点/);
  await x.submit();
  x.click('metric', 'ask');
  x.click('detail', 't19');
  assert.match(x.byId('dialog').textContent, /新任職員/);
});

test('今日やるの操作履歴と期限変更後の選択を保存し、取消では履歴も戻す', async (t) => {
  const x = await start(t);
  x.click('scope', 'mine');
  x.click('new');
  x.fill('title', '作業予定の確認');
  x.byId('planToday').click();
  await x.submit();
  x.click('plan');
  await x.idle();
  x.click('tab', 'mine');
  for (const due of ['due:0', 'due:7']) {
    x.click('detail');
    x.click('edit');
    x.click('chooseDate', due);
    await x.submit();
  }
  const data = await x.download();
  assert.equal(data.tasks[0].plan, data.day);
  assert.equal(data.tasks[0].history.filter((h) => h.text === '今日の作業に追加').length, 1);
  x.click('detail');
  x.click('plan');
  await x.idle();
  x.click('undo');
  await x.idle();
  assert.deepEqual(await x.download(), data);
  x.click('detail');
  x.click('plan');
  await x.idle();
  assert.equal((await x.download()).tasks[0].history.at(-1).text, '今日の作業から外す');
});

test('名簿に自分と自分（職員）が併存しても、担当候補が区別できる', async (t) => {
  const x = await start(t);
  x.click('startStaff');
  x.fill('memberName0', '自分');
  x.click('addmember');
  x.fill('memberName1', '自分（職員）');
  await x.submit();
  x.click('nav', 'list');
  const labels = [...x.byId('fowner').options].map((o) => o.text);
  assert.equal(new Set(labels).size, labels.length);
  assert.ok(labels.includes('自分') && labels.includes('自分（職員）') && labels.includes('自分（職員2）'));
  assert.deepEqual((await x.download()).team.map((u) => u.name), ['自分', '自分（職員）']);
});

test('空白を含む旧「自分」名義でも、案件フォームの担当ボタンが区別できる', async (t) => {
  const x = await start(t);
  x.click('startStaff');
  x.fill('memberName0', '自 分');
  x.click('addmember');
  x.fill('memberName1', '自分 太郎');
  await x.submit();
  x.click('new');
  const buttons = [...x.byId('pickers').querySelectorAll('[data-do=pickowner]')].map((b) =>
    b.textContent.replace(/\d+点$/, ''),
  );
  assert.ok(buttons.some((label) => label.includes('自分（職員）')));
  assert.ok(buttons.some((label) => label.includes('自分 太郎')));
  assert.ok(!buttons.some((label) => /自$/.test(label)));
});

test('詳細表示中に日付が変わって今日やるを押しても、閉じると元の案件行へフォーカスが戻る', async (t) => {
  let now = Date.parse('2026-06-16T03:00:00Z');
  const x = await start(t, new IDBFactory(), () => now);
  x.click('scope', 'mine');
  x.click('new');
  x.fill('title', '日付跨ぎのフォーカス確認');
  x.byId('planToday').click();
  await x.submit();
  const id = (await x.download()).tasks[0].id;
  const rowBtn = x.find(`.actionrow [data-do=detail][data-id="${id}"]`);
  rowBtn.focus();
  rowBtn.click();
  now += 24 * 60 * 60 * 1000;
  x.click('plan');
  assert.match(x.byId('error').textContent, /日付が変わりました/);
  x.click('close');
  assert.equal(x.doc.activeElement?.dataset?.do, 'detail');
  assert.equal(x.doc.activeElement?.dataset?.id, id);
});

test('編集フォームで「今日やる」の選択・解除と期限当日への変更を同時に保存しても選択と履歴を保持する', async (t) => {
  const x = await start(t);
  x.click('scope', 'mine');
  x.click('new');
  x.fill('title', '同時変更の確認');
  x.click('chooseDate', 'due:7');
  x.byId('planToday').click();
  await x.submit();

  // 正方向: 未選択 → 同じフォームで「今日やる」選択 + 期限を当日に変更 → その後期限を7日後へ戻す
  x.click('tab', 'later');
  x.click('detail');
  x.click('edit');
  x.byId('planToday').click();
  x.click('chooseDate', 'due:0');
  await x.submit();
  let data = await x.download();
  assert.equal(data.tasks[0].plan, data.day);
  assert.match(data.tasks[0].history.at(-1).text, /今日の作業に追加/);
  assert.match(data.tasks[0].history.at(-1).text, /最終期限/);

  x.click('tab', 'mine');
  x.click('detail');
  x.click('edit');
  x.click('chooseDate', 'due:7');
  await x.submit();
  data = await x.download();
  assert.equal(data.tasks[0].plan, data.day);
  assert.ok(x.find('.actionrow'));

  // 逆方向: 選択済み → 同じフォームで「今日やる」解除 + 期限を当日に変更 → その後期限を7日後へ戻す
  x.click('detail');
  x.click('edit');
  x.byId('planToday').click();
  x.click('chooseDate', 'due:0');
  await x.submit();
  data = await x.download();
  assert.equal(data.tasks[0].plan, '');
  assert.match(data.tasks[0].history.at(-1).text, /今日の作業から外す/);
  assert.match(data.tasks[0].history.at(-1).text, /最終期限/);

  x.click('detail');
  x.click('edit');
  x.click('chooseDate', 'due:7');
  await x.submit();
  data = await x.download();
  assert.equal(data.tasks[0].plan, '');
  assert.equal(x.find('.actionrow'), null);
  x.click('tab', 'later');
  assert.ok(x.find('.actionrow'));
});
