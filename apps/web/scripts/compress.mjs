import { readdir, readFile, writeFile } from 'node:fs/promises'
import { gzip } from 'node:zlib'
import { promisify } from 'node:util'

const assets = new URL('../dist/assets/', import.meta.url)
const compress = promisify(gzip)
await Promise.all((await readdir(assets)).filter(name => /\.(js|css)$/.test(name)).map(async name => {
  const source = await readFile(new URL(name, assets))
  if (source.length < 1024) return
  const zipped = await compress(source, { level: 8 })
  if (zipped.length < source.length) await writeFile(new URL(name + '.gz', assets), zipped)
}))
