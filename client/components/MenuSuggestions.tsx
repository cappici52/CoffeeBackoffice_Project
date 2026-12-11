import { useEffect, useState, useRef } from 'react';
import { ChevronLeft, ChevronRight, Pause, Play, ArrowUpRight } from 'lucide-react';
import type { MenuProduct } from '../types';
import { money } from '../lib';
import { MenuPhoto } from './MenuPhoto';

export function MenuSuggestions({products,locked,onChoose}:{products:MenuProduct[];locked:boolean;onChoose:(product:MenuProduct)=>void}){
  const items=products.filter(p=>p.is_available).sort((a,b)=>(Number(!!b.is_featured)*2+Number(!!b.is_bestseller))-(Number(!!a.is_featured)*2+Number(!!a.is_bestseller))).slice(0,8);
  const ids=items.map(p=>p.id).join(',');
  const [active,setActive]=useState('');
  const [paused,setPaused]=useState(false),[hover,setHover]=useState(false),[focus,setFocus]=useState(false);
  const [explicitPlay,setExplicitPlay]=useState(false);
  const [reduced,setReduced]=useState(()=>matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [hidden,setHidden]=useState(()=>document.hidden);
  const touch=useRef<{x:number;y:number}|null>(null);
  const index=Math.max(0,items.findIndex(p=>p.id===active));
  const current=items[index];
  useEffect(()=>{
    const media=matchMedia('(prefers-reduced-motion: reduce)');
    const motion=()=>setReduced(media.matches),visibility=()=>setHidden(document.hidden);
    media.addEventListener('change',motion);document.addEventListener('visibilitychange',visibility);
    return()=>{media.removeEventListener('change',motion);document.removeEventListener('visibilitychange',visibility);};
  },[]);
  useEffect(()=>{
    if(paused||((hover||focus||reduced)&&!explicitPlay)||locked||hidden||!ids.includes(','))return;
    const timer=setInterval(()=>{
      const list=ids.split(',');
      setActive(previous=>list[(Math.max(0,list.indexOf(previous))+1)%list.length]!);
    },5000);
    return()=>clearInterval(timer);
  },[ids,paused,hover,focus,locked,reduced,hidden,explicitPlay]);
  function go(offset:number){setPaused(true);setActive(items[(index+offset+items.length)%items.length]!.id);}
  if(!current)return null;
  return <section className="menu-suggestions" aria-label="เมนูน่าสนใจระหว่างเลือกอาหาร" aria-roledescription="สไลด์เมนู"
    onMouseEnter={()=>setHover(true)} onMouseLeave={()=>setHover(false)} onFocusCapture={()=>{setFocus(true);setExplicitPlay(false);}}
    onBlurCapture={e=>{if(!e.currentTarget.contains(e.relatedTarget as Node|null))setFocus(false);}}>
    <div className="suggestion-heading"><div><span className="suggestion-eyebrow">เลือกอะไรดีวันนี้</span><h2>เมนูน่าสนใจ</h2></div><span className="suggestion-counter">{index+1} / {items.length}</span></div>
    <div className="suggestion-window" aria-live="off"
      onTouchStart={e=>{const t=e.touches[0];if(t)touch.current={x:t.clientX,y:t.clientY};}}
      onTouchEnd={e=>{const start=touch.current,t=e.changedTouches[0];touch.current=null;if(start&&t&&items.length>1){const dx=t.clientX-start.x,dy=t.clientY-start.y;if(Math.abs(dx)>50&&Math.abs(dx)>Math.abs(dy))go(dx<0?1:-1);}}}>
      <button key={current.id} className="suggestion-tile" disabled={locked} onClick={()=>{setPaused(true);onChoose(current);}} aria-label={`เลือกเมนูแนะนำ ${current.name}`}>
        <MenuPhoto src={current.image_url}/>
        <span className="suggestion-copy"><span className="suggestion-reason">{current.is_featured?'แนะนำโดยร้าน':current.is_bestseller?'ขายดีใน 30 วัน':'เมนูที่เปิดขาย'}</span><strong>{current.name}</strong><span className="suggestion-description">{current.description||'เลือกความอร่อยที่ชอบ แล้วปรับตัวเลือกก่อนสั่งได้'}</span><span className="suggestion-bottom"><span className="product-price">{money(current.price_satang)}</span><span className="suggestion-action">เลือกเมนูนี้ <ArrowUpRight size={17} aria-hidden="true"/></span></span></span>
      </button>
    </div>
    {items.length>1&&<div className="suggestion-controls">
      <button className="icon" aria-label="เมนูแนะนำก่อนหน้า" onClick={()=>go(-1)}><ChevronLeft size={20}/></button>
      <div className="suggestion-dots">{items.map((p,i)=><button key={p.id} className={i===index?'active':''} aria-label={`แสดงเมนูที่ ${i+1}: ${p.name}`} aria-pressed={i===index} onClick={()=>{setPaused(true);setActive(p.id);}}/>)}</div>
      <button className="icon" aria-label="เมนูแนะนำถัดไป" onClick={()=>go(1)}><ChevronRight size={20}/></button>
      <button className="icon" aria-label={paused||(reduced&&!explicitPlay)?'เล่นสไลด์อัตโนมัติ':'หยุดสไลด์อัตโนมัติ'} onClick={()=>{if(paused||(reduced&&!explicitPlay)){setPaused(false);setExplicitPlay(true);}else setPaused(true);}}>{paused||(reduced&&!explicitPlay)?<Play size={17}/>:<Pause size={17}/>}</button>
    </div>}
  </section>;
}
