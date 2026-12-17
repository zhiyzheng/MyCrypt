import { argon2id } from 'hash-wasm'
import { xchacha20poly1305 as box } from '@noble/ciphers/chacha.js'
import { profile, personal } from './personal'
const encode = (s: string) => new TextEncoder().encode(s)
const rand = (n: number) => crypto.getRandomValues(new Uint8Array(n))
function b64(a: Uint8Array) {
  let s = ''
  for (let i = 0; i < a.length; i += 8192) s += String.fromCharCode(...a.subarray(i, i + 8192))
  return btoa(s)
}
function read(s: string, n?: number) {
  const a = Uint8Array.from(atob(s), (c) => c.charCodeAt(0))
  if (b64(a) !== s || (n && a.length !== n)) throw Error('密文格式不完整')
  return a
}
export const mark = '🔒⟦MyCrypt:'
export function blocks(s: string) {
  const list = Array.from(s.matchAll(/🔒⟦MyCrypt:[^⟦⟧\s]+⟧/gu), (m) => ({
    raw: m[0],
    start: m.index!,
    end: m.index! + m[0].length,
  }))
  if (s.split('⟦MyCrypt:').length - 1 !== list.length) throw Error('发现损坏的标记，请检查原文件')
  return list
}
export function check(p: string) {
  if (Array.from(p).length < 6 || p.length > 512 || !p.trim() || /[\r\n]/.test(p))
    throw Error('密码至少 6 个字符')
}
async function derive(p: string, salt: Uint8Array) {
  check(p)
  const bytes = personal(p)
  try {
    return await argon2id({
      password: bytes,
      salt,
      iterations: 3,
      parallelism: 4,
      memorySize: 65536,
      hashLength: 32,
      outputType: 'binary',
    })
  } finally {
    bytes.fill(0)
  }
}
export async function seal(text: string, p: string, mode = 'B') {
  if (text.includes('⟦MyCrypt:')) throw Error('不要重复加密')
  if (!['B', 'D'].includes(mode)) throw Error('未知模式')
  const head = mark + '1:' + profile + ':' + mode + ':'
  const salt = rand(16),
    wn = rand(24),
    dn = rand(24),
    key = rand(32),
    k = await derive(p, salt)
  const plain = encode(text)
  try {
    const wrapped = box(k, wn, encode(head + 'key')).encrypt(key)
    const data = box(key, dn, encode(head + 'data')).encrypt(plain)
    return head + [salt, wn, wrapped, dn, data].map(b64).join(':') + '⟧'
  } finally {
    k.fill(0)
    key.fill(0)
    plain.fill(0)
  }
}
export async function unlock(raw: string, p: string, next?: string) {
  const parts = raw.slice(0, -1).split(':')
  const [tag, v, id, mode, s, w, r, d, c] = parts
  if (
    tag !== '🔒⟦MyCrypt' ||
    !raw.endsWith('⟧') ||
    parts.length !== 9 ||
    v !== '1' ||
    profile !== id ||
    !['D', 'B'].includes(mode)
  )
    throw Error('格式、版本或私人规则不匹配')
  const head = parts.slice(0, 4).join(':') + ':'
  const salt = read(s, 16),
    wn = read(w, 24),
    wrapped = read(r, 48),
    dn = read(d, 24),
    data = read(c)
  const k = await derive(p, salt)
  let key, plain
  try {
    key = box(k, wn, encode(head + 'key')).decrypt(wrapped)
    plain = box(key, dn, encode(head + 'data')).decrypt(data)
    if (next !== undefined) {
      const salt2 = rand(16),
        nonce = rand(24),
        newKey = await derive(next, salt2)
      try {
        const wrapped2 = box(newKey, nonce, encode(head + 'key')).encrypt(key)
        return { text: head + [b64(salt2), b64(nonce), b64(wrapped2), d, c].join(':') + '⟧', mode }
      } finally {
        newKey.fill(0)
      }
    }
    return { text: new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(plain), mode }
  } catch {
    throw Error('密码不匹配或密文损坏')
  } finally {
    k.fill(0)
    key?.fill(0)
    plain?.fill(0)
  }
}
export async function restore(s: string, p: string, next?: string) {
  const list = blocks(s)
  if (!list.length) throw Error('没有找到 MyCrypt 密文')
  let result = '',
    i = 0
  for (const b of list) {
    result += s.slice(i, b.start) + (await unlock(b.raw, p, next)).text
    i = b.end
  }
  return result + s.slice(i)
}
