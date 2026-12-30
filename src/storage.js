// 1管理職・1台帳。異なる設置先のデータを同じキーに集めない。
const ledgerKey = location.pathname.replace(/\/index\.html$/i, '/');
const storageName = 'warifuricho-ledger';
let connection,
  revision = null,
  busy = false,
  loaded = false,
  stale = false;
let backupDue = false,
  rescueData = null;
const conflictText = '別のタブで更新されました。入力内容を控えた後、画面を再読み込みしてください。';

function connectStorage() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(storageName, 1);
    req.onupgradeneeded = () => req.result.createObjectStore('ledgers');
    req.onsuccess = () => {
      const store = req.result;
      store.onversionchange = () => {
        store.close();
        stale = true;
        statusNotice();
      };
      resolve(store);
    };
    req.onerror = () => reject(req.error);
    req.onblocked = () => reject(Error('他のタブを閉じて再度開いてください。'));
  });
}

function getRecord(conn, key) {
  return new Promise((resolve, reject) => {
    const tx = conn.transaction('ledgers', 'readonly');
    const req = tx.objectStore('ledgers').get(key);
    tx.oncomplete = () => resolve(req.result);
    tx.onabort = () => reject(tx.error || Error('読み込みに失敗しました。'));
  });
}

// 同じトランザクション内で世代を照合。古いタブから最新の台帳を上書きしない。
function saveRecord(conn, key, data, expected) {
  return new Promise((resolve, reject) => {
    const tx = conn.transaction('ledgers', 'readwrite');
    const store = tx.objectStore('ledgers');
    const req = store.get(key);
    const next = uniq();
    let failure;
    tx.onabort = () => reject(failure || tx.error || Error('保存処理が中断されました。'));
    tx.oncomplete = () => resolve(next);
    req.onsuccess = () => {
      if ((req.result?.revision ?? null) !== expected) {
        failure = new Error(conflictText);
        failure.name = 'StaleWrite';
        tx.abort();
        return;
      }
      try {
        store.put({ revision: next, data }, key);
      } catch (e) {
        failure = e;
        tx.abort();
      }
    };
  });
}

function statusNotice() {
  const node = $('notice');
  node.hidden = !demo && !stale && !backupDue;
  if (node.hidden) {
    node.innerHTML = '';
    return;
  }
  let content;
  if (demo)
    content =
      'サンプルを操作中です。変更は保存されません。' + btn('endDemo', '自分の台帳に戻る', 'btn outline sm');
  else if (stale)
    content =
      '別のタブで台帳が更新されています。' + btn('reload', '再読み込み', 'btn outline sm', 'refresh');
  else
    content =
      '7日以上バックアップを作成していません。' + btn('export', 'JSONで保存', 'btn outline sm', 'download');
  node.innerHTML = '<div class="shell flex wrap">' + content + '</div>';
}

function saveError(e) {
  if (e.name === 'StaleWrite') {
    stale = true;
    statusNotice();
  }
  const note =
    e.name === 'QuotaExceededError'
      ? '保存容量が不足しています。バックアップを取得して空き容量を確認してください。'
      : e.name === 'Error' || e.name === 'StaleWrite'
        ? e.message
        : 'ブラウザで保存できません。サイトの保存設定と空き容量を確認してください。';
  const msg = '保存されませんでした。' + note;
  if (modal.open) error(msg);
  else
    dialog(
      '変更を保存できませんでした',
      '<p class="break">' + esc(note) + '</p>',
      btn('close', '閉じる', 'btn outline'),
    );
}

// 保存完了までは次の操作を受けず、失敗時には表示中のフォームと元の台帳を保つ。
async function commit(cb, message, after = null, viewId = '', undo = false) {
  if (busy || !loaded) return;
  if (!demo && stale) return saveError(new Error(conflictText));
  const old = db;
  busy = true;
  document.body.setAttribute('aria-busy', 'true');
  document.body.classList.add('saving');
  try {
    // 編集対象は常にコピーから ID で取り直す。失敗時もフォームの元データを変更しない。
    const day = activeDay();
    db = structuredClone(old);
    if (!demo) db.day = day;
    cb();
    if (!demo) db.day = day;
    validated(db);
    if (new Blob([JSON.stringify(db)]).size > LIMIT)
      throw Error('台帳が25 MiBを超えます。現在の台帳をバックアップしてください。');
    if (!demo) revision = await saveRecord(connection, ledgerKey, db, revision);
  } catch (e) {
    db = old;
    saveError(e);
    return;
  } finally {
    busy = false;
    document.body.removeAttribute('aria-busy');
    document.body.classList.remove('saving');
  }
  undoData = undo ? null : old;
  closeDialog();
  if (after) after();
  if (page === 'home' && tab === 'none' && !assigned('').length) tab = 'all';
  draw();
  flash(message, !undo, viewId);
}

function refreshDate() {
  if (!loaded || busy || demo || modal.open) return;
  const day = today();
  if (day === db.day) return;
  db.day = day;
  draw();
}

async function openLedger() {
  if (busy) return;
  busy = true;
  try {
    connection = await connectStorage();
    const record = await getRecord(connection, ledgerKey);
    if (record !== undefined) rescueData = structuredClone(record?.data ?? record);
    let changed;
    if (record !== undefined) {
      if (!record?.revision || !record?.data) throw Error('保存された台帳の形式を確認できません。');
      db = validated(upgradeLedger(structuredClone(record.data)));
      revision = record.revision;
      changed = db.day;
      db.day = today();
      validated(db);
    } else db = emptyLedger();
    try {
      const previous = localStorage.getItem('warifuricho:backup:' + ledgerKey);
      const started = localStorage.getItem('warifuricho:start:' + ledgerKey);
      if (!started) localStorage.setItem('warifuricho:start:' + ledgerKey, db.day);
      const since = previous || started || changed;
      backupDue = !!record && validDate(since) && days(db.day, since) >= 7;
    } catch {
      /* リマインダーが利用不可でも台帳の保存には影響しない */
    }
  } catch (e) {
    connection?.close();
    $('main').innerHTML = `<section class="panel pad stack"><h1>台帳を開けませんでした</h1>
    <p>データの上書きを防ぐため、操作を停止しました。ブラウザの保存設定、空き容量、端末の日付を確認してください。</p>
    <p class="sub">解消しない場合は新しいブラウザプロファイルで開き、設定からバックアップを復元してください。元のプロファイルは消去しないでください。</p>
    <div class="flex wrap">${btn('reload', '再読み込み', 'btn primary', 'refresh')}${rescueData != null ? btn('rescue', '保存済みデータをJSONで退避', 'btn outline', 'download') : ''}</div>
    <p class="sub" id="rescueNote" hidden></p></section>`;
    return;
  } finally {
    busy = false;
  }
  rescueData = null;
  loaded = true;
  resetView();
  draw();
  window.addEventListener('focus', refreshDate);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) refreshDate();
  });
  window.setInterval(refreshDate, 60000);
}
window.addEventListener('beforeunload', (e) => {
  if ((busy && loaded) || (modal.open && modal.dataset.dirty === 'yes')) {
    e.preventDefault();
    e.returnValue = '';
  }
});

function downloadRescue() {
  if (rescueData == null) return;
  const note = $('rescueNote');
  try {
    const src = URL.createObjectURL(
      new Blob([JSON.stringify(rescueData)], { type: 'application/json;charset=utf-8' }),
    );
    const a = document.createElement('a');
    a.href = src;
    a.download = 'わりふり帳_退避_' + today() + '_' + Date.now() + '.json';
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(src), 15000);
    if (note) {
      note.textContent = 'ダウンロード先に退避用JSONが保存されたことを確認してください。';
      note.hidden = false;
    }
  } catch {
    if (note) {
      note.textContent = '保存済みデータをJSON形式に書き出せませんでした。';
      note.hidden = false;
    }
  }
}
