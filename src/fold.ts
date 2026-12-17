import { editorInfoField, editorLivePreviewField } from 'obsidian'
import { type ViewUpdate, Decoration, EditorView, ViewPlugin, WidgetType } from '@codemirror/view'
import { t } from './i18n'
class Chip extends WidgetType {
  constructor(
    public open: (info: unknown) => void,
    public title: string,
  ) {
    super()
  }
  eq(other: Chip) {
    return other.title === this.title
  }
  toDOM(view: EditorView) {
    const b = createEl('button')
    b.className = 'mc-chip'
    b.textContent = '🔒 ' + this.title
    b.onclick = (e) => {
      e.preventDefault()
      this.open(view.state.field(editorInfoField))
    }
    return b
  }
}
export function folding(open: (info: unknown) => void) {
  return ViewPlugin.fromClass(
    class {
      decorations = Decoration.none
      constructor(v: EditorView) {
        this.render(v)
      }
      update(u: ViewUpdate) {
        if (
          u.docChanged ||
          u.viewportChanged ||
          u.startState.field(editorLivePreviewField, false) !==
            u.state.field(editorLivePreviewField, false)
        )
          this.render(u.view)
      }
      render(v: EditorView) {
        if (!v.state.field(editorLivePreviewField, false)) {
          this.decorations = Decoration.none
          return
        }
        const ranges = []
        const doc = v.state.doc
        for (
          let i = doc.lineAt(v.viewport.from).number, end = doc.lineAt(v.viewport.to).number;
          i <= end;
          i++
        ) {
          const line = doc.line(i)
          for (const m of line.text.matchAll(/🔒⟦MyCrypt:[^⟦⟧\s]+⟧/gu)) {
            const start = line.from + m.index
            ranges.push(
              Decoration.replace({ widget: new Chip(open, t('已加密内容 · 点击查看')) }).range(
                start,
                start + m[0].length,
              ),
            )
          }
        }
        this.decorations = Decoration.set(ranges)
      }
    },
    {
      decorations: (p) => p.decorations,
      provide: (p) =>
        EditorView.atomicRanges.of((v) => v.plugin(p)?.decorations ?? Decoration.none),
    },
  )
}
