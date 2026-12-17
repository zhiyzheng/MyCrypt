import { t } from './i18n'
import { Modal, TFolder } from 'obsidian'
export function filesFor(app: any, selection: any[]) {
  const files = new Set<any>()
  function add(f: any) {
    if (f instanceof TFolder) f.children.forEach(add)
    else if (f?.extension?.toLowerCase() === 'md') files.add(f)
  }
  selection.forEach(add)
  return [...files].sort((a, b) => a.path.localeCompare(b.path))
}
export class Picker extends Modal {
  constructor(
    public owner: any,
    public go: any,
  ) {
    super(owner.app)
  }
  onOpen() {
    const c = this.contentEl
    c.createEl('h2', { text: t('批量处理') })
    const all = this.app.vault.getMarkdownFiles().sort((a, b) => a.path.localeCompare(b.path))
    const selected = new Set<any>()
    const query = c.createEl('input', { type: 'search', placeholder: t('按文件名或路径筛选') })
    query.addClass('mc-field')
    const tools = c.createDiv(),
      count = c.createEl('p'),
      list = c.createDiv()
    list.addClass('mc-files')
    const matches = () =>
      all.filter((x) => x.path.toLowerCase().includes(query.value.toLowerCase()))
    const refresh = () => (count.textContent = selected.size + ' / ' + all.length)
    function render() {
      list.empty()
      for (const f of matches()) {
        const row = list.createEl('label')
        row.addClass('mc-row')
        const check = row.createEl('input', { type: 'checkbox' })
        check.checked = selected.has(f)
        row.appendText(' ' + f.path)
        check.onchange = () => {
          if (check.checked) selected.add(f)
          else selected.delete(f)
          refresh()
        }
      }
      refresh()
    }
    for (const [name, fn] of [
      [t('选中筛选结果'), () => matches().forEach((x) => selected.add(x))],
      [t('整个仓库'), () => all.forEach((x) => selected.add(x))],
      [t('清空'), () => selected.clear()],
    ] as const) {
      tools.createEl('button', { text: name }).onclick = () => {
        fn()
        render()
      }
    }
    query.oninput = render
    render()
    for (const [name, op] of [
      [t('加密'), 'enc'],
      [t('解密'), 'dec'],
      [t('修改独立密码'), 'key'],
    ]) {
      if (op === 'key' && !this.owner.opts.single) continue
      c.createEl('button', { text: name }).onclick = () => {
        if (!selected.size) {
          count.textContent = t('请先选择笔记')
          return
        }
        this.close()
        this.go([...selected], op)
      }
    }
  }
}
