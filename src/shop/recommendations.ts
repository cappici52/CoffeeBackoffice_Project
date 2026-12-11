import { randomUUID } from 'node:crypto';
import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import type { Database, Sql } from '../db.js';
import { businessDate, fail, idSchema, record } from './shared.js';

// Paid and delivered quantities, excluding refunded/cancelled and simulated orders.
// Sale date is payment date in the shop timezone, consistent with cash reports.
export const salesStatsSql = `SELECT i.product_id,sum(i.qty)::integer AS qty,
 count(DISTINCT o.id)::integer AS orders
 FROM orders o JOIN order_items i ON i.order_id=o.id
 JOIN payments pay ON pay.order_id=o.id AND pay.status='paid'
 WHERE o.status='completed' AND i.status='completed' AND o.simulation_run_id IS NULL
 AND pay.simulation_run_id IS NULL
 AND (pay.paid_at AT TIME ZONE 'Asia/Bangkok')::date BETWEEN $1::date AND $2::date
 GROUP BY i.product_id`;

export function recentRange(days:number) {
 const to=businessDate();
 const from=new Date(Date.parse(to+'T00:00:00Z')-(days-1)*86400000).toISOString().slice(0,10);
 return {from,to};
}
export async function recommendationLabels(sql:Sql) {
 const {from,to}=recentRange(30);
 const stats=(await sql.query(salesStatsSql,[from,to])).rows;
 const available=(await sql.query(`SELECT c.id,p.is_featured FROM branch_catalog c JOIN products p ON p.id=c.id
 WHERE NOT c.is_archived AND c.is_available AND EXISTS(SELECT 1 FROM recipes r WHERE r.product_id=c.id)`)).rows;
 const eligible=new Set(available.map(p=>p.id));
 const top=stats.filter(s=>eligible.has(s.product_id)).sort((a,b)=>Number(b.qty)-Number(a.qty)||a.product_id.localeCompare(b.product_id)).slice(0,3);
 return Object.fromEntries(available.map(p=>[p.id,{is_featured:p.is_featured,is_bestseller:top.some(s=>s.product_id===p.id)}]));
}
export function recommendationsRouter(db:Database,auth:RequestHandler,manage:RequestHandler) {
 const r=Router();r.use('/recommendations',auth,manage);
 r.get('/recommendations',async(req,res)=>{
  const q=z.object({days:z.coerce.number().pipe(z.union([z.literal(7),z.literal(30)])).default(30),source:z.enum(['actual','demo']).default('actual')}).strict().parse(req.query);
  const {from,to}=recentRange(q.days);
  const stats=(await db.query(q.source==='actual'?salesStatsSql:`SELECT product_id,sum(qty)::integer AS qty,count(*)::integer AS orders FROM menu_demo_sales WHERE sale_date BETWEEN $1::date AND $2::date GROUP BY product_id`,[from,to])).rows;
  const products=(await db.query<{id:string;name:string;is_available:boolean;is_archived:boolean;is_featured:boolean}>(`SELECT c.id,c.name,c.is_available,c.is_archived,p.is_featured FROM branch_catalog c JOIN products p ON p.id=c.id ORDER BY c.name,c.id`)).rows;
  res.json({source:q.source,from,to,products:products.map(p=>({...p,qty:Number(stats.find(s=>s.product_id===p.id)?.qty??0),orders:Number(stats.find(s=>s.product_id===p.id)?.orders??0)})).sort((a,b)=>b.qty-a.qty||String(a["name"]).localeCompare(String(b["name"])))});
 });
 r.patch('/recommendations/:id',async(req,res)=>{
  fail(res.locals.user.role==='owner',403,'FORBIDDEN');
  const id=idSchema.parse(req.params.id),p=z.object({is_featured:z.boolean()}).strict().parse(req.body);
  await db.transaction(async sql=>{
   const saved=await sql.query('UPDATE products SET is_featured=$1,version=version+1 WHERE id=$2 AND NOT is_archived RETURNING id',[p.is_featured,id]);
   fail(saved.rows.length,404,'NOT_FOUND');
   await record(sql,res.locals.user,'menu.featured','product',id,p);
  });res.sendStatus(204);
 });
 r.post('/recommendations/demo-sales',async(req,res)=>{
  const p=z.object({product_id:idSchema,sale_date:z.iso.date().refine(d=>d<=businessDate()),qty:z.number().int().min(1).max(10000),note:z.string().trim().min(1).max(1000)}).strict().parse(req.body);
  const product=(await db.query('SELECT id FROM branch_catalog WHERE id=$1 AND NOT is_archived',[p.product_id])).rows[0];fail(product,404,'NOT_FOUND');
  const id=randomUUID();
  await db.transaction(async sql=>{
   await sql.query('INSERT INTO menu_demo_sales(id,product_id,sale_date,qty,note,created_by) VALUES($1,$2,$3,$4,$5,$6)',[id,p.product_id,p.sale_date,p.qty,p.note,res.locals.user.id]);
   await record(sql,res.locals.user,'menu.demo-sale','product',p.product_id,{id,...p});
  });res.status(201).json({id});
 });
 return r;
}
