import words from './words.json'
export let lang = 'zh'
export function language(code: string) {
  const s = code.toLowerCase()
  lang = /^zh-(tw|hk|hant|mo)/.test(s)
    ? 'tw'
    : s.startsWith('zh')
      ? 'zh'
      : s.startsWith('ja')
        ? 'ja'
        : 'en'
}
export function t(s: string) {
  const row = words[s]
  return row ? row[['zh', 'tw', 'en', 'ja'].indexOf(lang)] : s
}
export function errorText(e: any) {
  const s = e.message
  return words[s] ? t(s) : t('操作失败，请检查文件和密码')
}
