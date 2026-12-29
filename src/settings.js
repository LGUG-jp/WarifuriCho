const importNote = '件数を確認して、今の台帳を置き換えます';
let liveLedger = null,
  importSeq = 0;
function switchSample(on) {
  if (on === demo || !loaded || busy) return;
  closeDialog();
  if (on) {
    liveLedger = db;
    db = seed();
  } else {
    db = liveLedger;
    liveLedger = null;
    db.day = today();
  }
  demo = on;
  undoData = null;
  $('toast').hidden = true;
  resetView();
  draw();
}
function settings() {
  const item = (k, ic, label, note, cls = '') =>
    `<button class="menuitem ${cls}" ${cmd(k)}>${icon(ic, 23)}<span>${label}<small>${note}</small></span></button>`;
  const intro = demo
    ? '架空のデータを使っています。自分の台帳には反映されません。'
    : '確定したデータは、このブラウザに自動保存します。異動・端末の変更・閲覧データの削除前にはバックアップを取ってください。';
  const options = demo
    ? item('day', 'calendar', 'サンプルの基準日', fullDate(db.day)) +
      item('reset', 'refresh', 'サンプルを初期化', '試した内容を取り消し、最初のサンプルに戻します') +
      item('endDemo', 'verify', '自分の台帳に戻る', 'サンプルの変更は破棄します')
    : item(
        'export',
        'download',
        'バックアップを保存',
        '職員・案件・対応履歴・重要日程・表示設定をJSONで保存します',
      ) +
      item('import', 'upload', 'バックアップから復元', importNote) +
      item('sample', 'list', 'サンプルで試す', '架空の企画政策課で操作を試せます');
  dialog(
    '設定・データ管理',
    `<div class="stack">
   <div class="strip">${intro}</div>
   <div class="menulist">
   ${item('team', 'users', '職員と目安点の設定', '担当候補 ' + members().length + '人　職員を追加・編集できます')}
   ${item('profile', 'user', '所属と表示名', '画面の右上に表示します')}
   <hr>${options}</div>
   <small>わりふり帳 v0.1.0　｜　管理職1人用</small>
 </div>`,
    btn('close', '閉じる', 'btn ghost'),
  );
}

function help() {
  dialog(
    'わりふり帳の使い方',
    `<div class="helptext">
 <div class="strip">高い負荷が続く職員、自分の確認待ち、次に声をかける相手を把握するための台帳です。保存先はこのブラウザです。正式な決裁、メール送信や庁内共有は別途行ってください。</div>
 <div><h3>職員を追加する</h3><p>「担当別の負荷」または歯車から職員名を登録します。ログインやメールアドレスは不要です。名簿にない職員は、依頼の入力中にも追加できます。異動時は未完了案件を引き継いでから担当候補から外します。</p></div>
 <div><h3>口頭依頼を記録する</h3><p>件名だけでも登録できます。担当を決めるまではホームに残ります。担当者がいる場合、途中の確認日は期限までの中間日、期限未定では翌平日を提案します。土日を考慮し、祝日や閉庁日は手動で調整します。</p></div>
 <div><h3>今日の対応を見る</h3><p>青は自分の確認、緑は声かけ、赤は期限超過です。カードを押すと絞り込めます。最終期限が今日の案件と未割当も含め、「すべて」には同じ案件を1回だけ出します。進捗を聞いたら「声かけ」で次回確認とメモを残せます。案件名を押すと履歴が開きます。</p></div>
 <div><h3>負荷を見て割り振る</h3><p>未完了案件を軽1点・中2点・重3点で合計し、目安の8割から「注意」、目安以上は「高め」と表示します。回答や決裁を待っている案件も担当に含みます。点数は業務量の目安です。</p></div>
 <div><h3>課の節目を忘れない</h3><p>関連する重要日程は案件を完了しても残ります。決裁や説明の終了後、それぞれ確認済みにしてください。</p></div>
 <div><h3>保存と引き継ぎ</h3><p>保存先は今のブラウザ・プロファイル・設置場所です。同時編集や他のPCへの同期はありません。定期的に歯車からJSONを保存してください。JSONは暗号化されません。庁内で認められた保存先と専用の利用環境を使い、住民の個人情報や機微情報は記入しないでください。</p></div>
 <div><h3>キーボード操作</h3><p>N で依頼を登録、 / で検索、Esc で入力を取り消して画面を閉じます。</p></div>
 </div>`,
    btn('close', '閉じる', 'btn primary'),
  );
}

async function backup(leaveOpen = false) {
  if (demo || busy || !loaded) return;
  const rejectBackup = (msg, isConflict = false) => {
    if (isConflict) {
      stale = true;
      statusNotice();
    }
    if (modal.open) error(msg);
    else
      dialog(
        'バックアップを作成できませんでした',
        '<p class="break">' + esc(msg) + '</p>',
        (isConflict ? btn('reload', '再読み込み', 'btn primary', 'refresh') : '') +
          btn('close', '閉じる', 'btn outline'),
      );
  };
  if (stale) {
    rejectBackup(
      '別のタブで台帳が更新されています。最新の台帳を保存するため、画面を再読み込みしてからバックアップしてください。',
      true,
    );
    return;
  }
  busy = true;
  document.body.setAttribute('aria-busy', 'true');
  document.body.classList.add('saving');
  let payload;
  try {
    const record = await getRecord(connection, ledgerKey);
    if ((record?.revision ?? null) !== revision) {
      rejectBackup(
        '別のタブで台帳が更新されています。最新の台帳を保存するため、画面を再読み込みしてからバックアップしてください。',
        true,
      );
      return;
    }
    payload = record?.data ?? db;
  } catch {
    rejectBackup('保存済みの台帳を確認できませんでした。時間をおいて再度お試しください。');
    return;
  } finally {
    busy = false;
    document.body.removeAttribute('aria-busy');
    document.body.classList.remove('saving');
  }
  const day = activeDay();
  let src = '';
  try {
    src = URL.createObjectURL(
      new Blob([JSON.stringify(payload)], { type: 'application/json;charset=utf-8' }),
    );
    const a = document.createElement('a');
    a.href = src;
    a.download = 'わりふり帳_' + day + '_' + Date.now() + '.json';
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(src), 15000);
  } catch {
    if (src) URL.revokeObjectURL(src);
    rejectBackup('バックアップファイルを作成できませんでした。ブラウザの設定を確認してください。');
    return;
  }
  try {
    localStorage.setItem('warifuricho:backup:' + ledgerKey, day);
  } catch {}
  backupDue = false;
  statusNotice();
  if (leaveOpen) {
    if ($('backupHelp'))
      $('backupHelp').textContent = 'ダウンロード先にJSONが保存されたことを確認してください。';
  } else {
    closeDialog();
    flash('バックアップの保存先を確認してください');
  }
}
function restorePreview(candidate) {
  const stats = (d) => `職員 ${d.team.length}人・案件 ${d.tasks.length}件・日程 ${d.events.length}件`;
  const current =
    db.team.length || db.tasks.length || db.events.length || db.profile.office || db.profile.label;
  dialog(
    'バックアップから復元',
    `<div class="stack">
   <div><h3>現在の台帳</h3><p>${stats(db)}</p></div>
   <div><h3>復元する台帳</h3><p>${stats(candidate)}</p><p class="sub break">${esc(candidate.profile.office)}</p></div>
   <div class="strip caution">現在の台帳をすべて置き換えます。確認日と期限は今日の日付で再判定します。</div>
   ${current ? btn('prebackup', '今の台帳を先に保存', 'btn outline', 'download') + '<p class="sub" id="backupHelp">JSONは平文です。承認された場所に保管してください。</p>' : ''}
 </div>`,
    cancel() + btn('restore', '置き換えて復元', 'btn primary'),
    null,
    { back: settings, keepImport: true },
  );
  changeFn = (key) => {
    if (key === 'prebackup') backup(true);
    if (key === 'restore') commit(() => (db = candidate), '台帳を復元しました', resetView);
  };
}

$('importFile').addEventListener('change', async (e) => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file || demo || busy) return;
  const source = modal.querySelector('[data-do="import"]');
  if (!source) return;
  const seq = ++importSeq;
  if ($('error')) $('error').hidden = true;
  const note = source.querySelector('small');
  if (note) note.textContent = (file.name ? file.name + ' を' : '') + '読み込み中…';
  try {
    if (file.size > LIMIT) throw Error('24MB以下のファイルを選んでください。');
    const candidate = parseLedger(await file.text());
    if (seq !== importSeq) return;
    if (!modal.open || busy || demo) {
      if (note && source.isConnected) note.textContent = importNote;
      return;
    }
    restorePreview(candidate);
  } catch (e) {
    if (seq !== importSeq) return;
    if (note && source.isConnected) note.textContent = importNote;
    if (!modal.open || demo) return;
    error(
      (e.name === 'Error' ? e.message : 'バックアップを読み取れません。') +
        ' 現在の台帳は変更していません。',
    );
  }
});
