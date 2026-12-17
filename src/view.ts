import type Main from './plugin'
import { type TFile, type MarkdownView, Menu, Modal, Notice } from 'obsidian'
import { blocks, seal, unlock } from './core'
import { t, errorText } from './i18n'
import { credentials, field, button } from './settings'
export const labels: Record<string, string> = {
  doc: '加密全文',
  insert: '插入加密内容',
  block: '加密选中内容',
  all: '解锁全文并查看',
}
export class Panel extends Modal {
  closed = false
  op: string
  file: TFile | null
  constructor(
    public owner: Main,
    op: string,
    public view: MarkdownView,
    public s: string,
    public a: number,
    public b: number,
  ) {
    super(owner.app)
    this.op = op
    this.file = view.file
  }
  valid() {
    const v = this.view
    return (
      !this.closed && v.leaf.view === v && v.file === this.file && v.editor.getValue() === this.s
    )
  }
  onOpen() {
    const c = this.contentEl,
      o = this.owner,
      read = this.op === 'all'
    c.createEl('h2', { text: t(labels[this.op]) })
    if (!read && this.op !== 'insert')
      c.createEl('p', { text: t('已有明文可能保留在撤销记录、快照或 Git 历史中。') })
    const pass = credentials(c, o, !read)
    const area = c.createEl('textarea', { cls: 'mc-area', placeholder: t('请输入内容') })
    area.hidden = this.op !== 'insert'
    area.spellcheck = false
    const msg = c.createEl('p')
    const save = button(
      c,
      read ? '解锁' : '加密保存',
      async () => {
        save.disabled = true
        area.readOnly = true
        try {
          const p = await pass()
          if (!this.valid()) throw Error('笔记已变化，请重新打开')
          if (read) {
            const cover = new Cover(o, this.view, this.s)
            this.close()
            o.cover = cover
            await cover.open(p)
            return
          }
          const plain = area.hidden ? this.s.slice(this.a, this.b) : area.value
          if (!plain) throw Error('请输入内容')
          const raw = await seal(plain, p, this.op === 'doc' ? 'D' : 'B')
          if (!this.valid()) throw Error('笔记已变化，请重新打开')
          const e = this.view.editor
          e.replaceRange(raw, e.offsetToPos(this.a), e.offsetToPos(this.b))
          this.close()
          new Notice(t('已保存'))
        } catch (e) {
          msg.textContent = errorText(e)
        } finally {
          save.disabled = false
          area.readOnly = false
        }
      },
      'mod-cta',
    )
  }
  onClose() {
    this.closed = true
    this.contentEl.empty()
    this.s = ''
    if (this.owner.panel === this) this.owner.panel = null
  }
}
export class Cover {
  file: TFile | null
  root: HTMLElement
  timer: number
  parts: (ReturnType<typeof blocks>[number] & {
    el: HTMLElement
    key?: string
    text?: string
    mode?: string
    area?: HTMLTextAreaElement
  })[] = []
  closed = false
  constructor(
    public owner: Main,
    public view: MarkdownView,
    public source: string,
  ) {
    this.file = view.file
  }
  valid() {
    return (
      !this.closed &&
      this.root.isConnected &&
      this.view.file === this.file &&
      this.view.leaf.view === this.view &&
      this.view.editor.getValue() === this.source
    )
  }
  close() {
    this.closed = true
    window.clearTimeout(this.timer)
    this.root?.empty()
    this.root?.remove()
    this.parts = []
    this.source = ''
    if (this.owner.cover === this) this.owner.cover = null
  }
  async open(p: string) {
    const r = (this.root = this.view.contentEl.createDiv({ cls: 'mc-cover' }))
    const reset = () => {
      window.clearTimeout(this.timer)
      this.timer = window.setTimeout(() => this.close(), 300000)
    }
    reset()
    r.oninput = r.onpointerdown = r.onkeydown = reset
    const bar = r.createDiv({ cls: 'mc-bar' }),
      title = bar.createEl('strong', { text: t('处理中…') })
    const edit = button(bar, '编辑', () => {
      edit.hidden = true
      save.hidden = false
      more.hidden = true
      for (const b of this.parts)
        if (b.key) {
          b.el.empty()
          b.area = b.el.createEl('textarea')
          b.area.spellcheck = false
          b.area.value = b.text
        } else b.el.hidden = true
    })
    const save = button(
      bar,
      '加密保存',
      async () => {
        save.disabled = true
        try {
          for (const b of this.parts) if (b.area) b.area.readOnly = true
          const output = await this.compose(true)
          if (this.valid()) {
            this.view.editor.setValue(output)
            this.close()
            new Notice(t('已保存'))
          } else throw Error('笔记已变化，请重新打开')
        } catch (e) {
          new Notice(errorText(e))
        } finally {
          for (const b of this.parts) if (b.area) b.area.readOnly = false
          save.disabled = false
        }
      },
      'mod-cta',
    )
    const more = button(bar, '更多操作', (event: MouseEvent) => {
      const m = new Menu()
      for (const name of ['复制全文', '导出解密副本', '永久解密全文'])
        m.addItem((i) =>
          i.setTitle(t(name)).onClick(async () => {
            try {
              if (!this.valid() || !this.parts.every((b) => b.key)) throw Error('先解锁全部区域')
              if (!(await this.confirmExport(name)) || !this.valid()) return
              const out = await this.compose(false)
              if (!this.valid()) return
              if (name === '复制全文') {
                await navigator.clipboard.writeText(out)
                new Notice(t('已复制'))
              } else if (name === '导出解密副本') {
                const a = createEl('a')
                a.href = URL.createObjectURL(new Blob([out], { type: 'text/plain' }))
                a.download = (this.file?.basename ?? 'MyCrypt') + '.decrypted.md'
                a.click()
                window.setTimeout(() => URL.revokeObjectURL(a.href), 3000)
              } else {
                this.view.editor.setValue(out)
                this.close()
              }
            } catch (e) {
              new Notice(errorText(e))
            }
          }),
        )
      m.showAtMouseEvent(event)
    })
    edit.hidden = save.hidden = more.hidden = true
    button(bar, '关闭', () => this.close())
    const refresh = () => {
      const count = this.parts.filter((b) => b.key).length
      title.textContent = t('已解锁') + ' ' + count + ' / ' + this.parts.length
      edit.hidden = !count
      more.hidden = count !== this.parts.length
      this.owner.failed = count !== this.parts.length
      this.owner.paint()
    }
    let i = 0
    for (const b of blocks(this.source)) {
      r.createDiv({ cls: 'mc-plain', text: this.source.slice(i, b.start) })
      this.parts.push({ ...b, el: r.createDiv({ cls: 'mc-private' }) })
      i = b.end
    }
    r.createDiv({ cls: 'mc-plain', text: this.source.slice(i) })
    for (const b of this.parts) {
      if (!this.valid()) {
        this.close()
        return
      }
      const reveal = async (key: string) => {
        const x = await unlock(b.raw, key)
        if (!this.valid()) return
        b.key = key
        b.mode = x.mode
        b.text = x.text
        b.el.empty()
        b.el.textContent = b.text
      }
      try {
        await reveal(p)
      } catch {
        if (this.closed) return
        b.el.createDiv({ text: t('无法解锁此区域') })
        if (this.owner.opts.single) {
          const input = field(b.el, '输入密码')
          const retry = button(b.el, '解锁', async () => {
            retry.disabled = true
            try {
              await reveal(input.value)
              if (!this.closed && save.hidden) refresh()
            } catch {
              new Notice(t('密码不匹配或密文损坏'))
            } finally {
              retry.disabled = false
            }
          })
        }
      }
    }
    if (!this.closed) refresh()
  }
  private confirmExport(name: string) {
    return new Promise<boolean>((resolve) => {
      const modal = new Modal(this.owner.app)
      modal.setTitle(t(name))
      modal.contentEl.createEl('p', { text: t('明文可能被同步或备份。确认继续？') })
      button(modal.contentEl, '关闭', () => modal.close())
      button(
        modal.contentEl,
        '确认',
        () => {
          resolve(true)
          modal.close()
        },
        'mod-warning',
      )
      modal.onClose = () => resolve(false)
      modal.open()
    })
  }
  async compose(encrypt: boolean) {
    let out = '',
      i = 0
    for (const b of this.parts) {
      if (!this.valid()) throw Error('笔记已变化，请重新打开')
      out += this.source.slice(i, b.start)
      out += encrypt
        ? b.area && b.area.value !== b.text
          ? await seal(b.area.value, b.key, b.mode)
          : b.raw
        : b.text
      i = b.end
    }
    return out + this.source.slice(i)
  }
}
