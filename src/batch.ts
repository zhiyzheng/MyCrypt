import { check, blocks, restore, seal, mark } from './core'
export function globalCheck(p: string) {
  const n = Array.from(p).length
  if (n < 6 || n > 12 || !p.trim() || /[\r\n]/.test(p)) throw Error('主密码须为 6–12 个字符')
}
export async function transform(before: string, p: string, decrypt: boolean, next?: string) {
  check(p)
  const list = blocks(before)
  if (next !== undefined) {
    globalCheck(next)
    if (next === p) throw Error('新旧密码不能相同')
    return list.length ? restore(before, p, next) : before
  }
  if (decrypt) return list.length ? restore(before, p) : before
  const text = list.length ? await restore(before, p) : before
  if (
    list.length === 1 &&
    before === list[0].raw &&
    before.startsWith(mark + '1:c9361a23cce51030:D:')
  )
    return before
  return seal(text, p, 'D')
}
export async function batch<F extends { path: string }>(
  vault: {
    read(f: F): string | Promise<string>
    process(f: F, fn: (s: string) => string): void | Promise<unknown>
  },
  files: F[],
  p: string,
  decrypt: boolean,
  active: () => boolean,
  progress: (s: string) => void,
  next?: string,
) {
  type Change = { f: F; path: string; before: string; after: string }
  const plan: Change[] = [],
    done: Change[] = []
  function guard() {
    if (!active()) throw Error('操作已取消或范围已变化')
  }
  let path = ''
  try {
    for (const [i, f] of files.entries()) {
      guard()
      path = f.path
      progress('预检 ' + (i + 1) + ' / ' + files.length)
      const before = await vault.read(f)
      const after = await transform(before, p, decrypt, next)
      guard()
      if (after === before) continue
      plan.push({ f, path, before, after })
    }
    for (const x of plan) {
      path = x.path
      guard()
      progress('写入 ' + (done.length + 1) + ' / ' + plan.length)
      await vault.process(x.f, (s: string) => {
        guard()
        if (x.f.path !== path || s !== x.before) throw Error('文件已变更')
        return x.after
      })
      done.push(x)
    }
    if (next !== undefined && !done.length) throw Error('没有找到需要换密的 MyCrypt 密文')
    return '已更新 ' + done.length + ' 篇，跳过 ' + (files.length - done.length) + ' 篇'
  } catch (e) {
    const failed = []
    for (const x of done.reverse()) {
      try {
        await vault.process(x.f, (s: string) => {
          if (x.f.path !== x.path || s !== x.after) throw Error()
          return x.before
        })
      } catch {
        failed.push(x.path)
      }
    }
    throw Error(
      path +
        ' · ' +
        (e instanceof Error ? e.message : '操作失败') +
        '。' +
        (failed.length
          ? '请检查未能回滚的文件 ' + failed.join('、')
          : done.length
            ? '已回滚此前写入'
            : '未完成任何写入'),
    )
  }
}
