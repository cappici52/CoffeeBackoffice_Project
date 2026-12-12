import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { beforeAll,afterAll,test,expect } from 'vitest';
import { testDatabase } from './database.js';
import { migrate } from '../src/migrate.js';
import { seedOwner } from '../src/seed.js';
import { createApp } from '../src/app.js';
import { readConfig } from '../src/config.js';
import { profitReport } from '../src/shop/profit.js';
import { moveStock } from '../src/shop/shared.js';

let f:Awaited<ReturnType<typeof testDatabase>>,owner:string,app:ReturnType<typeof createApp>,cookie:string,editLot:string;
const at=(day:string)=>`2026-04-${day}T05:00:00Z`;
async function lot(cost:number|null,estimated=false){
 const ingredient=randomUUID(),id=randomUUID();
 await f.db.query("INSERT INTO ingredients(id,name,unit) VALUES($1,$2,'g')",[ingredient,'Fixture '+ingredient]);
 await f.db.query("INSERT INTO inventory_lots(id,ingredient_id,code,unit_cost_satang,cost_estimated,expires_on,expiry_kind) VALUES($1,$2,'Test',$3,$4,'2099-01-01','dated')",[id,ingredient,cost,estimated]);
 await moveStock(f.db,owner,ingredient,'receipt',5,'Test',null,null,id);
 return {id,ingredient};
}
async function order(total:number,cost:number|null,status='completed',payDay?:string,refundDay?:string,returned=false,day='01',estimated=false){
 const id=randomUUID(),stock=await lot(cost,estimated);
 await f.db.query(`INSERT INTO orders(id,request_key,request_hash,type,status,total_satang,created_by,confirmed_by,confirmed_at,completed_at,cancelled_at)
 VALUES($1,$2,'fixture','dine-in',$3,$4,$5,$5,$6,$7,$8)`,[id,randomUUID(),status,total,owner,at(day),status==='completed'?at(day):null,status==='cancelled'?at(day):null]);
 await moveStock(f.db,owner,stock.ingredient,'sale',-1,'Test',id,null,stock.id);
 if(returned)await moveStock(f.db,owner,stock.ingredient,'return',1,'Test',id,null,stock.id);
 if(payDay)await f.db.query(`INSERT INTO payments(order_id,method,amount_satang,status,paid_at,confirmed_by,refunded_at)
 VALUES($1,'cash',$2,$3,$4,$5,$6)`,[id,total,refundDay?'refunded':'paid',at(payDay),owner,refundDay?at(refundDay):null]);
 return {...stock,orderId:id};
}
beforeAll(async()=>{
 f=await testDatabase();await migrate(f.db);await seedOwner(f.db,'profit@example.com','Profit-owner-password-123');
 owner=(await f.db.query('SELECT id FROM users LIMIT 1')).rows[0]!.id;
 app=createApp(f.db,readConfig({DATABASE_URL:'postgresql://test:test@localhost/test'}));
 const login=await request(app).post('/api/auth/login').set('Origin','http://localhost:3001').send({email:'profit@example.com',password:'Profit-owner-password-123'}).expect(200);
 cookie=login.headers['set-cookie']![0]!.split(';')[0]!;
 await order(10000,2000,'completed','02');
 editLot=(await order(20000,5000,'completed',undefined,undefined,false,'01',true)).id;
 await order(5000,1000,'pending','01');
 await order(8000,1500,'cancelled','01','01');
 await order(9000,null,'cancelled',undefined,undefined,true);
 const waste=await lot(500);await moveStock(f.db,owner,waste.ingredient,'waste',-1,'Test',null,null,waste.id);
 await f.db.query("UPDATE stock_movements SET created_at=$1 WHERE type='waste' AND ingredient_id=$2",[at('01'),waste.ingredient]);
 await f.db.query("INSERT INTO operating_expenses(id,date,category,amount_satang,note,created_by,request_key) VALUES($1,'2026-04-01','Rent',3000,'Test',$2,$3)",[randomUUID(),owner,randomUUID()]);
 await f.db.query("INSERT INTO operating_expenses(id,date,category,amount_satang,note,created_by,request_key,voided_at,void_reason) VALUES($1,'2026-04-01','Void',700,'Test',$2,$3,now(),'Test void')",[randomUUID(),owner,randomUUID()]);
},60000);
afterAll(async()=>{await f?.close();});

test('recognizes deliveries including unpaid sales, withholds advances, counts waste once and excludes returned cancelled stock',async()=>{
 const p=await profitReport(f.db,'2026-04-01','2026-04-01');
 expect(Number(p.gross_sales_satang)).toBe(30000);
 expect(Number(p.refunds_satang)).toBe(0);
 expect(Number(p.cost_of_sales_satang)).toBe(7000);
 expect(Number(p.waste_satang)).toBe(2000);
 expect(p.gross_profit_satang).toBe(23000);
 expect(p.operating_profit_satang).toBe(18000);
 expect(Number(p.receivables_satang)).toBe(30000);
 expect(p.complete).toBe(true);expect(p.estimated).toBe(true);
 expect(Number(p.estimated_cost_satang)).toBe(5000);
});
test('reports cash by payment date independently from sales and reconstructs outstanding delivery balances',async()=>{
 const r=await request(app).get('/api/operating-expenses/summary?date_from=2026-04-01&date_to=2026-04-01').set('Cookie',cookie).expect(200);
 expect(Number(r.body.cash.received_satang)).toBe(13000);expect(Number(r.body.cash.refunded_satang)).toBe(8000);
 const p=await profitReport(f.db,'2026-04-02','2026-04-02');
 expect(p.net_sales_satang).toBe(0);expect(Number(p.receivables_satang)).toBe(20000);
});
test('refunds an earlier completed sale in the refund period without charging its material cost twice',async()=>{
 await order(6000,1200,'completed','03','04',false,'03');
 const day3=await profitReport(f.db,'2026-04-03','2026-04-03');expect(day3.net_sales_satang).toBe(6000);expect(Number(day3.cost_of_sales_satang)).toBe(1200);
 const day4=await profitReport(f.db,'2026-04-04','2026-04-04');expect(day4.net_sales_satang).toBe(-6000);expect(Number(day4.cost_of_sales_satang)).toBe(0);expect(day4.operating_profit_satang).toBe(-6000);
});
test('flags unknown material costs instead of treating the result as complete',async()=>{
 await order(4000,null,'completed',undefined,undefined,false,'05');
 const p=await profitReport(f.db,'2026-04-05','2026-04-05');expect(p.complete).toBe(false);expect(Number(p.missing_cost_records)).toBe(1);
});
test('rounds subtotal costs to satang before computing the displayed profit',async()=>{
 await order(10000,3026.75,'completed',undefined,undefined,false,'09');
 const p=await profitReport(f.db,'2026-04-09','2026-04-09');
 expect(Number(p.cost_of_sales_satang)).toBe(3027);
 expect(p.gross_profit_satang).toBe(6973);
 expect(p.operating_profit_satang).toBe(6973);
});
test('still warns when a reference estimate is recorded as zero',async()=>{
 await order(10000,0,'completed',undefined,undefined,false,'10',true);
 const p=await profitReport(f.db,'2026-04-10','2026-04-10');
 expect(p.estimated).toBe(true);expect(Number(p.estimated_cost_satang)).toBe(0);
});
test('uses Bangkok delivery dates at midnight boundaries',async()=>{
 const o=await order(7000,500,'completed',undefined,undefined,false,'07');
 const orderId=(await f.db.query('SELECT ref_order_id FROM stock_movements WHERE lot_id=$1 AND type=\'sale\'',[o.id])).rows[0]!.ref_order_id;
 await f.db.query("UPDATE orders SET completed_at='2026-04-06T17:00:00Z' WHERE id=$1",[orderId]);
 expect((await profitReport(f.db,'2026-04-06','2026-04-06')).net_sales_satang).toBe(0);
 expect((await profitReport(f.db,'2026-04-07','2026-04-07')).net_sales_satang).toBe(7000);
});
test('keeps synthetic sales out of the operating result and cash summary',async()=>{
 const run=randomUUID();await f.db.query("INSERT INTO shop_simulation_runs(id,date_from,date_to,seed,status,created_by) VALUES($1,'2026-04-08','2026-04-08',1,'complete',$2)",[run,owner]);
 const o=await order(99000,100,'completed','08',undefined,false,'08');
 const orderId=(await f.db.query("SELECT ref_order_id FROM stock_movements WHERE lot_id=$1 AND type='sale'",[o.id])).rows[0]!.ref_order_id;
 await f.db.query('UPDATE orders SET simulation_run_id=$1 WHERE id=$2',[run,orderId]);
 await f.db.query('UPDATE payments SET simulation_run_id=$1 WHERE order_id=$2',[run,orderId]);
 const r=await request(app).get('/api/operating-expenses/summary?date_from=2026-04-08&date_to=2026-04-08').set('Cookie',cookie).expect(200);
 expect(r.body.profit.net_sales_satang).toBe(0);expect(Number(r.body.cash.received_satang)).toBe(0);
});
test('corrects depleted lot prices with version protection and audit, without changing stock',async()=>{
 const used=(await f.db.query('SELECT ingredient_id,remaining_qty FROM inventory_lots WHERE id=$1',[editLot])).rows[0]!;
 await moveStock(f.db,owner,used.ingredient_id,'waste',-Number(used.remaining_qty),'Test depleted lot',null,null,editLot);
 const before=JSON.stringify((await f.db.query('SELECT ingredient_id,current_stock FROM branch_stock ORDER BY ingredient_id')).rows);
 const send=(body:object)=>request(app).post('/api/inventory-lots/'+editLot+'/cost').set('Origin','http://localhost:3001').set('Cookie',cookie).send(body);
 const body={unit_cost_satang:4500,cost_estimated:false,expected_version:1,reference:'Invoice fixture'};
 await send({...body,reference:''}).expect(400);
 await send(body).expect(204);await send(body).expect(409);
 const history=await request(app).get('/api/inventory-lots/'+editLot+'/cost-history').set('Cookie',cookie).expect(200);
 const all=await request(app).get('/api/inventory-lots?include_empty=true').set('Cookie',cookie).expect(200);
 expect(all.body.lots.some((l:{id:string})=>l.id===editLot)).toBe(true);
 expect(history.body.history[0].details.after.unit_cost_satang).toBe(4500);
 expect(JSON.stringify((await f.db.query('SELECT ingredient_id,current_stock FROM branch_stock ORDER BY ingredient_id')).rows)).toBe(before);
 const p=await profitReport(f.db,'2026-04-01','2026-04-01');expect(Number(p.cost_of_sales_satang)).toBe(6500);expect(p.estimated).toBe(false);
});
