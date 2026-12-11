import type { MenuCatalog, MenuProduct } from './types.js';

export type MenuPreferences={budget?:number;kind?:'coffee'|'non_coffee'|'bakery'|'drink';sweetness?:'sweet'|'unsweet';popular?:boolean;cheap?:boolean;names?:string[]};
export type Advice={text:string;products:MenuProduct[];preferences:MenuPreferences};
const normal=(s:string)=>s.toLowerCase().replace(/[๐-๙]/g,c=>String('๐๑๒๓๔๕๖๗๘๙'.indexOf(c))).replace(/,/g,'');

export function adviseMenu(message:string,catalog:MenuCatalog,previous:MenuPreferences={}):Advice{
 const text=normal(message.trim());
 const reply=(text:string,products:MenuProduct[]=[],preferences=previous):Advice=>({text,products,preferences});
 if(!text||text.length>160)return reply('ลองบอกความชอบสั้น ๆ เช่น อยากกินของหวาน หรืองบไม่เกิน 70 บาท');
 if(/เริ่มใหม่|ล้างตัวเลือก|ล้างเงื่อนไข/.test(text))return reply('เริ่มเลือกใหม่ได้เลย อยากได้เครื่องดื่ม ขนม หรือมีงบเท่าไหร่ดี?',[],{});
 // Ingredient/allergen safety is not inferred from a name or a photograph.
 if(/แพ้|มังสวิรัติ|วีแกน|กินเจ|อาหารเจ|ไม่เอานม|ไม่ใส่นม|ไม่มีนม|ไร้คาเฟอีน|ไม่มีคาเฟอีน/.test(text))return reply('เรื่องส่วนผสมหรือสารที่ต้องหลีกเลี่ยง กรุณาให้พนักงานตรวจสูตรก่อนนะ ตอนนี้ช่วยเลือกตามประเภท รสหวาน งบประมาณ และเมนูขายดีได้');
 const p:MenuPreferences={...previous};let understood=false;
 const amount=text.match(/(?:ไม่เกิน|งบ(?:ประมาณ)?(?:ไม่เกิน)?|ราคา(?:ไม่เกิน)?)\s*([\d]+(?:\.\d{1,2})?)/)??text.match(/([\d]+(?:\.\d{1,2})?)\s*บาท/);
 if(amount){p.budget=Number(amount[1]);understood=true;}
 if(/ไม่จำกัดงบ|ทุกราคา/.test(text)){delete p.budget;understood=true;}
 if(/ไม่(?:เอา|กิน|ดื่ม|อยากกิน|อยากดื่ม)\s*(?:เมนู)?กาแฟ|ไม่ใช่กาแฟ/.test(text)){p.kind='non_coffee';delete p.names;understood=true;}
 else if(/กาแฟ|coffee/.test(text)){p.kind='coffee';delete p.names;understood=true;}
 if(/ขนม|เบเกอรี|เบเกอรี่|เบเกอรี่อะไร/.test(text)){p.kind='bakery';delete p.names;understood=true;}
 else if(/เครื่องดื่ม/.test(text)){p.kind='drink';delete p.names;understood=true;}
 if(/ไม่หวาน|ไม่เอาหวาน|ไม่เอาน้ำตาล|ไม่ใส่น้ำตาล/.test(text)){p.sweetness='unsweet';understood=true;}
 else if(/ของหวาน|หวาน|sweet/.test(text)){p.sweetness='sweet';understood=true;}
 if(/ขายดี|ยอดนิยม/.test(text)){p.popular=true;understood=true;}
 if(/ไม่ต้องขายดี|ไม่จำเป็นต้องขายดี|ทุกเมนู/.test(text)){delete p.popular;understood=true;}
 if(/ถูกที่สุด|ประหยัด/.test(text)){p.cheap=true;understood=true;}
 const names=catalog.products.filter(item=>text.includes(normal(item.name))).map(item=>item.id);
 if(names.length){p.names=names;understood=true;}
 if(!understood){
  if(/แนะนำ|อะไรดี|เลือกให้|เลือกเมนู|หิว/.test(text))understood=true;
  else return reply('ยังจับความชอบจากข้อความนี้ไม่ได้ ลองเลือกปุ่มด้านล่าง หรือบอกว่า อยากกินของหวาน ไม่เอากาแฟ หรืองบไม่เกิน 70 บาท');
 }
 const category=(product:MenuProduct)=>catalog.categories.find(c=>c.id===product.category_id)?.name??'';
 const coffee=(product:MenuProduct)=>/กาแฟ/.test(category(product))||(/กาแฟ|คาปูชิโน่|อเมริกาโน่|เอสเปรสโซ่|มอคค่า|ลาเต้|coffee|espresso|americano|cappuccino|mocha|latte/.test(normal(product.name))&&!/มัทฉะ|ชา|โกโก้|matcha|tea|cocoa/.test(normal(product.name)));
 const bakery=(product:MenuProduct)=>/เบเกอรี|ขนม|เค้ก|คุกกี้/.test(category(product))||/ครัวซองต์|เค้ก|คุกกี้|บราวนี|โดนัท|ขนม/.test(product.name);
 const options=(product:MenuProduct)=>product.option_groups.flatMap(g=>g.options.map(o=>o.name));
 const sweet=(product:MenuProduct)=>/เค้ก|คุกกี้|บราวนี|ไอศกรีม|โดนัท/.test(product.name)||options(product).some(o=>/หวาน/.test(o)&&!/ไม่หวาน|หวานน้อย/.test(o));
 const unsweet=(product:MenuProduct)=>options(product).some(o=>/ไม่หวาน|ไม่ใส่น้ำตาล/.test(o));
 const found=catalog.products.filter(item=>item.is_available&&
  (p.budget===undefined||item.price_satang<=p.budget*100)&&
  (!p.names||p.names.includes(item.id))&&
  (!p.kind||(p.kind==='coffee'?coffee(item):p.kind==='non_coffee'?!coffee(item):p.kind==='bakery'?bakery(item):/กาแฟ|ชา|เครื่องดื่ม|น้ำ/.test(category(item))))&&
  (!p.sweetness||(p.sweetness==='sweet'?sweet(item):unsweet(item)))&&
  (!p.popular||item.is_bestseller));
 found.sort((a,b)=>p.cheap?a.price_satang-b.price_satang||a.name.localeCompare(b.name):Number(!!b.is_featured)*2+Number(!!b.is_bestseller)-Number(!!a.is_featured)*2-Number(!!a.is_bestseller)||a.price_satang-b.price_satang||a.name.localeCompare(b.name));
 const summary=[p.budget!==undefined?`ไม่เกิน ${p.budget} บาท`:'',p.kind==='non_coffee'?'ไม่ใช่กาแฟ':p.kind==='coffee'?'กาแฟ':p.kind==='bakery'?'ขนม / เบเกอรี':p.kind==='drink'?'เครื่องดื่ม':'',p.sweetness==='sweet'?'เมนูรสหวานหรือปรับความหวานได้':p.sweetness==='unsweet'?'มีตัวเลือกไม่หวาน':'',p.popular?'ขายดีใน 30 วัน':''].filter(Boolean).join(' · ');
 if(!found.length)return reply(`ยังไม่มีเมนูที่เปิดขายตรงกับ${summary?' '+summary:'ที่ขอ'} ลองปรับงบหรือกดเริ่มใหม่ได้เลย`,[],p);
 return reply(`${summary?`ลองดูเมนูเหล่านี้ (${summary})`:'ลองดูเมนูเหล่านี้ที่เปิดขายอยู่'}${p.sweetness?' เลือกระดับความหวานอีกครั้งก่อนเพิ่มลงตะกร้านะ':''} ราคานี้เป็นราคาเริ่มต้น ตัวเลือกเพิ่มเติมอาจมีค่าใช้จ่าย`,found.slice(0,3),p);
}
