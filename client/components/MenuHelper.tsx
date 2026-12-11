import './MenuHelper.css';
import { useEffect, useRef, useState } from 'react';
import { MessageCircle, Send } from 'lucide-react';
import type { MenuCatalog, MenuProduct } from '../types';
import { adviseMenu, type Advice, type MenuPreferences } from '../menu-advisor';
import { money } from '../lib';
import { Modal } from '../ui';
import { MenuPhoto } from './MenuPhoto';

const shortcuts=['อยากกินของหวาน','ไม่เอากาแฟ','งบไม่เกิน 70 บาท','มีเมนูขายดีไหม'];
export function MenuHelper({catalog,locked,onChoose}:{catalog:MenuCatalog;locked:boolean;onChoose:(product:MenuProduct)=>void}){
 const [open,setOpen]=useState(false),[message,setMessage]=useState('');
 const [history,setHistory]=useState<{question:string;answer:Advice}[]>([]);
 const [preferences,setPreferences]=useState<MenuPreferences>({});
 const end=useRef<HTMLDivElement>(null);
 useEffect(()=>{if(open)end.current?.scrollIntoView({block:'nearest'});},[open,history]);
 function send(value:string){if(!value.trim())return;const answer=adviseMenu(value,catalog,preferences);setPreferences(answer.preferences);setHistory(h=>[...h.slice(-4),{question:value.trim(),answer}]);setMessage('');}
 return <>
  <div className="menu-helper-launch"><div><strong>ยังเลือกไม่ถูก?</strong><span>บอกความชอบหรืองบ แล้วลองดูเมนูที่เข้ากัน</span></div><button onClick={()=>setOpen(true)}><MessageCircle size={18} aria-hidden="true"/>ช่วยเลือกเมนู</button></div>
  {open&&<Modal title="ช่วยเลือกเมนู" onClose={()=>setOpen(false)}>
   <p className="muted">อยากกินอะไรดี? ลองบอกความชอบหรืองบประมาณ เลือกจากเมนูของร้านได้เลย</p>
   <div className="menu-helper-log" role="log" aria-label="บทสนทนาช่วยเลือกเมนู" aria-live="polite">
    {history.map((turn,i)=><div className="menu-helper-turn" key={i}><p className="menu-helper-question">{turn.question}</p><div className="menu-helper-answer"><p>{turn.answer.text}</p>{adviseMenu(turn.question,catalog,turn.answer.preferences).products.map(product=>{
      const current=catalog.products.find(p=>p.id===product.id&&p.is_available);
      return current?<button key={current.id} className="menu-helper-result" disabled={locked} onClick={()=>{setOpen(false);onChoose(current);}}><MenuPhoto src={current.image_url}/><span><strong>{current.name}</strong><span>{money(current.price_satang)} · เลือกเมนูนี้</span></span></button>:null;
    })}</div></div>)}<div ref={end}/>
   </div>
   <div className="menu-helper-shortcuts">{shortcuts.map(text=><button key={text} type="button" onClick={()=>send(text)}>{text}</button>)}<button type="button" onClick={()=>{setPreferences({});setHistory([]);setMessage('');}}>เริ่มใหม่</button></div>
   <form className="menu-helper-input" onSubmit={e=>{e.preventDefault();send(message);}}><label htmlFor="menu-helper-message" className="sr-only">อยากกินอะไร</label><input id="menu-helper-message" value={message} onChange={e=>setMessage(e.target.value)} placeholder="เช่น ของหวาน ไม่เอากาแฟ ไม่เกิน 80 บาท" maxLength={160} autoComplete="off"/><button type="submit" aria-label="ส่งข้อความช่วยเลือกเมนู" disabled={!message.trim()}><Send size={19} aria-hidden="true"/></button></form>
  </Modal>}
 </>;
}
