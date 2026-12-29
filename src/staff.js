// 職員は担当者名簿の項目。ID・パスワードの発行や通知は行わない。
function newMember(name = '') {
  return { id: uniq(), name, cap: 10, avatar: -1, archived: false };
}

function staffProblem(users) {
  const names = new Set();
  for (const [i, u] of users.entries()) {
    const field = 'memberName' + i;
    const key = normalizeName(u.name);
    if (!key || u.name.length > 24) return ['表示名を1〜24文字で入力してください。', field];
    if (names.has(key)) return ['同名の職員は、所属やイニシャルで区別できる表示名にしてください。', field];
    if (!Number.isInteger(u.cap) || u.cap < 1 || u.cap > 99)
      return ['目安点は1〜99の整数にしてください。', 'memberCap' + i];
    if (u.archived && assigned(u.id).length)
      return ['未完了の案件を引き継いでから、担当候補から外してください。', field];
    names.add(key);
  }
}

// 一度登録した職員は非表示にしても ID と過去の案件を残す。
function teamDialog(back = null, addNew = false) {
  const users = structuredClone(db.team);
  const original = users.length;
  const dirty = () => {
    modal.dataset.dirty = 'yes';
  };
  const read = () =>
    users.forEach((u, i) => {
      u.name = val('memberName' + i);
      const raw = val('memberCap' + i);
      u.cap = raw === '' ? '' : Number(raw);
    });
  if ((addNew || !users.length) && users.length < 500) users.push(newMember());

  function renderStaff(focus = -1) {
    $('memberRows').innerHTML = users
      .map((u, i) => {
        const count = assigned(u.id).length;
        const action =
          i >= original
            ? ib('discardMember', '入力欄を削除', 'trash', i)
            : btn(
                'archiveMember',
                u.archived ? '候補に戻す' : '候補から外す',
                'text',
                '',
                i,
                count ? 'disabled title="未完了案件の引き継ぎが必要です"' : '',
              );
        return `<div class="personEdit ${u.archived ? 'archived' : ''}">
       <button type="button" class="pickFace" ${cmd('cycleFace', i)} title="アイコンを変更" aria-label="職員${i + 1}のアイコンを変更">${portrait(u.name ? u : { ...u, name: '職' })}</button>
       ${field('表示名', input('memberName' + i, u.name, '例　田中 葵', 24))}
       ${field('目安点', `<input id="memberCap${i}" type="number" inputmode="numeric" min="1" max="99" value="${u.cap}">`)}
       <div class="memberStatus">${i >= original ? tag('新規', 'green') : u.archived ? tag('候補外', 'gray') : '担当 ' + count + '件'}${action}</div>
     </div>`;
      })
      .join('');
    $('addMember').disabled = users.length >= 500;
    if (users.length >= 500) $('addMember').textContent = '登録上限（500人）';
    if (focus >= 0) $('memberName' + focus)?.focus();
  }

  function save() {
    read();
    const errorInfo = staffProblem(users);
    if (errorInfo) return error(...errorInfo);
    const added = users.length - original;
    commit(
      () => {
        db.team = users;
      },
      added ? added + '人の職員を追加しました' : '職員の設定を保存しました',
      () => {
        if (added) staff = users.at(-1).id;
      },
    );
  }

  const body = `<div class="staffIntro">名前だけで追加できます。目安は1人10点です。丸いアイコンを押すとイラストを変更できます。</div>
 <div id="memberRows"></div>
 <button type="button" id="addMember" class="btn outline" ${cmd('addmember')}>${icon('plus', 19)}職員を追加</button>
 <p class="sub">異動時は未完了の案件を別の担当者に変更してから候補から外します。過去の記録は引き続き参照できます。</p>`;
  dialog('職員と目安点の設定', body, cancel() + submit('保存する'), save, { back });
  renderStaff(users.length > original ? users.length - 1 : -1);
  changeFn = (key, x, el) => {
    if (!['addmember', 'cycleFace', 'archiveMember', 'discardMember'].includes(key)) return;
    read();
    const i = Number(x);
    dirty();
    if (key === 'addmember') {
      if (users.length >= 500) return;
      if (!users.at(-1)?.name && users.length > 0) {
        $('memberName' + (users.length - 1)).focus();
        return;
      }
      users.push(newMember());
      renderStaff(users.length - 1);
      return;
    }
    if (key === 'cycleFace') {
      const u = users[i];
      u.avatar = u.avatar === 5 ? -1 : u.avatar + 1;
      el.innerHTML = portrait(u.name ? u : { ...u, name: '職' });
      return;
    }
    if (key === 'discardMember' && i >= original) users.splice(i, 1);
    if (key === 'archiveMember' && i < original && !assigned(users[i].id).length)
      users[i].archived = !users[i].archived;
    renderStaff();
  };
}
function profileDialog() {
  const body = `<div class="formgrid">${field('所属', input('office', db.profile.office, '例　企画政策課', 30), '任意')}
 ${field('管理職の表示名', input('manager', db.profile.label, '例　高橋 課長', 24), '任意')}
 ${field('自分の負荷の目安点', `<input id="managerCap" type="number" min="1" max="99" value="${db.profile.cap}">`, '1〜99点')}
 <p class="sub">担当者には「自分」と表示します。職員名簿に自分を追加する必要はありません。</p></div>`;
  dialog(
    '所属・表示名と自分の目安点',
    body,
    cancel() + submit('保存する'),
    () => {
      const cap = Number(val('managerCap'));
      if (!Number.isInteger(cap) || cap < 1 || cap > 99)
        return error('自分の目安点を1〜99の整数で入力してください。', 'managerCap');
      const profile = { office: val('office'), label: val('manager'), cap };
      commit(() => (db.profile = profile), '自分の設定を更新しました');
    },
    { focus: 'office' },
  );
}
