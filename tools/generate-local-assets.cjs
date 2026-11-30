const path = require('node:path')
const fs = require('node:fs/promises')
const sharp = require('../.local/image-tools/node_modules/sharp')
const dir = path.resolve(__dirname, '../apps/web/public')
async function run() {
  if (process.argv[2]) {
    await sharp(process.argv[2]).resize({ width: 1300, withoutEnlargement: true }).webp({quality: 82}).toFile(path.join(dir, 'workout-hero.webp'))
  }
  const symbol = await fs.readFile(path.join(dir, 'brand.svg'))
  for (const size of [192, 512]) {
    await sharp(symbol).resize(size, size).flatten({background:'#daf877'}).png().toFile(path.join(dir, 'icon-'+size+'.png'))
  }
}
run().catch(error => { console.error(error); process.exitCode=1 })
