import fs from 'node:fs'
import { createHash } from 'node:crypto'
import { zipSync } from 'fflate'
const json = (p) => JSON.parse(fs.readFileSync(p, 'utf8'))
const { id, version, minAppVersion } = json('manifest.json')
if (
  !/^\d+\.\d+\.\d+$/.test(version) ||
  version !== json('package.json').version ||
  json('versions.json')[version] !== minAppVersion
)
  throw Error('Check version numbers')
const dest = 'dist/' + version + '/'
fs.mkdirSync(dest, { recursive: true })
const files = {}
const plugin = ['main.js', 'manifest.json', 'styles.css']
for (const name of [
  ...plugin,
  'mycrypt.cjs',
  'MyCrypt-Offline.html',
  'README.md',
  'README.zh-CN.md',
  'CHANGELOG.md',
  'CHANGELOG.zh-CN.md',
  'PUBLISHING.zh-CN.md',
  'LICENSE',
  'LICENSES.txt',
  'PUBLISHING.md',
  'SHA256SUMS',
]) {
  if (name !== 'SHA256SUMS') files[name] = fs.readFileSync(name)
}
const bundle = (name, list) => {
  files[name] = zipSync(
    Object.fromEntries(
      list.map((key) => [(plugin.includes(key) ? id + '/' : '') + key, files[key]]),
    ),
  )
}
bundle('MyCrypt-' + version + '.zip', Object.keys(files))
bundle('mycrypt-plugin-' + version + '.zip', [...plugin, 'LICENSE', 'LICENSES.txt'])
const hashes = []
for (const [name, data] of Object.entries(files)) {
  fs.writeFileSync(dest + name, data)
  if (plugin.includes(name) || name.endsWith('.zip'))
    hashes.push(createHash('sha256').update(data).digest('hex') + '  ' + name)
}
fs.writeFileSync(dest + 'SHA256SUMS', hashes.join('\n') + '\n')
