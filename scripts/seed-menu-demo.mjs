import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { connectDatabase } from '../dist/db.js';
import { businessDate } from '../dist/shop/shared.js';
const db=connectDatabase(process.env.DATABASE_URL);
const marker='ชุดทดลองเมนู 30 วัน v1 (สร้างด้วยสูตร ไม่ใช่ยอดขายจริง)';
try {
 await db.transaction(async sql=>{
  await sql.query('SELECT pg_advisory_xact_lock(7301026)');
  if((await sql.query('SELECT 1 FROM menu_demo_sales WHERE note=$1 LIMIT 1',[marker])).rows.length){console.log('Demo dataset already exists; no changes.');return;}
  const owner=(await sql.query("SELECT id FROM users WHERE role='owner' AND is_active ORDER BY id LIMIT 1")).rows[0];
  if(!owner)throw Error('Create an owner first.');
  const products=(await sql.query('SELECT id FROM products WHERE NOT is_archived ORDER BY name,id LIMIT 20')).rows;
  const end=Date.parse(businessDate()+'T00:00:00Z');let count=0;
  for(let day=0;day<30;day++)for(const [index,p] of products.entries()){
   const date=new Date(end-(29-day)*86400000).toISOString().slice(0,10);
   const qty=1+((index+1)*7+day*3)%15;
   await sql.query('INSERT INTO menu_demo_sales(id,product_id,sale_date,qty,note,created_by) VALUES($1,$2,$3,$4,$5,$6)',[randomUUID(),p.id,date,qty,marker,owner.id]);count++;
  }
  console.log(`Stored ${count} synthetic menu observations over 30 days; no orders, payments or stock changed.`);
 });
}finally{await db.close();}
