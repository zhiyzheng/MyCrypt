import { blocks, unlock } from './core'
export async function rotate(source: string, old: string, next: string, valid: () => boolean) {
  let updated = 0,
    failed = 0,
    after = '',
    i = 0
  let parts
  try {
    parts = blocks(source)
  } catch {
    return { after: source, updated, failed: 1 }
  }
  for (const b of parts) {
    if (!valid()) throw Error('已锁定')
    after += source.slice(i, b.start)
    try {
      after += (await unlock(b.raw, old, next)).text
      updated++
    } catch {
      failed++
      after += b.raw
    }
    i = b.end
  }
  return { after: after + source.slice(i), updated, failed }
}
