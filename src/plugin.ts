import { Master } from './master'
import {
  Plugin,
  Platform,
  type Command,
  type TAbstractFile,
  type MenuItem,
  Modal,
  Notice,
  MarkdownView,
  TFile,
  TFolder,
  Menu,
  setIcon,
  getLanguage,
} from 'obsidian'
import { blocks } from './core'
import { Picker } from './scope'
import { Tab, Preferences } from './settings'
import { Panel, Cover, labels } from './view'
import { Group } from './group'
import { folding } from './fold'
import { t, language, errorText } from './i18n'

export default class Main extends Plugin {
  panel: Modal | null = null
  cover: Cover | null = null
  master: Master
  get secret() {
    return this.master.password
  }
  busy = false
  opts = { lang: 'auto', single: true, startup: false, screen: true, idle: 15 }
  prompt: Preferences | null = null
  tab: Tab | null = null
  screenAvailable = false
  last = Date.now()
  ribbon: HTMLElement
  failed = false
  commands: { key: string; command: Command }[] = []
  paint() {
    if (!this.ribbon) return
    setIcon(this.ribbon, this.failed ? 'shield-alert' : this.secret ? 'unlock' : 'lock-keyhole')
    this.ribbon.toggleClass('mc-orange', this.failed)
    this.ribbon.toggleClass('mc-green', !this.failed && !!this.secret)
    this.ribbon.setAttribute(
      'aria-label',
      'MyCrypt · ' + t(this.failed ? '密码不匹配或密文损坏' : this.master.status),
    )
  }
  refresh() {
    this.paint()
    if (this.tab?.containerEl.isConnected) this.tab.redraw()
  }
  lock() {
    this.master.lock()
    this.failed = false
    this.panel?.close()
    this.cover?.close()
    this.prompt?.close()
    this.refresh()
  }
  authenticated() {
    this.failed = false
    this.last = Date.now()
    this.refresh()
  }
  ask() {
    if (!this.secret && !this.prompt && !this.busy) {
      this.prompt = new Preferences(this)
      this.prompt.open()
    }
  }
  show(m: Modal) {
    if (this.busy) return new Notice(t('处理中…'))
    this.panel?.close()
    this.cover?.close()
    this.panel = m
    m.open()
  }
  group = (selection: TAbstractFile[], op: string) => {
    if (op === 'global' && !this.secret) {
      this.ask()
      return
    }
    if (op === 'key' && !this.opts.single) return
    this.show(new Group(this, selection, op))
  }
  pick = () => new Picker(this, this.group).open()
  prefs = () => {
    const m = new Modal(this.app),
      tab = new Tab(this, true)
    m.onOpen = () => {
      m.contentEl.appendChild(tab.containerEl)
      tab.containerEl.show()
      tab.renderStandalone()
    }
    m.onClose = () => tab.hide()
    m.open()
  }
  translate() {
    language(this.opts.lang === 'auto' ? getLanguage() : this.opts.lang)
    for (const { command, key } of this.commands) command.name = t(key)
    this.paint()
  }
  run(op: string, v: unknown) {
    try {
      if (!(v instanceof MarkdownView)) throw Error('请先切换到编辑模式')
      const e = v.editor,
        s = e.getValue(),
        list = blocks(s)
      let a = e.posToOffset(e.getCursor('from')),
        b = e.posToOffset(e.getCursor('to'))
      if (op === 'all') {
        if (!list.length) throw Error('没有找到 MyCrypt 密文')
        if (this.secret && !this.busy) {
          this.panel?.close()
          this.cover?.close()
          this.cover = new Cover(this, v, s)
          void this.cover.open(this.secret)
          return
        }
      } else {
        if (v.getMode() !== 'source') throw Error('请先切换到编辑模式')
        if (op === 'doc') {
          a = 0
          b = s.length
        }
        if (op === 'insert' && a !== b) throw Error('请先切换到编辑模式')
        if (op !== 'insert' && a === b) throw Error('请先选择非空内容')
        if (list.some((x) => a < x.end && b > x.start)) throw Error('不要重复加密')
      }
      this.show(new Panel(this, op, v, s, a, b))
    } catch (e) {
      new Notice(errorText(e))
    }
  }
  async onload() {
    this.master = new Master(this.app)
    const data: unknown = await this.loadData()
    if (data && typeof data === 'object') {
      const saved = data as Record<string, unknown>
      for (const key of ['single', 'startup', 'screen'] as const)
        if (typeof saved[key] === 'boolean') this.opts[key] = saved[key]
      if (typeof saved.lang === 'string') this.opts.lang = saved.lang
      if (typeof saved.idle === 'number' && [1, 5, 15, 30, 60].includes(saved.idle))
        this.opts.idle = saved.idle
    }
    this.translate()
    this.addSettingTab(new Tab(this))
    this.registerEditorExtension(folding((info) => this.run('all', info)))
    const add = (m: Menu, key: string, icon: string, fn: () => void | Promise<void>) =>
      m.addItem((i) =>
        i
          .setTitle(t(key))
          .setIcon(icon)
          .onClick(() => {
            void Promise.resolve(fn()).catch((e: unknown) => {
              new Notice(errorText(e))
            })
          }),
      )
    const sub = (m: Menu, fn: (menu: Menu) => void) =>
      m.addItem((i) => {
        i.setTitle('MyCrypt').setIcon('lock')
        const item = i as MenuItem & { setSubmenu?: () => Menu }
        if (item.setSubmenu) fn(item.setSubmenu())
        else
          i.onClick((e) => {
            const n = new Menu()
            fn(n)
            if ('clientX' in e) n.showAtMouseEvent(e)
            else n.showAtPosition({ x: 0, y: 0 })
          })
      })
    const items = (menu: Menu, v: unknown, context = false) => {
      if (!(v instanceof MarkdownView)) return
      const e = v.editor,
        s = e.getValue(),
        has = s.includes('⟦MyCrypt:'),
        selected = e.somethingSelected()
      if (v.getMode() === 'source' && !this.cover) {
        if (!has && s && (!context || !selected))
          add(menu, labels.doc, 'lock', () => this.run('doc', v))
        if (selected && !e.getSelection().includes('⟦MyCrypt:'))
          add(menu, labels.block, 'lock', () => this.run('block', v))
        if (!selected && !(has && s.trim().startsWith('🔒⟦MyCrypt:1:c9361a23cce51030:D:')))
          add(menu, labels.insert, 'plus', () => this.run('insert', v))
      }
      if (has && !this.cover) add(menu, labels.all, 'unlock', () => this.run('all', v))
    }
    this.ribbon = this.addRibbonIcon('lock-keyhole', 'MyCrypt', (event) => {
      const menu = new Menu(),
        v = this.app.workspace.getActiveViewOfType(MarkdownView)
      items(menu, v)
      menu.addSeparator()
      add(menu, '批量处理', 'files', this.pick)
      if (this.secret) {
        add(menu, '修改主密码', 'key', () =>
          this.group(this.app.vault.getMarkdownFiles(), 'global'),
        )
        add(menu, '锁定并隐藏主密码', 'lock', () => this.lock())
      } else {
        if (this.cover) add(menu, '关闭', 'lock', () => this.cover?.close())
        add(menu, this.master.action, 'key', () => this.ask())
      }
      add(menu, '插件设置', 'settings', this.prefs)
      menu.showAtMouseEvent(event)
    })
    this.paint()
    const register = (id: string, key: string, callback: () => void) =>
      this.commands.push({ key, command: this.addCommand({ id, name: t(key), callback }) })
    for (const [id, key] of Object.entries(labels))
      register(id, key, () => this.run(id, this.app.workspace.getActiveViewOfType(MarkdownView)))
    const conditional = (id: string, key: string, enabled: () => boolean, run: () => void) => {
      const command = this.addCommand({
        id,
        name: t(key),
        checkCallback: (checking) => {
          if (!enabled()) return false
          if (!checking) run()
          return true
        },
      })
      this.commands.push({ command, key })
    }
    conditional(
      'lock',
      '锁定并隐藏主密码',
      () => !!(this.secret || this.cover),
      () => this.lock(),
    )
    conditional(
      'setup',
      '输入主密码',
      () => !this.master.configured,
      () => this.ask(),
    )
    conditional(
      'unlock',
      '解锁',
      () => this.master.configured && !this.secret,
      () => this.ask(),
    )
    register('batch', '批量处理', this.pick)
    register('settings', '插件设置', this.prefs)
    conditional(
      'rekey',
      '修改主密码',
      () => !!this.secret,
      () => this.group(this.app.vault.getMarkdownFiles(), 'global'),
    )
    this.registerEvent(
      this.app.workspace.on('editor-menu', (menu, e, v) => {
        if (v instanceof MarkdownView) sub(menu, (m) => items(m, v, true))
      }),
    )
    const groupMenu = (menu: Menu, selection: TAbstractFile[]) =>
      sub(menu, (m) => {
        add(m, '批量加密', 'lock', () => this.group(selection, 'enc'))
        add(m, '批量解密', 'unlock', () => this.group(selection, 'dec'))
        if (this.opts.single) add(m, '修改独立密码', 'key', () => this.group(selection, 'key'))
      })
    this.registerEvent(
      this.app.workspace.on('file-menu', (menu, f) => {
        if (f instanceof TFolder) {
          if (!f.isRoot()) groupMenu(menu, [f])
          return
        }
        if (f instanceof TFile && f.extension === 'md')
          sub(menu, (m) => {
            for (const id of ['doc', 'all'] as const)
              add(m, labels[id], id === 'doc' ? 'lock' : 'unlock', async () => {
                const leaf = this.app.workspace.getLeaf()
                await leaf.openFile(f, { state: { mode: 'source' } })
                if (leaf.view instanceof MarkdownView && leaf.view.file === f)
                  this.run(id, leaf.view)
              })
          })
      }),
    )
    this.registerEvent(this.app.workspace.on('files-menu', (menu, files) => groupMenu(menu, files)))
    this.registerEvent(
      this.app.workspace.on('active-leaf-change', (leaf) => {
        if (this.cover?.view.leaf !== leaf) this.cover?.close()
        this.failed = false
        this.paint()
      }),
    )
    this.registerEvent(
      this.app.workspace.on('file-open', (f) => {
        if (this.cover?.file !== f) this.cover?.close()
      }),
    )
    const expired = () => Date.now() - this.last >= this.opts.idle * 60000
    const tick = () => {
      if (expired() && (this.secret || this.panel || this.prompt || this.cover)) this.lock()
    }
    for (const type of ['keydown', 'pointerdown', 'wheel', 'input'] as const)
      this.registerDomEvent(
        document,
        type,
        () => {
          tick()
          this.last = Date.now()
        },
        true,
      )
    this.registerInterval(window.setInterval(tick, 1000))
    const screen = () => {
      if (this.opts.screen) this.lock()
    }
    if (Platform.isMacOS) {
      type Monitor = {
        on(event: string, cb: () => void): void
        removeListener(event: string, cb: () => void): void
      }
      try {
        const remote = (
          window as Window & { require?: (name: string) => { powerMonitor?: Monitor } }
        ).require?.('@electron/remote')
        const monitor = remote?.powerMonitor
        if (monitor?.on && monitor.removeListener) {
          for (const event of ['lock-screen', 'suspend']) {
            monitor.on(event, screen)
            this.register(() => monitor.removeListener(event, screen))
          }
          this.screenAvailable = true
        }
      } catch {
        this.screenAvailable = false
      }
      if (!this.screenAvailable && this.opts.screen)
        new Notice(t('无法监听 Mac 锁屏，请手动锁定或使用闲置锁定。'))
    }
    this.app.workspace.onLayoutReady(() => {
      if (this.opts.startup) this.ask()
    })
  }
  onunload() {
    this.lock()
  }
}
