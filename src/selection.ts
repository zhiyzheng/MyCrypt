// Branches are built only from matching Markdown files. A selection is always
// a set of actual notes, never a folder to expand again during a write.
export class Branch<T> {
  readonly folders = new Map<string, Branch<T>>()
  readonly notes: T[] = []
  readonly descendants: T[] = []
  constructor(readonly path = '') {}
}

export class NoteSelection<T extends { path: string }> {
  readonly selected = new Set<T>()
  constructor(readonly files: T[]) {}
  tree(query: string) {
    const needle = query.trim().toLowerCase()
    const root = new Branch<T>()
    for (const file of this.files) {
      if (!file.path.toLowerCase().includes(needle)) continue
      let node = root
      node.descendants.push(file)
      for (const name of file.path.split('/').slice(0, -1)) {
        let child = node.folders.get(name)
        if (!child) {
          child = new Branch<T>(node.path ? node.path + '/' + name : name)
          node.folders.set(name, child)
        }
        node = child
        node.descendants.push(file)
      }
      node.notes.push(file)
    }
    return root
  }
  mark(files: T[], checked: boolean) {
    for (const file of files) {
      if (checked) this.selected.add(file)
      else this.selected.delete(file)
    }
  }
  count(files: T[]) {
    let n = 0
    for (const file of files) if (this.selected.has(file)) n++
    return n
  }
  reset() {
    this.selected.clear()
  }
}
