import 'dotenv/config';
import { readFileSync } from 'node:fs';
import pg from 'pg';

const images = JSON.parse(readFileSync(new URL('../docs/menu-generated-images.json', import.meta.url), 'utf8'));
if (new Set(images.map(image => image.src)).size !== images.length) throw Error('Menu images must be unique.');
for (const image of images) {
  if (!/^\/menu\/[a-z0-9-]+\.jpg$/.test(image.src)) throw Error('Unsupported image path');
  readFileSync(new URL(`../client/public${image.src}`, import.meta.url));
}
const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
try {
  await client.query('BEGIN');
  await client.query('SELECT pg_advisory_xact_lock(7301027)');
  const owner = (await client.query("SELECT id FROM users WHERE role='owner' AND is_active ORDER BY created_at LIMIT 1")).rows[0];
  if (!owner) throw Error('An active owner is required.');
  let updated = 0;
  for (const image of images) {
    const rows = (await client.query('SELECT id,image_url FROM products WHERE name=$1 AND NOT is_archived FOR UPDATE', [image.name])).rows;
    for (const product of rows) {
      if (product.image_url === image.src) continue;
      // Preserve uploaded/externally configured photos; only replace the old shared starter pictures.
      if (!/^\/menu\/[a-z-]+\.jpg$/.test(product.image_url)) {
        console.log(`Preserved custom image: ${image.name}`); continue;
      }
      console.log(`${image.name}: ${product.image_url} -> ${image.src}`);
      if (process.argv.includes('--apply')) {
        await client.query('UPDATE products SET image_url=$1,version=version+1 WHERE id=$2', [image.src,product.id]);
        await client.query("INSERT INTO audit_logs(actor_id,action,entity_type,entity_id,details) VALUES($1,'product.updated','product',$2,$3)", [owner.id,product.id,JSON.stringify({ source:'dedicated-menu-images-v1', before:product.image_url, image_url:image.src })]);
      }
      updated++;
    }
  }
  await client.query(process.argv.includes('--apply') ? 'COMMIT' : 'ROLLBACK');
  console.log(`${process.argv.includes('--apply') ? 'Updated' : 'Would update'} ${updated} menu images.`);
} catch (error) { await client.query('ROLLBACK'); throw error; }
finally { await client.end(); }
