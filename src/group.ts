import type Main from './plugin'
import { Modal, Notice, MarkdownView, type TAbstractFile, type TFile } from 'obsidian'
import { filesFor } from './scope'
import { globalCheck, transform } from './batch'
import { rotate } from './rotate'
import { t, errorText } from './i18n'
import { field, button, option, credentials } from './settings'
import { check } from './core'
type Change = { f: TFile; path: string; before: string; after: string }
export class Group extends Modal {
  closed = false
  constructor(
    public owner: Main,
    public chosen: TAbstractFile[],
    public op: string,
  ) {
    super(owner.app)
  }
  onClose() {
    this.closed = true
    this.contentEl.empty()
    if (this.owner.panel === this) this.owner.panel = null
  }
  onOpen() {
    const { owner: o, contentEl: c, op } = this,
      key = op === 'key' || op === 'global'
    const files = filesFor(this.app, this.chosen),
      paths = files.map((f) => f.path),
      targets = new Set(files)
    const vault = this.app.vault
    const active = () => !this.closed
    const guard = () => {
      if (!active()) throw Error('已锁定')
    }
    c.createEl('h2', {
      text:
        t({ global: '修改主密码', key: '修改独立密码', enc: '批量加密', dec: '批量解密' }[op]) +
        ' · ' +
        files.length,
    })
    if (!files.length && op !== 'global') return
    c.createEl('p', { text: t('请先备份并暂停同步。将原地更新以下文件。') })
    c.createEl('p', {
      text: t(
        key
          ? '只修改匹配的密文，其他内容保持原样。'
          : '批量加密会把局部密文转成整篇密文。批量解密会写回明文。请先备份并暂停同步，混合密码请分组处理。',
      ),
    })
    const list = c.createDiv({ cls: 'mc-files' })
    if (op !== 'global') paths.forEach((p) => list.createDiv({ text: p }))
    const box = c.createDiv()
    const old = key ? field(box, '原密码') : null
    const read = key ? () => old.value : credentials(box, o, op === 'enc')
    const next = key
        ? field(box, op === 'global' ? '新主密码（6–12 个字符）' : '新独立密码（6–12 个字符）')
        : null,
      confirm = key ? field(box, '确认新密码') : null
    const msg = c.createEl('p')
    const agree = option(c, '确认原地写入')
    agree.parentElement.hidden = key
    let commitChange: (() => void) | undefined
    let plan: Change[] = [],
      ready = false,
      newPass = ''
    const run = button(
      c,
      key ? (op === 'global' ? '全库扫描' : '扫描') : '确认',
      async () => {
        if (o.busy) return
        if ((ready || !key) && !agree.checked) {
          msg.textContent = t('确认原地写入')
          return
        }
        run.disabled = true
        o.busy = true
        const done: Change[] = []
        const leaves = () =>
          this.app.workspace
            .getLeavesOfType('markdown')
            .map((l) => l.view)
            .filter((v): v is MarkdownView => v instanceof MarkdownView && targets.has(v.file))
        const pathOk = (x: Pick<Change, 'f' | 'path'>) =>
          x.f.path === x.path && vault.getAbstractFileByPath(x.path) === x.f
        let current = ''
        try {
          if (!ready) {
            plan = []
            const p = await read()
            guard()
            check(p)
            if (key) {
              newPass = next.value
              globalCheck(newPass)
              if (newPass !== confirm.value) throw Error('两次密码不一致')
              if (newPass === p) throw Error('新旧密码不能相同')
              if (op === 'global') commitChange = await o.master.prepareChange(p, newPass)
              guard()
              list.empty()
            }
            for (const leaf of leaves()) {
              guard()
              await leaf.save()
            }
            let plain = 0,
              matched = 0,
              skipped = 0
            for (const [i, f] of files.entries()) {
              guard()
              current = paths[i]
              msg.textContent = t('预检') + ' ' + (i + 1) + ' / ' + files.length
              if (!pathOk({ f, path: current })) throw Error('笔记已变化，请重新打开')
              const before = await vault.read(f)
              let after: string
              if (key) {
                const result = await rotate(before, p, newPass, active)
                after = result.after
                matched += result.updated
                skipped += result.failed
                if (!result.updated && !result.failed) plain++
                else
                  list.createDiv({
                    text:
                      current +
                      ' · ' +
                      t('可修改') +
                      ' ' +
                      result.updated +
                      ' · ' +
                      t('未匹配或异常') +
                      ' ' +
                      result.failed,
                  })
              } else after = await transform(before, p, op === 'dec')
              if (after !== before) plan.push({ f, path: current, before, after })
            }
            guard()
            if (key) {
              msg.textContent =
                t('可修改') +
                ' ' +
                matched +
                ' · ' +
                t('未匹配或异常') +
                ' ' +
                skipped +
                ' · ' +
                t('未加密') +
                ' ' +
                plain
              if (!plan.length) {
                if (op !== 'global') return
                msg.textContent += ' · ' + t('没有匹配的密文，仅修改本机主密码。')
                agree.parentElement.lastChild.textContent = ' ' + t('确认仅修改主密码')
              }
              ready = true
              box.empty()
              agree.parentElement.hidden = false
              run.textContent = t('确认')
              return
            }
          }
          for (const x of plan) {
            guard()
            current = x.path
            msg.textContent = t('写入') + ' ' + (done.length + 1) + ' / ' + plan.length
            await vault.process(x.f, (s) => {
              guard()
              if (!pathOk(x) || s !== x.before) throw Error('笔记已变化，请重新打开')
              for (const l of leaves()) {
                const v = l
                if (v.file === x.f && v.editor.getValue() !== s.replace(/\r\n/g, '\n'))
                  throw Error('请先保存或关闭选中的笔记')
              }
              return x.after
            })
            done.push(x)
          }
          guard()
          commitChange?.()
          this.close()
          if (op === 'global') {
            o.authenticated()
            new Notice(t('主密码已修改'))
          }
          new Notice(
            t('已更新') +
              ' ' +
              done.length +
              ' · ' +
              t('跳过') +
              ' ' +
              (files.length - done.length),
          )
        } catch (e) {
          const failed = []
          for (const x of done.reverse()) {
            try {
              await vault.process(x.f, (s) => {
                if (!pathOk(x) || s !== x.after) throw Error()
                return x.before
              })
            } catch {
              failed.push(x.path)
            }
          }
          msg.textContent =
            current +
            ' ' +
            errorText(e) +
            ' · ' +
            (failed.length
              ? t('请检查未回滚文件') + ' ' + failed.join(', ')
              : t(done.length ? '已回滚' : '未写入'))
          new Notice(msg.textContent, 10000)
        } finally {
          o.busy = false
          run.disabled = false
        }
      },
      op === 'dec' ? 'mod-warning' : 'mod-cta',
    )
  }
}
