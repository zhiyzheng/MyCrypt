import assert from 'node:assert/strict'
import { Master } from './master'
export async function checkMaster() {
  let saved: string | null = null
  let writable = true
  const store = {
    loadLocalStorage: () => saved,
    saveLocalStorage: (_: string, s: string) => {
      if (!writable) throw Error('disk')
      saved = s
    },
  }
  const first = new Master(store),
    ok = () => true,
    p = 'test-12345',
    q = 'other-98765'
  assert.equal(first.action, '输入主密码')
  await assert.rejects(first.enter(p, true, () => false))
  assert.equal(saved, null)
  await first.enter(p, true, ok)
  assert.equal(first.action, '修改主密码')
  const original = String(saved)
  assert.ok(!original.includes(p))
  first.lock()
  assert.equal(first.password, '')
  const second = new Master(store)
  assert.equal(second.action, '解锁')
  await assert.rejects(second.enter(q, true, ok))
  await assert.rejects(second.enter(q, false, ok))
  assert.equal(second.password, '')
  const pending = second.enter(p, false, ok)
  second.lock()
  await assert.rejects(pending)
  await second.enter(p, false, ok)
  await assert.rejects(second.prepareChange(q, p))
  await assert.rejects(second.prepareChange(p, p))
  const commit = await second.prepareChange(p, q)
  assert.equal(saved, original)
  writable = false
  assert.throws(commit)
  writable = true
  assert.equal(second.password, p)
  second.lock()
  assert.throws(commit)
  await second.enter(p, false, ok)
  const save = await second.prepareChange(p, q)
  save()
  assert.equal(second.password, q)
  assert.throws(save)
  second.lock()
  const third = new Master(store)
  await assert.rejects(third.enter(p, false, ok))
  await third.enter(q, false, ok)
  assert.equal(third.password, q)
  console.info(
    'PASS: setup, lock, restart, wrong password, stale sessions, storage failure and rotation',
  )
}
