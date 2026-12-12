import { expect,test } from 'vitest';
import { adviseMenu } from '../client/menu-advisor.js';
import type { MenuCatalog,MenuProduct } from '../client/types.js';
const product=(id:string,name:string,price:number,category_id='drinks',sweet=false):MenuProduct=>({id,name,description:'',category_id,price_satang:price,image_url:'',is_available:true,option_groups:sweet?[{id:'g'+id,name:'ความหวาน',is_required:true,multi_select:false,options:[{id:'o1',name:'หวานปกติ',extra_price_satang:0},{id:'o2',name:'ไม่หวาน',extra_price_satang:0}]}]:[]});
const catalog:MenuCatalog={categories:[{id:'coffee',name:'กาแฟ',sort_order:1},{id:'drinks',name:'ชาและอื่น ๆ',sort_order:2},{id:'bakery',name:'เบเกอรี',sort_order:3}],products:[product('latte','ลาเต้',7500,'coffee',true),product('cocoa','โกโก้',7500,'drinks',true),product('tea','ชาไทย',6500,'drinks',true),product('croissant','ครัวซองต์',6500,'bakery'),{...product('closed','เค้ก',5000,'bakery'),is_available:false}]};
const expanded:MenuCatalog={...catalog,products:[...catalog.products,...[
 ['matcha','มัทฉะ',8500,'drinks'],['matcha-oat','มัทฉะนมโอ๊ต',10000,'drinks'],['matcha-clear','มัทฉะใส',7000,'drinks'],['matcha-espresso','มัทฉะเอสเปรสโซ่',10000,'coffee'],['cocoa-oat','โกโก้นมโอ๊ต',9000,'drinks'],['dark-cocoa','ดาร์กโกโก้',8500,'drinks']
].map(([id,name,price,category])=>({...product(String(id),String(name),Number(price),String(category),true),description:id==='matcha-clear'?'ชงน้ำกรอง':'ผสมนม',option_groups:[...product('tmp','',0,'',true).option_groups,{id:'sweet-low',name:'ความหวาน',is_required:false,multi_select:false,options:[{id:'low',name:'หวานน้อย',extra_price_satang:0}]}]}))]};

test.each(['มัทฉะนม','อยากดื่มมัทชะใส่นม','matcha milk'])('matches milk variants for %s',message=>{
 const r=adviseMenu(message,expanded);
 expect(r.products.map(i=>i.id)).toContain('matcha');
 expect(r.products.map(i=>i.id)).toContain('matcha-oat');
 expect(r.products.map(i=>i.id)).not.toContain('matcha-clear');
});
test.each(['ไม่เอาโกโก้','ไม่ชอบช็อกโกแลต','ยกเว้น cocoa'])('excludes unwanted flavors for %s',message=>{
 const r=adviseMenu(message,expanded);expect(r.products.length).toBeGreaterThan(0);
 expect(r.products.every(i=>!i.name.includes('โกโก้'))).toBe(true);
});
test('combines cravings, exclusions and a natural budget phrase',()=>{
 const r=adviseMenu('อยากกินหวาน ๆ แต่ไม่เอากาแฟ มีเงิน 70 บาท',expanded);
 expect(r.products.map(i=>i.id)).toEqual(['tea','matcha-clear']);
});
test.each(['หวานน้อย','ไม่หวานมาก','ลดหวาน'])('keeps low sugar distinct from zero sugar for %s',message=>{
 const r=adviseMenu(message+' ไม่เอากาแฟ',expanded);
 expect(r.preferences.sweetness).toBe('less_sweet');
 expect(r.products.length).toBeGreaterThan(0);
 expect(r.products.every(i=>i.option_groups.some(g=>g.options.some(o=>o.name==='หวานน้อย')))).toBe(true);
});
test('keeps flavor across follow-up budget and milk changes',()=>{
 const a=adviseMenu('มัทฉะนมโอ๊ต',expanded);
 expect(a.products.map(i=>i.id)).toEqual(['matcha-oat']);
 const b=adviseMenu('ขอเป็นนมสด',expanded,a.preferences);
 expect(b.products.map(i=>i.id)).toContain('matcha');
 expect(b.products.map(i=>i.id)).not.toContain('matcha-oat');
 const c=adviseMenu('งบไม่เกิน 90 บาท',expanded,b.preferences);
 expect(c.products.map(i=>i.id)).toEqual(['matcha']);
});
test.each(['ไม่ชอบกาแฟ','ยกเว้นกาแฟ','ไม่เอา coffee'])('understands coffee exclusion in %s',message=>{
 expect(adviseMenu(message,expanded).products.every(i=>i.category_id!=='coffee')).toBe(true);
});
test('does not mistake a milk-free description for a milk drink',()=>{
 const c={...expanded,products:expanded.products.map(i=>i.id==='matcha-clear'?{...i,description:'มัทฉะชงน้ำกรอง สูตรไม่เติมนม'}:i)};
 expect(adviseMenu('มัทฉะนม',c).products.map(i=>i.id)).not.toContain('matcha-clear');
});
test('offers different options on request and renders that response consistently',()=>{
 const a=adviseMenu('แนะนำอะไรดี',expanded);
 const b=adviseMenu('อันอื่นมีไหม',expanded,a.preferences);
 expect(b.products.length).toBeGreaterThan(0);
 expect(b.products.every(i=>!a.products.some(p=>p.id===i.id))).toBe(true);
 expect(adviseMenu('แนะนำ',expanded,b.preferences).products.map(i=>i.id)).toEqual(b.products.map(i=>i.id));
});
test('changing to bakery removes the old drink family and milk preference',()=>{
 const a=adviseMenu('มัทฉะนม',expanded);
 expect(adviseMenu('อยากกินขนมแทน',expanded,a.preferences).products.map(i=>i.id)).toEqual(['croissant']);
});
test('combines sweetness, coffee exclusion and a budget without returning closed menus',()=>{
 const r=adviseMenu('อยากกินของหวาน ไม่เอากาแฟ ไม่เกิน 70 บาท',catalog);
 expect(r.products.map(p=>p.id)).toEqual(['tea']);
 expect(r.text).toContain('ราคาเริ่มต้น');
});
test('keeps previous preferences across turns and supports reset',()=>{
 const first=adviseMenu('ไม่เอากาแฟ',catalog);
 const second=adviseMenu('งบไม่เกิน ๗๐ บาท',catalog,first.preferences);
 expect(second.preferences.kind).toBe('non_coffee');
 expect(second.products.every(p=>p.price_satang<=7000&&p.id!=='latte')).toBe(true);
 expect(adviseMenu('เริ่มใหม่',catalog,second.preferences).preferences).toEqual({});
});
test('does not manufacture bestseller, ingredient or allergy claims',()=>{
 expect(adviseMenu('ขายดี',catalog).products).toEqual([]);
 const popular={...catalog,products:catalog.products.map(p=>({...p,is_bestseller:p.id==='cocoa'}))};
 expect(adviseMenu('ขายดี',popular).products.map(p=>p.id)).toEqual(['cocoa']);
 const r=adviseMenu('แพ้นม อยากกินอะไร',catalog);
 expect(r.products).toEqual([]);expect(r.text).toContain('พนักงาน');
});
test('clarifies unsupported language and returns no matches when budget is insufficient',()=>{
 expect(adviseMenu('อากาศวันนี้ดีไหม',catalog).products).toEqual([]);
 expect(adviseMenu('อากาศวันนี้ดีไหม',catalog).text).toContain('ยังจับความชอบ');
 expect(adviseMenu('ขนม ไม่เกิน 20 บาท',catalog).products).toEqual([]);
 expect(adviseMenu('ขนม ไม่เกิน 70 บาท',catalog).products.map(p=>p.id)).toEqual(['croissant']);
});
test('uses the current price and availability instead of stored recommendations',()=>{
 const original=adviseMenu('โกโก้ไม่เกิน80บาท',catalog);expect(original.products.map(p=>p.id)).toEqual(['cocoa']);
 const updated={...catalog,products:catalog.products.map(p=>p.id==='cocoa'?{...p,price_satang:9000}:p)};
 expect(adviseMenu('โกโก้ไม่เกิน80บาท',updated).products).toEqual([]);
 expect(adviseMenu('ไม่หวาน ไม่เอากาแฟ',catalog).products.map(p=>p.id)).toEqual(['tea','cocoa']);
});
