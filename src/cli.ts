import fs from 'node:fs'
import path from 'node:path'
import { blocks } from './core'
import { transform } from './batch'
import { Writable } from 'node:stream'
import { createInterface } from 'node:readline/promises'
async function main() {
  const [cmd, input, output] = process.argv.slice(2)
  if (
    !input ||
    !['encrypt', 'decrypt', 'inspect', 'rekey'].includes(cmd) ||
    (cmd !== 'inspect' && !output)
  )
    throw Error('node mycrypt.cjs encrypt|decrypt|inspect|rekey 输入文件或目录 [新文件或新目录]')
  const stat = fs.lstatSync(input),
    dir = stat.isDirectory()
  if (!dir && !stat.isFile()) throw Error('仅支持普通文件或目录')
  const files: string[] = []
  function scan(rel: string) {
    for (const entry of fs.readdirSync(path.join(input, rel), { withFileTypes: true })) {
      if (entry.name.startsWith('.') || entry.isSymbolicLink()) continue
      const child = path.join(rel, entry.name)
      if (entry.isDirectory()) scan(child)
      else if (entry.isFile() && /\.md$/i.test(entry.name)) files.push(child)
    }
  }
  if (dir) scan('')
  else files.push('')
  if (!files.length) throw Error('没有找到 Markdown')
  if (cmd !== 'inspect') {
    if (fs.existsSync(output)) throw Error('输出路径已存在，请使用新路径')
    const root = fs.realpathSync(input)
    const dest = path.join(
      fs.realpathSync(path.dirname(path.resolve(output))),
      path.basename(path.resolve(output)),
    )
    if (dir && (dest === root || dest.startsWith(root + path.sep)))
      throw Error('输出位置须在输入目录外')
  }
  const load = (name: string) =>
    new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(
      fs.readFileSync(name ? path.join(input, name) : input),
    )
  if (cmd === 'inspect') {
    for (const name of files) console.info(name || input, '密文数量', blocks(load(name)).length)
    return
  }
  if (!process.stdin.isTTY) throw Error('请在交互终端中输入密码')
  console.info(
    '共',
    files.length,
    '篇。只输出 Markdown 副本，保留源文件。' +
      (cmd === 'decrypt' ? '解密后含明文，请避开同步目录。' : ''),
  )
  const rl = createInterface({
    input: process.stdin,
    terminal: true,
    output: new Writable({
      write(_a, _b, cb) {
        cb()
      },
    }),
  })
  const ask = async (msg: string) => {
    process.stderr.write(msg)
    const p = await rl.question('')
    process.stderr.write('\n')
    return p
  }
  try {
    const p = await ask('当前密码（输入隐藏） > ')
    const next = cmd === 'rekey' ? await ask('新主密码 > ') : undefined
    if (
      cmd !== 'decrypt' &&
      (await ask('再次输入' + (next !== undefined ? '新密码' : '') + ' > ')) !== (next ?? p)
    )
      throw Error('口令不一致')
    const plan = new Map<string, string>()
    for (const name of files) {
      try {
        plan.set(name, await transform(load(name), p, cmd === 'decrypt', next))
      } catch (e) {
        throw Error((name || input) + ' · ' + e.message)
      }
    }
    if (dir) fs.mkdirSync(output, { mode: 0o700 })
    for (const [name, data] of plan) {
      const target = dir ? path.join(output, name) : output
      if (dir) fs.mkdirSync(path.dirname(target), { recursive: true, mode: 0o700 })
      fs.writeFileSync(target, data, { flag: 'wx', mode: 0o600 })
    }
    console.info('已另存至', output)
  } finally {
    rl.close()
  }
}
main().catch((e) => {
  console.error(e instanceof Error ? e.message : '操作失败')
  process.exitCode = 1
})
