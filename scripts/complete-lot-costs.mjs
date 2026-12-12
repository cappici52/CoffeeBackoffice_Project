import 'dotenv/config';
import pg from 'pg';
import { mkdir, writeFile } from 'node:fs/promises';

// Explicitly approved reference-price completion. No stock or sale writes.
const branch='00000000-0000-4000-8000-000000000016';
const db=new pg.Client({connectionString:process.env.DATABASE_URL});
await db.connect();
try {
 await db.query('BEGIN');
 await db.query('SELECT pg_advisory_xact_lock(7301028)');
 const rows=(await db.query(`SELECT l.id,l.code,l.remaining_qty,l.unit_cost_satang,i.name,i.unit,i.cost_satang
 FROM inventory_lots l JOIN ingredients i ON i.id=l.ingredient_id
 WHERE l.branch_id=$1 AND l.unit_cost_satang IS NULL ORDER BY i.name,l.id FOR UPDATE OF l,i`,[branch])).rows;
 if(rows.some(r=>Number(r.cost_satang)<=0))throw Error('Missing positive reference price. Review before completing costs.');
 const apply=process.argv.includes('--apply');
 const report={recorded_at:new Date().toISOString(),basis:'Approved estimate from ingredient reference price; not verified purchase cost',apply,lots:rows};
 console.log(JSON.stringify(report,null,2));
 if(apply&&rows.length){
  const owner=(await db.query("SELECT id FROM users WHERE role='owner' AND is_active ORDER BY created_at LIMIT 1")).rows[0];
  if(!owner)throw Error('An active owner is required');
  const snapshot=(await db.query('SELECT ingredient_id,current_stock,version FROM branch_stock WHERE branch_id=$1 ORDER BY ingredient_id',[branch])).rows;
  await mkdir('.local/cost-completion',{recursive:true});
  const file='.local/cost-completion/'+Date.now()+'.json';
  await writeFile(file,JSON.stringify({...report,stock_before:snapshot},null,2));
  for(const row of rows){
   await db.query('UPDATE inventory_lots SET unit_cost_satang=$1,cost_estimated=true WHERE id=$2 AND branch_id=$3 AND unit_cost_satang IS NULL',[row.cost_satang,row.id,branch]);
   await db.query(`INSERT INTO audit_logs(branch_id,actor_id,action,entity_type,entity_id,details)
   VALUES($1,$2,'lot.cost_estimated','inventory_lot',$3,$4)`,[branch,owner.id,row.id,JSON.stringify({previous_cost_satang:null,unit_cost_satang:row.cost_satang,cost_estimated:true,basis:'ingredient reference price',user_approved:true,snapshot:file})]);
  }
  const after=(await db.query('SELECT ingredient_id,current_stock,version FROM branch_stock WHERE branch_id=$1 ORDER BY ingredient_id',[branch])).rows;
  if(JSON.stringify(snapshot)!==JSON.stringify(after))throw Error('Stock changed unexpectedly; rollback');
 }
 await db.query(apply?'COMMIT':'ROLLBACK');
 console.log(`${apply?'Completed':'Previewed'} ${rows.length} estimated lot costs. Stock quantities unchanged.`);
}catch(e){await db.query('ROLLBACK');throw e;}finally{await db.end();}
