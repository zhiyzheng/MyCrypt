import { NoteSelection } from './selection'
import assert from 'node:assert/strict'
export function checkSelection() {
  const files = [
    'root.md',
    'work/A.md',
    'work/nested/B.md',
    'work/nested/C.md',
    'work2/A.md',
    'daily/note.md',
  ].map((path) => ({ path }))
  const model = new NoteSelection(files)
  const tree = model.tree('')
  const a = tree.folders.get('work')!,
    b = tree.folders.get('work2')!
  assert.equal(a.descendants.length, 3)
  assert.equal(tree.notes.length, 1)
  model.mark(a.descendants, true)
  model.mark(a.folders.get('nested')!.descendants, true)
  assert.equal(model.selected.size, 3)
  model.mark(b.descendants, true)
  model.mark(tree.notes, true)
  model.mark([files[2]], false)
  assert.equal(model.count(a.descendants), 2)
  assert.equal(model.count(a.folders.get('nested')!.descendants), 1)
  assert.deepEqual([...model.selected], [files[1], files[3], files[4], files[0]])
  const matches = model.tree(' A.MD ')
  assert.equal(matches.descendants.length, 2)
  model.mark(matches.folders.get('work')!.descendants, false)
  assert.equal(model.selected.has(files[3]), true)
  assert.equal(model.selected.has(files[4]), true)
  assert.equal(model.selected.has(files[1]), false)
  assert.equal(model.tree('none').descendants.length, 0)
  model.mark(files, true)
  assert.equal(model.selected.size, files.length)
  model.reset()
  assert.equal(model.selected.size, 0)
  assert.equal(files.length, 6)
  console.info('PASS: recursive, mixed, overlapping and filtered selections, select all and reset')
}
