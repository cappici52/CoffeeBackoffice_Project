import { expect,test } from 'vitest';
import { adviseMenu } from '../client/menu-advisor.js';
import type { MenuCatalog,MenuProduct } from '../client/types.js';
const product=(id:string,name:string,price:number,category_id='drinks',sweet=false):MenuProduct=>({id,name,description:'',category_id,price_satang:price,image_url:'',is_available:true,option_groups:sweet?[{id:'g'+id,name:'ความหวาน',is_required:true,multi_select:false,options:[{id:'o1',name:'หวานปกติ',extra_price_satang:0},{id:'o2',name:'ไม่หวาน',extra_price_satang:0}]}]:[]});
const catalog:MenuCatalog={categories:[{id:'coffee',name:'กาแฟ',sort_order:1},{id:'drinks',name:'ชาและอื่น ๆ',sort_order:2},{id:'bakery',name:'เบเกอรี',sort_order:3}],products:[product('latte','ลาเต้',7500,'coffee',true),product('cocoa','โกโก้',7500,'drinks',true),product('tea','ชาไทย',6500,'drinks',true),product('croissant','ครัวซองต์',6500,'bakery'),{...product('closed','เค้ก',5000,'bakery'),is_available:false}]};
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
