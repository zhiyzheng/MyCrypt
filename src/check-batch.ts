import { batch, globalCheck, transform } from './batch'
import assert from 'node:assert/strict'
import { seal, restore } from './core'
export async function testBatch() {
  for (const n of [5, 13]) assert.throws(() => globalCheck('a'.repeat(n)))
  for (const n of [6, 12]) globalCheck('🍀'.repeat(n))
  const p = 'A1234b',
    a = await seal('第一段', p),
    b = await seal('第二段', p)
  const old = '开头' + a + '\r\n' + b + '结尾'
  const next = 'Example-789'
  const changed = await transform(old, p, false, next)
  assert.equal(await restore(changed, next), '开头第一段\r\n第二段结尾')
  await assert.rejects(restore(changed, p))
  assert.equal(changed.split('⟧')[0].split(':').at(-1), a.slice(0, -1).split(':').at(-1))
  assert.equal(await transform('公开', p, false, next), '公开')
  await assert.rejects(transform(old, p, false, p))
  const files = [
    { path: 'a', text: a + ' 和 ' + b },
    { path: 'b', text: '公开' },
  ]
  let fail = false
  const v = {
    read: (f) => f.text,
    process: (f, fn) => {
      if (fail && f.path === 'b') throw Error('模拟写入失败')
      f.text = fn(f.text)
    },
  }
  const run = (dec = false) =>
    batch(
      v,
      files,
      p,
      dec,
      () => true,
      () => {},
    )
  fail = true
  await assert.rejects(run())
  assert.equal(files[0].text, a + ' 和 ' + b)
  fail = false
  await run()
  assert.equal(await restore(files[0].text, p), '第一段 和 第二段')
  const first = files[0].text
  await run()
  assert.equal(files[0].text, first)
  files[1].text = await seal('different', 'anotherpassword')
  await assert.rejects(run(true))
  assert.equal(files[0].text, first)
  console.info(
    'PASS: 6–12, recursive batch logic, mixed blocks, rollback, skip, wrong key preflight',
  )
}

import { rotate } from './rotate'
import { language, t } from './i18n'
export async function testRotation() {
  const first = await seal('private', 'ABCdef12'),
    second = await seal('different', 'other123')
  const mixed = first + ' / ' + second
  const result = await rotate(mixed, 'ABCdef12', 'abc12345', () => true)
  assert.equal(result.updated, 1)
  assert.equal(result.failed, 1)
  assert.equal(await restore(result.after.split(' / ')[0], 'abc12345'), 'private')
  assert.ok(result.after.endsWith(second))
  await assert.rejects(rotate(mixed, 'ABCdef12', 'abc12345', () => false))
  for (const locale of ['zh', 'zh-TW', 'en', 'ja']) {
    language(locale)
    assert.ok(t('解锁全文并查看'))
  }
  console.info('PASS: mixed key rotation, cancellation, languages')
}
