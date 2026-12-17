import { seal, restore, blocks } from './core'
function $(id: 'source' | 'out'): HTMLTextAreaElement
function $(id: 'pass' | 'again' | 'file' | 'folder'): HTMLInputElement
function $(id: 'lang'): HTMLSelectElement
function $(id: string): HTMLElement
function $(id: string) {
  const el = document.getElementById(id)
  if (!el) throw Error('Missing element ' + id)
  return el
}
let exact: string | null = null,
  result = '',
  filename = '',
  generation = 0,
  timer: number
const source = $('source')
function clearOutput() {
  generation++
  result = ''
  $('out').value = ''
  $('result').hidden = true
  $('msg').textContent = ''
}
function wipe() {
  resetFolder()
  $('paths').textContent = ''
  clearOutput()
  exact = null
  source.value = $('pass').value = $('again').value = $('file').value = ''
  $('name').textContent = t('Markdown 原文或密文')
}
function reset() {
  window.clearTimeout(timer)
  timer = window.setTimeout(wipe, 300000)
}
for (const event of ['input', 'pointerdown', 'keydown']) document.addEventListener(event, reset)
window.onpagehide = wipe
window.onpageshow = wipe
$('wipe').onclick = wipe
source.oninput = () => {
  exact = null
  clearOutput()
}
$('file').onchange = async () => {
  const f = $('file').files[0]
  if (!f) return
  wipe()
  const g = generation
  try {
    const buf = await f.arrayBuffer()
    if (g !== generation) return
    exact = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(buf)
    source.value = exact
    $('name').textContent = f.name
  } catch {
    $('msg').textContent = t('无法读取，请选择 UTF-8 文本')
  }
}
for (const id of ['doc', 'block', 'dec'])
  $(id).onclick = async () => {
    clearOutput()
    const g = generation
    try {
      const s = exact ?? source.value,
        p = $('pass').value,
        dec = id === 'dec'
      if (!s) throw Error('请先打开文件或输入内容')
      if (!dec && p !== $('again').value) throw Error('两次密码不一致')
      let a = source.selectionStart,
        b = source.selectionEnd
      if (id === 'doc' || (dec && a === b)) {
        a = 0
        b = s.length
      } else {
        if (a === b) throw Error('请先选中一段文字')
        const offset = (i: number) => i + (source.value.slice(0, i).match(/\n/g) || []).length
        if (s.includes('\r\n')) {
          if (s.replaceAll('\r\n', '').includes('\n') || s.replaceAll('\r\n', '').includes('\r'))
            throw Error('混合换行文件请整篇处理')
          a = offset(a)
          b = offset(b)
        }
      }
      if (!dec && blocks(s).some((x) => a < x.end && b > x.start)) throw Error('选区中已有密文')
      $('msg').textContent = t('处理中…')
      const selection = s.slice(a, b)
      const val = dec
        ? await restore(selection, p)
        : await seal(selection, p, id === 'doc' ? 'D' : 'B')
      if (g !== generation) return
      result = s.slice(0, a) + val + s.slice(b)
      filename = dec ? 'Recovered.md' : 'Encrypted.md'
      $('pass').value = $('again').value = ''
      $('msg').textContent = ''
      $('result').hidden = false
      $('title').textContent = dec
        ? t('解密结果 · 含明文')
        : id === 'block'
          ? t('局部加密 · 选区外内容不变')
          : t('整篇密文')
      $('out').value = result
      $('result').scrollIntoView()
    } catch (e) {
      if (g === generation) $('msg').textContent = errorText(e)
    }
  }
$('download').onclick = () => {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([result], { type: 'text/plain' }))
  a.download = filename
  a.click()
  window.setTimeout(() => URL.revokeObjectURL(a.href), 3000)
}

import { zipSync } from 'fflate'
import { transform } from './batch'
let folder: File[] = [],
  archive: Uint8Array | undefined
function resetFolder() {
  folder = []
  archive = undefined
  $('folder').value = ''
  $('zip').hidden = true
  $('directory').hidden = true
  $('single').hidden = false
}
$('folder').onchange = () => {
  const items = Array.from($('folder').files)
  wipe()
  folder = items.filter(
    (f) =>
      /\.md$/i.test(f.name) &&
      !f.webkitRelativePath.split('/').some((x) => x.startsWith('.') || !x || x.includes('\\')),
  )
  if (!folder.length) {
    $('msg').textContent = t('没有可处理的 Markdown 文件')
    return
  }
  $('directory').hidden = false
  $('single').hidden = true
  $('name').textContent =
    folder[0].webkitRelativePath.split('/')[0] + ' · ' + folder.length + ' Markdown'
  $('paths').textContent = folder.map((f) => f.webkitRelativePath).join('\n')
  reset()
}
for (const id of ['dirEnc', 'dirDec'])
  $(id).onclick = async () => {
    clearOutput()
    archive = undefined
    $('zip').hidden = true
    const g = generation,
      files = folder,
      p = $('pass').value,
      dec = id === 'dirDec'
    let name = ''
    try {
      if (!dec && p !== $('again').value) throw Error('两次密码不一致')
      const result = Object.create(null) as Record<string, Uint8Array>
      for (const [i, f] of files.entries()) {
        name = f.webkitRelativePath
        if (g !== generation) return
        $('msg').textContent = t('处理中…') + (i + 1) + ' / ' + files.length + ' · ' + name
        const text = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(
          await f.arrayBuffer(),
        )
        if (Object.hasOwn(result, name)) throw Error('路径重复')
        result[name] = new TextEncoder().encode(await transform(text, p, dec))
      }
      if (g !== generation) return
      archive = zipSync(result, { level: 0 })
      filename = dec ? 'Recovered.zip' : 'Encrypted.zip'
      $('msg').textContent =
        t('已完成') +
        ' ' +
        files.length +
        ' · ' +
        (dec ? t('解密副本含明文，请勿存入同步目录。') : t('请下载并核实密文副本后再备份。'))
      $('zip').hidden = false
      $('zip').textContent = t('下载') + ' ' + filename
      $('pass').value = $('again').value = ''
    } catch (e) {
      if (g === generation)
        $('msg').textContent = name + ' ' + errorText(e) + ' · ' + t('未生成压缩包')
    }
  }
$('zip').onclick = () => {
  if (!archive) return
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([new Uint8Array(archive)], { type: 'application/zip' }))
  a.download = filename
  a.click()
  window.setTimeout(() => URL.revokeObjectURL(a.href), 3000)
}

import { t, language, errorText } from './i18n'
const texts = [...document.querySelectorAll('main button,main label,main p,footer')]
  .map((el) => [el.firstChild, el.firstChild?.textContent] as const)
  .filter(([node, text]) => node && text)
const placeholders = [...document.querySelectorAll<HTMLInputElement>('[placeholder]')].map(
  (el) => [el, el.placeholder] as const,
)
function change() {
  const selected = $('lang').value
  language(selected)
  document.documentElement.lang = selected
  document.title = 'MyCrypt · ' + t('离线恢复')
  for (const [node, key] of texts) if (node && key) node.textContent = t(key)
  for (const [el, key] of placeholders) el.placeholder = t(key)
  if (!folder.length && !exact) $('name').textContent = t('Markdown 原文或密文')
  if (archive) $('zip').textContent = t('下载') + ' ' + filename
}
$('lang').onchange = change
$('lang').value = /^zh-(TW|HK|Hant)/i.test(navigator.language)
  ? 'zh-TW'
  : navigator.language.startsWith('zh')
    ? 'zh'
    : navigator.language.startsWith('ja')
      ? 'ja'
      : 'en'
change()
