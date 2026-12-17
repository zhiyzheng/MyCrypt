import { build } from 'esbuild'
import fs from 'node:fs'
const compile = (name, opts) =>
  build({
    entryPoints: ['src/' + name + '.ts'],
    bundle: true,
    minify: true,
    target: 'es2022',
    ...opts,
  })
await compile('plugin', {
  external: ['obsidian', '@codemirror/*'],
  format: 'cjs',
  outfile: 'main.js',
})
if (fs.existsSync('src/web.ts')) {
  const js = (await compile('web', { write: false })).outputFiles[0].text
  fs.writeFileSync(
    'MyCrypt-Offline.html',
    fs
      .readFileSync('src/page.html', 'utf8')
      .replace('/*APP*/', () => js.replaceAll('</script', '<\\/script')),
  )
}
if (fs.existsSync('src/cli.ts')) await compile('cli', { platform: 'node', outfile: 'mycrypt.cjs' })
