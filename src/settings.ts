import { PluginSettingTab, Modal, Setting } from 'obsidian'
import { globalCheck } from './batch'
import { check } from './core'
import { t, errorText } from './i18n'
export function field(c: any, name: string) {
  const el = c.createEl('input', { type: 'password', placeholder: t(name), cls: 'mc-field' })
  el.autocomplete = 'new-password'
  return el
}
export function option(c: any, name: string, on = false) {
  const label = c.createEl('label', { cls: 'mc-row' })
  const input = label.createEl('input', { type: 'checkbox' })
  input.checked = on
  label.appendText(' ' + t(name))
  return input
}
export function button(c: any, label: string, fn: any, cls = '') {
  const b = c.createEl('button', { text: t(label), cls })
  b.onclick = fn
  return b
}
export function credentials(c: any, o: any, confirm: boolean, force = false) {
  const box = c.createDiv({ cls: 'mc-fields' })
  let shared = !force && !!o.secret
  const a = field(box, '密码'),
    b = field(box, '确认密码')
  const remember = option(box, '本次会话记住密码', force || !o.secret)
  remember.disabled = force || !o.opts.single
  const state = box.createDiv()
  function draw() {
    a.hidden = shared
    b.hidden = shared || (!confirm && !remember.checked)
    remember.parentElement.hidden = shared || remember.disabled
    state.empty()
    if (shared) {
      state.createEl('p', { text: t('主密码已加载') })
      if (o.opts.single)
        button(state, '使用独立密码', () => {
          shared = false
          draw()
          a.focus()
        })
    }
  }
  remember.onchange = draw
  draw()
  return () => {
    if (shared) {
      if (!o.secret) throw Error('已锁定')
      return o.secret
    }
    const p = a.value
    check(p)
    if (!b.hidden && p !== b.value) throw Error('两次密码不一致')
    if (remember.checked) {
      globalCheck(p)
      o.remember(p)
    }
    return p
  }
}
export class Preferences extends Modal {
  constructor(public owner: any) {
    super(owner.app)
  }
  onOpen() {
    const c = this.contentEl,
      o = this.owner
    c.createEl('h2', { text: t('输入主密码') })
    c.createEl('p', { text: t('密码仅保存在内存中，读取密文时才验证。') })
    const read = credentials(c, o, true, true),
      msg = c.createEl('p')
    const apply = button(
      c,
      '确认',
      () => {
        try {
          read()
          this.close()
        } catch (e) {
          msg.textContent = errorText(e)
        }
      },
      'mod-cta',
    )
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
  constructor(public owner: any) {
    super(owner.app, owner)
  }
  display() {
    const c = this.containerEl,
      o = this.owner
    c.empty()
    o.tab = this
    new Setting(c).setName(t('界面语言')).addDropdown((d) =>
      d
        .addOptions({
          auto: t('跟随 Obsidian'),
          zh: '简体中文',
          'zh-TW': '繁體中文',
          en: 'English',
          ja: '日本語',
        })
        .setValue(o.opts.lang)
        .onChange(async (v) => {
          o.opts.lang = v
          await o.saveData(o.opts)
          o.translate()
          this.display()
        }),
    )
    new Setting(c)
      .setName(t('主密码'))
      .addButton((b) =>
        b.setButtonText(t(o.secret ? '立即锁定' : '输入主密码')).onClick(() => {
          if (o.secret) o.lock()
          else o.ask()
        }),
      )
      .addButton((b) =>
        b
          .setButtonText(t('修改主密码'))
          .onClick(() => o.group(o.app.vault.getMarkdownFiles(), 'global')),
      )
    for (const [key, title] of [
      ['single', '允许独立密码'],
      ['startup', '启动时提示输入主密码'],
      ['screen', 'Mac 锁屏时锁定'],
    ]) {
      if (key === 'screen' && process.platform !== 'darwin') continue
      new Setting(c).setName(t(title)).addToggle((toggle) =>
        toggle.setValue(o.opts[key]).onChange(async (value) => {
          o.opts[key] = value
          await o.saveData(o.opts)
        }),
      )
    }
    new Setting(c).setName(t('闲置后锁定')).addDropdown((d) =>
      d
        .addOptions(Object.fromEntries([1, 5, 15, 30, 60].map((n) => [n, n + ' ' + t('分钟')])))
        .setValue(String(o.opts.idle))
        .onChange(async (v) => {
          o.opts.idle = Number(v)
          await o.saveData(o.opts)
        }),
    )
    c.createEl('h3', { text: t('使用说明') })
    for (const [topic, body] of [
      [
        '主密码',
        '输入主密码只影响本次会话，不会修改文件。绿色表示已加载，橙色表示验证失败。关闭插件或立即锁定会清除密码。',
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
  }
  hide() {
    if (this.owner.tab === this) this.owner.tab = null
    this.containerEl.empty()
  }
}
