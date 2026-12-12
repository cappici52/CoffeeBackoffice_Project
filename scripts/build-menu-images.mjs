import { readFile, mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const source = process.argv[2];
if (!source) throw Error('Usage: node scripts/build-menu-images.mjs <generated-images-directory>');
const manifestUrl = new URL('../docs/menu-generated-images.json', import.meta.url);
const images = JSON.parse(await readFile(manifestUrl, 'utf8'));
const seen = new Set();
for (const image of images) {
  if (!/^[a-z0-9-]+$/.test(image.slug) || !/^exec-[a-f0-9-]+\.png$/.test(image.generated_file)) throw Error('Invalid asset filename');
  if (seen.has(image.slug)) throw Error('Duplicate menu image slug');
  seen.add(image.slug);
  const output = new URL(`../client/public/menu/${image.slug}-ai.jpg`, import.meta.url);
  const bytes = await sharp(path.join(source, image.generated_file)).resize(640,640,{ fit:'cover' }).jpeg({ quality:86,mozjpeg:true }).toBuffer();
  await writeFile(output, bytes);
  image.src = `/menu/${image.slug}-ai.jpg`;
  image.sha256 = createHash('sha256').update(bytes).digest('hex');
  image.width = 640; image.height = 640;
}
await writeFile(manifestUrl, JSON.stringify(images,null,2)+'\n');
const tiles = await Promise.all(images.map(async(image,index)=>({ input:await sharp(fileURLToPath(new URL(`../client/public${image.src}`,import.meta.url))).resize(240,240).toBuffer(),left:index%4*240,top:Math.floor(index/4)*240 })));
await mkdir(new URL('../.local/menu-image-review/',import.meta.url),{recursive:true});
await sharp({create:{width:960,height:Math.ceil(images.length/4)*240,channels:3,background:'#161a19'}}).composite(tiles).jpeg({quality:90}).toFile(fileURLToPath(new URL('../.local/menu-image-review/contact.jpg',import.meta.url)));
console.log(`Saved ${images.length} dedicated, optimized images and review contact sheet.`);
