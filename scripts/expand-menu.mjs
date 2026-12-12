import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { readFileSync } from 'node:fs';

const generatedImages = JSON.parse(readFileSync(new URL('../docs/menu-generated-images.json', import.meta.url), 'utf8'));

// Explicit catalog operation, not a migration or a sales/stock seed.
const milk = (main, qty, milkName = 'นมสด', milkQty = 150) => ({ [main]: qty, [milkName]: milkQty, 'น้ำกรอง': 30, 'น้ำเชื่อม': 10, 'แก้วและฝา': 1 });
const definitions = [
  ['มอคค่า', 'กาแฟ', 85, 'cocoa', { ...milk('เมล็ดกาแฟ', 18), 'ผงโกโก้': 10 }, 'กาแฟผสมโกโก้และนมสด'],
  ['มัทฉะเอสเปรสโซ่', 'กาแฟ', 100, 'matcha', { ...milk('ผงมัทฉะ', 4), 'เมล็ดกาแฟ': 18 }, 'มัทฉะนมสดเพิ่มช็อตเอสเปรสโซ่'],
  ['ชาไทยเอสเปรสโซ่', 'กาแฟ', 85, 'thai-tea', { ...milk('ผงชาไทย', 8), 'เมล็ดกาแฟ': 18, 'น้ำกรอง': 100 }, 'ชาไทยนมสดผสมเอสเปรสโซ่'],
  ['ดาร์กโกโก้', 'ชาและอื่น ๆ', 85, 'cocoa', milk('ผงโกโก้', 22), 'โกโก้เข้มข้นเพิ่มปริมาณผงโกโก้'],
  ['นมสด', 'ชาและอื่น ๆ', 50, 'latte', { 'นมสด': 200, 'น้ำเชื่อม': 10, 'แก้วและฝา': 1 }, 'นมสด ปรับระดับความหวานได้'],
  ['มัทฉะใส', 'ชาและอื่น ๆ', 70, 'matcha', { 'ผงมัทฉะ': 4, 'น้ำกรอง': 180, 'น้ำเชื่อม': 10, 'แก้วและฝา': 1 }, 'มัทฉะชงน้ำกรอง สูตรไม่เติมนม'],
  ['ลาเต้นมโอ๊ต', 'กาแฟ', 90, 'latte', milk('เมล็ดกาแฟ', 18, 'นมโอ๊ต'), 'ลาเต้ใช้นมโอ๊ตแทนนมสด'],
  ['คาปูชิโน่นมโอ๊ต', 'กาแฟ', 90, 'cappuccino', milk('เมล็ดกาแฟ', 18, 'นมโอ๊ต', 130), 'คาปูชิโน่ใช้นมโอ๊ตแทนนมสด'],
  ['มอคค่านมโอ๊ต', 'กาแฟ', 100, 'cocoa', { ...milk('เมล็ดกาแฟ', 18, 'นมโอ๊ต'), 'ผงโกโก้': 10 }, 'กาแฟโกโก้ผสมนมโอ๊ต'],
  ['ชาไทยนมโอ๊ต', 'ชาและอื่น ๆ', 80, 'thai-tea', { ...milk('ผงชาไทย', 8, 'นมโอ๊ต', 120), 'น้ำกรอง': 100 }, 'ชาไทยใช้นมโอ๊ตแทนนมสด'],
  ['มัทฉะนมโอ๊ต', 'ชาและอื่น ๆ', 100, 'matcha', milk('ผงมัทฉะ', 4, 'นมโอ๊ต', 160), 'มัทฉะลาเต้ผสมนมโอ๊ต'],
  ['โกโก้นมโอ๊ต', 'ชาและอื่น ๆ', 90, 'cocoa', milk('ผงโกโก้', 15, 'นมโอ๊ต'), 'โกโก้ผสมนมโอ๊ต'],
];
const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
try {
  await client.query('BEGIN');
  await client.query('SELECT pg_advisory_xact_lock(7301027)');
  const categories = new Map((await client.query('SELECT id,name FROM categories')).rows.map(r => [r.name, r.id]));
  const ingredients = new Map((await client.query('SELECT id,name FROM ingredients WHERE is_active')).rows.map(r => [r.name, r.id]));
  const owner = (await client.query("SELECT id FROM users WHERE role='owner' AND is_active ORDER BY created_at LIMIT 1")).rows[0];
  if (!owner) throw Error('An active owner is required.');
  const existing = new Set((await client.query('SELECT name FROM products')).rows.map(r => r.name));
  for (const [name, category, , , recipe] of definitions) {
    if (!categories.has(category)) throw Error(`Missing category: ${category}`);
    for (const ingredient of Object.keys(recipe)) if (!ingredients.has(ingredient)) throw Error(`Missing ingredient for ${name}: ${ingredient}`);
  }
  const pending = definitions.filter(([name]) => !existing.has(name));
  console.log(JSON.stringify({ apply: process.argv.includes('--apply'), existing: existing.size, additions: pending.map(([name,,price]) => ({ name, price })) }, null, 2));
  if (!process.argv.includes('--apply')) { await client.query('ROLLBACK'); }
  else {
    for (const [name, category, price, photo, recipe, description] of pending) {
      const id = randomUUID();
      const image = generatedImages.find(image => image.name === name);
      if (!image) throw Error(`Missing dedicated image for ${name}`);
      await client.query("INSERT INTO products(id,category_id,name,description,price_satang,image_url,station) VALUES($1,$2,$3,$4,$5,$6,'bar')", [id,categories.get(category),name,description,price*100,image.src]);
      await client.query('INSERT INTO recipes(product_id) VALUES($1)', [id]);
      for (const [ingredient,qty] of Object.entries(recipe)) await client.query('INSERT INTO recipe_ingredients(product_id,ingredient_id,qty) VALUES($1,$2,$3)',[id,ingredients.get(ingredient),qty]);
      const steps = ['ตวงวัตถุดิบตามสูตร เลือกชนิดนมให้ตรงชื่อเมนู', 'สกัดกาแฟหรือชงส่วนผสมตามสูตร แล้วผสมกับนมถ้ามี ปรับน้ำเชื่อมตามตัวเลือก', 'ตรวจชื่อเมนู ระดับความหวาน และหมายเหตุลูกค้าก่อนเสิร์ฟ'];
      for (const [n,instruction] of steps.entries()) await client.query('INSERT INTO recipe_steps(product_id,step_no,instruction) VALUES($1,$2,$3)',[id,n+1,instruction]);
      const group = randomUUID();
      await client.query("INSERT INTO product_option_groups(id,product_id,name,is_required,multi_select,sort_order) VALUES($1,$2,'ความหวาน',true,false,0)",[group,id]);
      for (const [n,[label,qty]] of [['หวานปกติ',10],['หวานน้อย',5],['ไม่หวาน',0],['หวานมาก',20]].entries()) {
        await client.query('INSERT INTO product_options(id,group_id,name,ingredient_id,ingredient_qty,replaces_ingredient_id,sort_order) VALUES($1,$2,$3,$4,$5,$4,$6)',[randomUUID(),group,label,ingredients.get('น้ำเชื่อม'),qty,n]);
      }
      await client.query("INSERT INTO audit_logs(actor_id,action,entity_type,entity_id,details) VALUES($1,'product.created','product',$2,$3)",[owner.id,id,JSON.stringify({ name, source:'expand-menu-v1',price_satang:price*100 })]);
    }
    await client.query('COMMIT');
    console.log(`Added ${pending.length} menus with recipes and sweetness options. Existing products, stock, sales and popularity unchanged.`);
  }
} catch (error) { await client.query('ROLLBACK'); throw error; }
finally { await client.end(); }
