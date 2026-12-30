const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { runInNewContext } = require('node:vm');
const source = readFileSync(join(__dirname, '..', 'src', 'model.js'), 'utf8');
const { today, add, validDate, suggest, rank, problem } = runInNewContext(
  source + '\n;({today,add,validDate,suggest,rank,problem})',
);

test('日本時間の年越し、閏日、誤った日付', () => {
  assert.equal(today(Date.parse('2026-12-31T14:59:59Z')), '2026-12-31');
  assert.equal(today(Date.parse('2026-12-31T15:00:00Z')), '2027-01-01');
  assert.equal(add('2028-02-28', 1), '2028-02-29');
  assert.equal(validDate('2027-02-29'), false);
  assert.equal(validDate('2027-04-31'), false);
  assert.equal(validDate('2027-02-28'), true);
});
test('途中確認を提案。土日は月曜にずらし、最終期限を超えない', () => {
  const fri = '2026-06-19';
  assert.equal(suggest('', false, fri), '2026-06-22');
  assert.equal(suggest('2026-06-21', false, fri), '2026-06-21');
  assert.equal(suggest('2026-06-27', true, fri), '2026-06-22');
  assert.equal(suggest('2026-06-18', false, fri), fri);
  assert.equal(suggest('2026-06-22', false, '2026-06-16'), fri);
});
test('超過中は今日までの確認日を許す。登録日より前の期限は受け付けない', () => {
  const day = '2026-06-19';
  const task = { title: '期限の例', asked: '2026-06-16', state: 'work', due: '2026-06-18', check: day };
  assert.equal(problem(task, day), '');
  assert.match(problem({ ...task, check: '2026-06-20' }, day), /期限を過ぎ/);
  assert.match(problem({ ...task, due: '2026-06-15' }, day), /登録日以降/);
});
test('目安の8割と10割で負荷区分を切り替える', () => {
  assert.equal(rank(7, 10), 'normal');
  assert.equal(rank(8, 10), 'near');
  assert.equal(rank(10, 10), 'high');
  assert.equal(rank(4, 5), 'near');
  assert.equal(rank(12, 5), 'high');
});

test('形式2の上限に達しても全案件の選択日と目安点を追加できる', () => {
  const { upgradeLedger, LIMIT, LEGACY_LIMIT } = runInNewContext(
    source + '\n;({upgradeLedger,LIMIT,LEGACY_LIMIT})',
  );
  const old = { v: 2, profile: { office: '', label: '' }, tasks: Array.from({ length: 10000 }, () => ({ id: 'a' })) };
  const bytes = (data) => Buffer.byteLength(JSON.stringify(data));
  assert.equal(LEGACY_LIMIT, 24 * 1024 * 1024);
  assert.ok(LEGACY_LIMIT + bytes(upgradeLedger(old)) - bytes(old) <= LIMIT);
});
