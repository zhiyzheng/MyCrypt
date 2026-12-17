import { checkSelection } from './check-selection'
import { checkMaster } from './check-master'
import { testBatch, testRotation } from './check-batch'
import assert from 'node:assert/strict'
import { seal, unlock, restore, blocks } from './core'
import fs from 'node:fs'
async function test() {
  checkSelection()
  const p = 'Lab-only-2026!',
    s = '\uFEFF# 笔记🍀\r\n\r\n\u0060\u0060\u0060js\nconsole.info(1)\n\u0060\u0060\u0060\n'
  const a = await seal(s, p),
    b = await seal(s, p)
  assert.notEqual(a, b)
  assert.equal(await restore('A' + a + 'B' + b + 'C', p), 'A' + s + 'B' + s + 'C')
  await assert.rejects(unlock(a, p + 'x'))
  await assert.rejects(unlock(a.replace(':B:', ':D:'), p))
  await assert.rejects(unlock(a.slice(0, -10) + (a.at(-10) === 'a' ? 'b' : 'a') + a.slice(-9), p))
  await assert.rejects(seal(a, p))
  assert.throws(() => blocks(a.slice(0, -1)))
  assert.equal(await restore(fs.readFileSync('vector.md', 'utf8'), p), '公开 TEST私密🍀')
  console.info(
    'PASS: randomized, unicode, CRLF, multiple blocks, wrong password, mode and payload tampering, nesting, truncation, Obsidian vector',
  )
}
void test().then(testBatch).then(testRotation).then(checkMaster)
