import type Main from './plugin'
import {
  type SettingDefinitionRender,
  Platform,
  PluginSettingTab,
  Notice,
  Modal,
  Setting,
} from 'obsidian'
import { check } from './core'
import { t, errorText } from './i18n'
export function field(c: HTMLElement, name: string) {
  const el = c.createEl('input', { type: 'password', placeholder: t(name), cls: 'mc-field' })
  el.autocomplete = 'new-password'
  return el
}
export function option(c: HTMLElement, name: string, on = false) {
  const label = c.createEl('label', { cls: 'mc-row' })
  const input = label.createEl('input', { type: 'checkbox' })
  input.checked = on
  label.appendText(' ' + t(name))
  return input
}
export function button(
  c: HTMLElement,
  label: string,
  fn: (event: MouseEvent) => void | Promise<void>,
  cls = '',
) {
  const b = c.createEl('button', { text: t(label), cls })
  b.onclick = (event) => {
    void fn(event)
  }
  return b
}
export function credentials(c: HTMLElement, o: Main, confirm: boolean) {
  const box = c.createDiv({ cls: 'mc-fields' })
  const a = field(box, '密码'),
    b = field(box, '确认密码')
  const state = box.createDiv()
  let independent = !o.secret && !o.master.configured && o.opts.single
  const draw = () => {
    state.empty()
    a.hidden = !independent && !!o.secret
    b.hidden = !independent || !confirm
    if (independent) {
      state.createEl('p', { text: t('独立密码仅用于本次操作，不会更改主密码。') })
    } else {
      state.createEl('p', {
        text: t(
          o.secret ? '主密码已解锁' : o.master.configured ? '请解锁当前主密码' : '请先设置主密码',
        ),
      })
      if (o.opts.single)
        button(state, '使用独立密码', () => {
          independent = true
          a.value = ''
          draw()
          a.focus()
        })
    }
  }
  draw()
  return async () => {
    if (!independent) {
      if (o.secret) return o.secret
      if (!o.master.configured) throw Error('请先设置主密码')
      await o.master.enter(a.value, false, () => box.isConnected)
      o.authenticated()
      return o.secret
    }
    const p = a.value
    check(p)
    if (confirm && p !== b.value) throw Error('两次密码不一致')
    return p
  }
}
export class Preferences extends Modal {
  constructor(public owner: Main) {
    super(owner.app)
  }
  onOpen() {
    const c = this.contentEl,
      o = this.owner
    const setup = !o.master.configured
    c.createEl('h2', { text: t(setup ? '输入主密码' : '解锁') })
    c.createEl('p', {
      text: t(
        setup
          ? '首次设置本机此仓库的主密码（6–12 个字符）。已有笔记请沿用原密码。'
          : '请输入当前主密码。解锁不会更改密码。',
      ),
    })
    const a = field(c, '主密码'),
      b = setup ? field(c, '确认密码') : null
    const msg = c.createEl('p', { attr: { role: 'alert' } })
    const apply = button(
      c,
      setup ? '设置主密码' : '解锁',
      async () => {
        if (apply.disabled) return
        apply.disabled = true
        try {
          if (b && a.value !== b.value) throw Error('两次密码不一致')
          await o.master.enter(a.value, setup, () => o.prompt === this && c.isConnected)
          o.authenticated()
          this.close()
        } catch (e) {
          msg.textContent = errorText(e)
          a.select()
        } finally {
          apply.disabled = false
        }
      },
      'mod-cta',
    )
    a.focus()
    c.onkeydown = (e) => {
      if (e.key === 'Enter') apply.click()
    }
  }
  onClose() {
    this.contentEl.empty()
    this.owner.prompt = null
    this.owner.refresh()
  }
}
export class Tab extends PluginSettingTab {
  constructor(public owner: Main) {
    super(owner.app, owner)
  }
  private mounted = new Map<string, Setting>()
  redraw() {
    for (const { key, name, render } of this.rows()) {
      const row = this.mounted.get(key)
      if (!row) continue
      row.settingEl.querySelector('.mc-help-list')?.remove()
      row.clear().setName(name)
      render(row)
    }
  }
  display() {
    this.renderStandalone()
  }
  renderStandalone() {
    this.mounted.clear()
    this.containerEl.empty()
    for (const row of this.rows()) row.render(new Setting(this.containerEl).setName(row.name))
  }
  getSettingDefinitions(): SettingDefinitionRender[] {
    return this.rows()
  }
  private rows() {
    const o = this.owner
    const persist = () => {
      void o.saveData(o.opts).catch((e: unknown) => {
        new Notice(errorText(e))
      })
    }
    const rows: { key: string; name: string; render: (setting: Setting) => void }[] = []
    const add = (key: string, render: (s: Setting) => void) => {
      rows.push({
        key,
        name: t(key),
        render: (setting) => {
          this.mounted.set(key, setting)
          setting.setName(t(key))
          o.tab = this
          render(setting)
        },
      })
    }
    add('界面语言', (row) => {
      row.addDropdown((d) =>
        d
          .addOptions({
            auto: t('跟随 Obsidian'),
            zh: '简体中文',
            'zh-TW': '繁體中文',
            en: 'English',
            ja: '日本語',
          })
          .setValue(o.opts.lang)
          .onChange((v) => {
            o.opts.lang = v
            persist()
            o.translate()
            this.redraw()
          }),
      )
    })
    add('主密码', (row) => {
      row.setDesc(t(o.master.status))
      row.addButton((b) =>
        b.setButtonText(t(o.master.action)).onClick(() => {
          if (o.secret) o.group(o.app.vault.getMarkdownFiles(), 'global')
          else o.ask()
        }),
      )
      if (o.secret)
        row.addButton((b) => b.setButtonText(t('锁定并隐藏主密码')).onClick(() => o.lock()))
    })
    for (const [key, title] of [
      ['single', '允许独立密码'],
      ['startup', '启动时提示输入主密码'],
      ['screen', 'Mac 锁屏时锁定'],
    ] as const) {
      if (key === 'screen' && !Platform.isMacOS) continue
      add(title, (row) => {
        if (key === 'screen' && !o.screenAvailable) {
          row.setDesc(t('无法监听 Mac 锁屏，请手动锁定或使用闲置锁定。'))
          return
        }
        row.addToggle((toggle) =>
          toggle.setValue(o.opts[key]).onChange((value) => {
            o.opts[key] = value
            persist()
          }),
        )
      })
    }
    add('闲置后锁定', (row) => {
      row.addDropdown((d) =>
        d
          .addOptions(Object.fromEntries([1, 5, 15, 30, 60].map((n) => [n, n + ' ' + t('分钟')])))
          .setValue(String(o.opts.idle))
          .onChange((v) => {
            o.opts.idle = Number(v)
            persist()
          }),
      )
    })
    add('使用说明', (row) => {
      row.setHeading()
      const c = row.settingEl.createDiv({ cls: 'mc-help-list' })
      row.settingEl.addClass('mc-help-heading')
      for (const [topic, body] of [
        [
          '全选所有文件',
          '勾选文件夹会递归选择其中的笔记。筛选时仅影响匹配项。重置选择只取消勾选，不更改文件。',
        ],
        [
          '主密码',
          '首次设置后，本机只保存本仓库的加盐校验值。锁定会关闭查看区并清除会话密码，重启后只需输入当前密码解锁。只有修改主密码才会更新它。',
        ],
        [
          '允许独立密码',
          '首次输入两次相同的密码。建议使用 12 位随机密码。独立密码仅用于本次操作，请另行保管。',
        ],
        [
          '加密全文',
          '选中文字后加密选区。新内容可直接插入，避免先把明文写进笔记。整篇加密不保护文件名或附件。',
        ],
        [
          '解锁全文并查看',
          '在当前页查看和修改加密区域。保存时仅写回密文。切换笔记、关闭或闲置 5 分钟会丢弃未保存的编辑。',
        ],
        [
          '批量处理',
          '批量加密会把局部密文转成整篇密文。批量解密会写回明文。请先备份并暂停同步，混合密码请分组处理。',
        ],
        [
          '修改主密码',
          '扫描全库并确认后，只替换匹配的密钥包装。旧提交仍能用旧密码解密。丢失密码无法找回。',
        ],
        [
          '离线恢复',
          '从私有或公开版本包打开 MyCrypt-Offline.html，选择文件或目录并输入密码。明文副本请放在同步目录外。',
        ],
      ]) {
        const d = c.createEl('details', { cls: 'mc-help' })
        d.createEl('summary', { text: t(topic) })
        d.createEl('p', { text: t(body) })
      }
    })
    return rows
  }
  hide() {
    if (this.owner.tab === this) this.owner.tab = null
    this.mounted.clear()
    this.containerEl.empty()
  }
}
