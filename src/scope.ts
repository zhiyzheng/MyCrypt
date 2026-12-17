import type Main from './plugin'
import { Branch, NoteSelection } from './selection'
import { t } from './i18n'
import { type App, type TAbstractFile, Modal, TFolder, TFile, setIcon } from 'obsidian'
export function filesFor(app: App, selection: TAbstractFile[]) {
  const files = new Set<TFile>()
  function add(f: TAbstractFile) {
    if (f instanceof TFolder) f.children.forEach(add)
    else if (f instanceof TFile && f.extension?.toLowerCase() === 'md') files.add(f)
  }
  selection.forEach(add)
  return [...files].sort((a, b) => a.path.localeCompare(b.path))
}
export class Picker extends Modal {
  constructor(
    public owner: Main,
    public go: Main['group'],
  ) {
    super(owner.app)
  }
  onOpen() {
    const c = this.contentEl
    c.createEl('h2', { text: t('批量处理') })
    const all = this.app.vault.getMarkdownFiles().sort((a, b) => a.path.localeCompare(b.path))
    const model = new NoteSelection(all)
    const query = c.createEl('input', {
      type: 'search',
      cls: 'mc-field',
      placeholder: t('按文件名或路径筛选'),
    })
    const tools = c.createDiv({ cls: 'mc-choose-tools' })
    const selectAll = tools.createEl('button', { text: t('全选所有文件') })
    const selectMatches = tools.createEl('button', { text: t('选中筛选结果') })
    const reset = tools.createEl('button', { text: t('重置选择') })
    const count = c.createDiv({ cls: 'mc-count', attr: { role: 'status' } })
    const list = c.createDiv({ cls: 'mc-files mc-tree' })
    const actions = c.createDiv({ cls: 'mc-choose-tools' })
    const buttons: HTMLButtonElement[] = []
    const collapsed = new Set<string>(),
      filteredCollapsed = new Set<string>()
    const initial = all.length > 150
    let root = model.tree('')
    if (initial) for (const folder of root.folders.values()) collapsed.add(folder.path)
    let updates: Array<() => void> = []
    const refresh = () => {
      const n = model.selected.size
      const matches = root.descendants
      const visible = model.count(matches)
      const outside = n - visible
      count.textContent =
        t('已选择') +
        ' ' +
        n +
        ' / ' +
        all.length +
        (query.value.trim()
          ? ' · ' + t('匹配') + ' ' + matches.length + ' · ' + t('筛选外已选') + ' ' + outside
          : '')
      selectAll.disabled = n === all.length
      selectMatches.hidden = !query.value.trim()
      selectMatches.disabled = visible === matches.length
      reset.disabled = n === 0
      for (const b of buttons) b.disabled = n === 0
      for (const update of updates) update()
    }
    function choice(row: HTMLElement, name: string, path: string, files: TFile[], folder: boolean) {
      const label = row.createEl('label', { cls: 'mc-choice', attr: { title: path } })
      const check = label.createEl('input', { type: 'checkbox', attr: { 'aria-label': path } })
      const icon = label.createSpan({ cls: 'mc-type' })
      setIcon(icon, folder ? 'folder' : 'file-text')
      label.createSpan({ text: name, cls: 'mc-name' })
      const badge = folder ? label.createSpan({ cls: 'mc-total' }) : null
      check.onchange = () => {
        model.mark(files, check.checked)
        refresh()
      }
      updates.push(() => {
        const n = model.count(files)
        check.checked = n === files.length
        check.indeterminate = n > 0 && n < files.length
        check.setAttribute('aria-checked', check.indeterminate ? 'mixed' : String(check.checked))
        if (badge) badge.textContent = n + ' / ' + files.length
      })
    }
    function draw(parent: HTMLElement, node: Branch<TFile>) {
      const hidden = query.value.trim() ? filteredCollapsed : collapsed
      for (const [name, folder] of node.folders) {
        const row = parent.createDiv({ cls: 'mc-choice-row mc-directory' })
        const toggle = row.createEl('button', {
          cls: 'clickable-icon mc-disclosure',
          attr: { 'aria-label': t('展开或折叠') + ' ' + folder.path },
        })
        choice(row, name, folder.path, folder.descendants, true)
        const children = parent.createDiv({ cls: 'mc-children' })
        function expand(open: boolean) {
          children.hidden = !open
          toggle.setAttribute('aria-expanded', String(open))
          setIcon(toggle, open ? 'chevron-down' : 'chevron-right')
          if (open && !children.childElementCount) draw(children, folder)
        }
        toggle.onclick = () => {
          if (hidden.has(folder.path)) hidden.delete(folder.path)
          else hidden.add(folder.path)
          expand(!hidden.has(folder.path))
          refresh()
        }
        expand(!hidden.has(folder.path))
      }
      for (const file of node.notes) {
        const row = parent.createDiv({ cls: 'mc-choice-row mc-note' })
        choice(row, file.name, file.path, [file], false)
      }
    }
    function render() {
      list.empty()
      updates = []
      if (root.descendants.length) draw(list, root)
      else list.createDiv({ text: t('没有匹配的笔记'), cls: 'mc-count' })
      list.scrollTop = 0
      refresh()
    }
    query.oninput = () => {
      filteredCollapsed.clear()
      root = model.tree(query.value)
      render()
    }
    selectAll.onclick = () => {
      model.mark(all, true)
      refresh()
    }
    selectMatches.onclick = () => {
      model.mark(root.descendants, true)
      refresh()
    }
    reset.onclick = () => {
      model.reset()
      refresh()
    }
    for (const [name, op] of [
      ['加密', 'enc'],
      ['解密', 'dec'],
      ['修改独立密码', 'key'],
    ]) {
      if (op === 'key' && !this.owner.opts.single) continue
      const b = actions.createEl('button', { text: t(name) })
      buttons.push(b)
      b.onclick = () => {
        if (!model.selected.size) return
        const files = all.filter((file) => model.selected.has(file))
        this.close()
        this.go(files, op)
      }
    }
    render()
    query.focus()
  }
}
