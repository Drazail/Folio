import { copyFile, mkdir, readFile, readdir, unlink, writeFile } from 'node:fs/promises'
import { brotliCompressSync, gzipSync } from 'node:zlib'
import { build } from 'vite'

const outDir = 'dist-pages'
await build({
  mode: 'pages',
  base: './',
  envDir: false,
  envPrefix: 'VITE_GOOGLE_',
  publicDir: false,
  build: {
    outDir: outDir + '/site',
    minify: true,
    cssMinify: true,
    sourcemap: false,
    license: { fileName: 'third-party.md' },
  },
})
const site = outDir + '/site'
await copyFile('LICENSE', site + '/LICENSE.txt')

// GitHub Pages negotiates compression itself. Keep pre-encoded files outside its upload.
const html = await readFile(site + '/index.html', 'utf8')
const entry = [
  'index.html',
  ...Array.from(html.matchAll(/(?:src|href)="\.\/(assets\/[^"]+)"/g), (m) => m[1]),
]
const files = ['index.html', ...(await readdir(site + '/assets')).map((name) => 'assets/' + name)]
const encoded = outDir + '/precompressed'
await mkdir(encoded + '/assets', { recursive: true })
for (const name of await readdir(encoded + '/assets')) {
  if (/\.(js|css)\.(gz|br)$/.test(name)) await unlink(encoded + '/assets/' + name)
}
let initial = 0,
  total = 0,
  raw = 0,
  brotli = 0
for (const file of files) {
  if (!/\.(html|js|css)$/.test(file)) throw Error('Unexpected asset ' + file)
  const data = await readFile(site + '/' + file)
  const gz = gzipSync(data, { level: 9 })
  const br = brotliCompressSync(data)
  await writeFile(encoded + '/' + file + '.gz', gz)
  await writeFile(encoded + '/' + file + '.br', br)
  raw += data.length
  total += gz.length
  if (entry.includes(file)) {
    initial += gz.length
    brotli += br.length
  }
}
console.log(`Welcome page (English): ${initial} bytes gzip, ${brotli} bytes Brotli`)
console.log(`All HTML, JS and CSS: ${raw} bytes raw, ${total} bytes gzip`)
if (!entry.some((file) => file.endsWith('.js')) || initial > 100_000 || total > 150_000)
  throw Error('Check Pages entry points and compressed size budgets')
