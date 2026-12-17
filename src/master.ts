import { argon2id } from 'hash-wasm'
import { globalCheck } from './batch'
const storageKey = 'mycrypt.master.v1'
interface LocalStore {
  loadLocalStorage(key: string): unknown
  saveLocalStorage(key: string, value: string): void
}

// Separate from the note key derivation. The verifier never decrypts a note.
async function digest(password: string, salt: Uint8Array) {
  globalCheck(password)
  const bytes = new TextEncoder().encode('MyCrypt/master-check/v1\0' + password)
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
async function create(password: string) {
  const salt = crypto.getRandomValues(new Uint8Array(16))
  const hash = await digest(password, salt)
  return btoa(String.fromCharCode(...salt, ...hash))
}
async function verify(password: string, value: unknown) {
  if (typeof value !== 'string' || !/^[A-Za-z0-9+/]{64}$/.test(value))
    throw Error('主密码校验信息损坏')
  const bytes = Uint8Array.from(atob(value), (s) => s.charCodeAt(0))
  const result = await digest(password, bytes.slice(0, 16))
  let diff = 0
  for (let i = 0; i < 32; i++) diff |= result[i] ^ bytes[i + 16]
  if (diff) throw Error('主密码不正确')
}
export class Master {
  private session = ''
  private epoch = 0
  constructor(private store: LocalStore) {}
  private read() {
    return this.store.loadLocalStorage(storageKey)
  }
  get configured() {
    return this.read() != null
  }
  get password() {
    return this.session
  }
  get action() {
    return this.session ? '修改主密码' : this.configured ? '解锁' : '输入主密码'
  }
  get status() {
    return this.session ? '已解锁' : this.configured ? '已锁定' : '未设置'
  }
  lock() {
    this.epoch++
    this.session = ''
  }
  async enter(p: string, setup: boolean, active: () => boolean) {
    const previous = this.read(),
      epoch = this.epoch
    if (this.session || setup !== (previous == null)) throw Error('主密码状态已变化')
    const record = setup ? await create(p) : await verify(p, previous)
    if (!active() || epoch !== this.epoch || previous !== this.read())
      throw Error('主密码状态已变化')
    if (setup) this.store.saveLocalStorage(storageKey, record as string)
    this.epoch++
    this.session = p
  }
  async prepareChange(old: string, next: string) {
    const epoch = this.epoch,
      record = this.read()
    if (!this.session) throw Error('已锁定')
    await verify(old, record)
    if (old !== this.session) throw Error('主密码不正确')
    if (old === next) throw Error('新旧密码不能相同')
    const replacement = await create(next)
    // Commit only after all matching notes have been written successfully.
    return () => {
      if (epoch !== this.epoch || this.read() !== record) throw Error('主密码状态已变化')
      this.store.saveLocalStorage(storageKey, replacement)
      this.epoch++
      this.session = next
    }
  }
}
