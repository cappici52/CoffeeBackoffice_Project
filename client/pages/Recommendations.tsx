import { useState } from 'react';
import { useAuth } from '../App';
import { mutate, number, today, useResource } from '../lib';
import { Form, Input, Select, Submit, QueryState, Notice } from '../ui';
type Row={id:string;name:string;qty:number;orders:number;is_featured:boolean;is_available:boolean;is_archived:boolean};
export default function Recommendations(){
 const owner=useAuth().user.role==='owner';
 const [days,setDays]=useState('30'),[source,setSource]=useState('actual');
 const [error,setError]=useState('');
 const data=useResource<{from:string;to:string;products:Row[]}>(`/recommendations?days=${days}&source=${source}`);
 return <>
  <h2>สถิติและเมนูแนะนำ</h2>
  <p className="muted">ดูสถิติการขาย และเลือกเมนูแนะนำสำหรับหน้าขายกับเมนูลูกค้า</p>
  <div className="form-grid"><Select label="ช่วงเวลา" value={days} onChange={e=>setDays(e.target.value)}><option value="7">7 วันล่าสุด</option><option value="30">30 วันล่าสุด</option></Select><Select label="ข้อมูลสถิติ" value={source} onChange={e=>setSource(e.target.value)}><option value="actual">ยอดขายของร้าน</option><option value="demo">ข้อมูลทดลอง</option></Select></div>
  {source==='demo'?<Notice>ข้อมูลทดลองใช้ตรวจการนับและจัดอันดับ ไม่แสดงเป็นยอดขายดีให้ลูกค้า และไม่เปลี่ยนเงินหรือสต็อก</Notice>:<p className="caption muted">นับเฉพาะรายการส่งมอบและรับเงินแล้ว ตามวันที่รับเงิน ไม่รวมรายการยกเลิก คืนเงิน และออเดอร์จำลอง</p>}
  {error&&<Notice tone="danger">{error}</Notice>}
  <QueryState {...data} retry={data.reload}/>
  {data.data&&<>
   <p>{data.data.from} ถึง {data.data.to} · ขายรวม {number(data.data.products.reduce((s,p)=>s+p.qty,0))} หน่วย</p>
   {!data.data.products.some(p=>p.qty>0)&&<Notice>ยังไม่มียอดขายในช่วงนี้ เจ้าของร้านเลือกเมนูแนะนำเองได้</Notice>}
   <div className="table-scroll" tabIndex={0} role="region" aria-label="สถิติเมนู"><table><thead><tr><th>เมนู</th><th>จำนวนขาย (หน่วย)</th><th>{source==='demo'?'รายการทดลอง':'ออเดอร์'}</th><th>สถานะ</th><th>แนะนำโดยร้าน</th></tr></thead><tbody>{data.data.products.map(p=><tr key={p.id}><th scope="row">{p.name}</th><td>{number(p.qty)}</td><td>{p.orders}</td><td>{p.is_archived?'เก็บถาวร':p.is_available?'เปิดขาย':'ปิดขาย'}</td><td>{owner&&!p.is_archived?<button onClick={async()=>{try{setError('');await mutate('/recommendations/'+p.id,'PATCH',{is_featured:!p.is_featured});data.reload();}catch(e){setError(e instanceof Error?e.message:'บันทึกไม่สำเร็จ');}}}>{p.is_featured?'นำออกจากเมนูแนะนำ':'เลือกเป็นเมนูแนะนำ'}</button>:p.is_featured?'แนะนำโดยร้าน':'—'}</td></tr>)}</tbody></table></div>
   {source==='demo'&&<details className="section-details"><summary>บันทึกข้อมูลขายทดลอง</summary><Form noValidate onSave={async fd=>{await mutate('/recommendations/demo-sales','POST',{product_id:String(fd.get('product_id')),sale_date:String(fd.get('sale_date')),qty:Number(fd.get('qty')),note:String(fd.get('note'))});data.reload();}}><Select label="เมนูทดลอง" name="product_id" required><option value="">เลือกเมนู</option>{data.data.products.filter(p=>!p.is_archived).map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</Select><Input label="วันที่ขายทดลอง" name="sale_date" type="date" defaultValue={today()} max={today()} required/><Input label="จำนวน (หน่วย)" name="qty" type="number" min="1" max="10000" required/><Input label="บันทึกการทดลอง" name="note" required maxLength={1000}/><Submit>บันทึกข้อมูลทดลอง</Submit></Form></details>}
  </>}
 </>;
}
