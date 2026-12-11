"""Revise the retained Rev7 report without changing its Thai paragraph layout.
Run with bundled document Python from the repository root after browser QA.
"""
from pathlib import Path
import re
import math
from copy import deepcopy
from docx import Document
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Cm, Pt
from docx.enum.text import WD_ALIGN_PARAGRAPH
from PIL import Image, ImageDraw, ImageFont

root=Path('.local/word')
doc=Document(root/'CoffeeBackoffice_6605675_Illustrated_Rev7.docx')
original=list(doc.paragraphs)
body=doc.element.body
assets=root/'recommendation-assets';assets.mkdir(exist_ok=True)

def replace(p,text):
    # Keep paragraph properties, numbering, bookmarks, font, and indentation.
    runs=list(p.runs)
    if runs:
        runs[0].text=text
        for run in runs[1:]:run.text=''
    else:p.add_run(text)

def section(first,last,title,texts,table=None,picture=None):
    head=original[first];replace(head,title)
    start=head._p.getnext();end=original[last]._p
    while start is not None and start is not end:
        nxt=start.getnext();body.remove(start);start=nxt
    for text in texts:
        p=doc.add_paragraph()
        p._p.insert(0,deepcopy(original[203]._p.pPr))
        p.add_run(text)
        if table:p.paragraph_format.keep_with_next=True
        end.addprevious(p._p)
    if picture:
        with Image.open(picture) as im:width=min(14.7,13*im.width/im.height)
        p=doc.add_paragraph();p.add_run().add_picture(str(picture),width=Cm(width));p.paragraph_format.keep_with_next=True;end.addprevious(p._p)
        p=doc.add_paragraph('ภาพหน้าจอระบบเมนูแนะนำจากฐานทดสอบแยก',style='Caption');end.addprevious(p._p)
    if table:
        p=doc.add_paragraph('ตารางที่ '+title,style='Caption');p.paragraph_format.keep_with_next=True;end.addprevious(p._p)
        t=doc.add_table(rows=1,cols=len(table[0]));t.style='Table Grid'
        for c,v in zip(t.rows[0].cells,table[0]):c.text=v
        for row in table[1:]:
            for c,v in zip(t.add_row().cells,row):c.text=str(v)
        for row in t.rows:
            row._tr.get_or_add_trPr().append(OxmlElement('w:cantSplit'))
        t.rows[0]._tr.get_or_add_trPr().append(OxmlElement('w:tblHeader'))
        for cell in t.rows[0].cells:
            for p in cell.paragraphs:p.paragraph_format.keep_with_next=True
        end.addprevious(t._tbl)
    # Let Word paginate text rather than one forced page for each subsection.
    head.paragraph_format.page_break_before=first in (542,547)

def diagram(name,title,boxes,edges):
    im=Image.new('RGB',(1500,780),'white');d=ImageDraw.Draw(im)
    font=ImageFont.truetype('C:/Windows/Fonts/tahoma.ttf',24)
    bold=ImageFont.truetype('C:/Windows/Fonts/tahomabd.ttf',30)
    d.text((35,25),title,fill='#172d37',font=bold)
    for a,b,label in edges:
        x,y,w,h,_=boxes[a];u,v,ww,hh,_=boxes[b]
        p=(x+w/2,y+h);q=(u+ww/2,v)
        if v==y:p=(x+w,y+h/2);q=(u,v+hh/2)
        d.line([p,q],fill='#53666d',width=3)
        angle=math.atan2(q[1]-p[1],q[0]-p[0])
        d.polygon([q,(q[0]-13*math.cos(angle-.45),q[1]-13*math.sin(angle-.45)),(q[0]-13*math.cos(angle+.45),q[1]-13*math.sin(angle+.45))],fill='#53666d')
        if label:d.text(((p[0]+q[0])/2,(p[1]+q[1])/2-28),label,fill='black',font=font)
    for x,y,w,h,text in boxes:
        d.rounded_rectangle((x,y,x+w,y+h),12,fill='#edf3f0',outline='#46685b',width=3)
        for j,line in enumerate(text.split('\n')):d.text((x+18,y+18+34*j),line,fill='black',font=font)
    path=assets/(name+'.png');im.save(path);return path

architecture=diagram('architecture','CoffeeBackoffice architecture',[(40,150,410,170,'React / TypeScript\nPOS, QR menu, KDS\nInventory, recommendations'),(550,150,410,170,'Node.js / Express\nAuthentication, transactions\nSales aggregation'),(1040,150,410,170,'PostgreSQL\nOrders and payments\nProducts and demo sales'),(550,500,410,145,'Recommendation rules\nShop picks + top 3 sales\nActual / demo kept separate')],[(0,1,'HTTP'),(1,2,'SQL'),(1,3,'')])
dfd=diagram('recommendation-dfd','DFD: Menu recommendations',[(30,135,400,150,'Owner\nSelect shop picks'),(550,135,400,150,'4.0 Recommendation API\nValidate role and source'),(1050,135,410,150,'D1 Products\nis_featured'),(30,490,400,170,'D2 Orders + payments\nPaid and delivered only\nExclude refunds / simulations'),(550,490,400,170,'4.1 Aggregate units\n7 / 30-day window\nRank by quantity'),(1050,490,410,170,'POS / QR customer menu\nShop picks\nTop 3 over last 30 days')],[(0,1,''),(1,2,''),(3,4,''),(4,5,''),(1,4,'')])
erd=diagram('recommendation-erd','ERD: Menu statistics and test observations',[(40,140,400,210,'products\nid PK\nname\nis_featured boolean'),(550,140,400,210,'menu_demo_sales\nid PK, product_id FK\nsale_date, qty, note\ncreated_by FK, created_at'),(1050,140,400,210,'users\nid PK\nrole\nname'),(40,500,400,170,'order_items\nid PK, order_id FK\nproduct_id FK, qty'),(550,500,400,170,'orders\nid PK\nstatus, simulation_run_id'),(1050,500,400,170,'payments\norder_id PK / FK\nstatus, paid_at')],[(0,1,'1 : N'),(1,2,'N : 1'),(0,3,'1 : N'),(3,4,'N : 1'),(4,5,'1 : 1')])
usecase=diagram('usecase-admin','Use cases: owner and manager',[(30,135,370,155,'Owner\nManage menu and shop picks'),(550,135,400,155,'View sales statistics\n7 or 30 days\nActual or demo'),(1050,135,400,155,'Manager\nView menu statistics'),(30,490,400,155,'Maintain recipes and stock\nCount lots, receive goods'),(550,490,400,155,'Record demo observations\nSeparate test data\nNo stock or payment writes'),(1050,490,400,155,'Reports and closing\nReview orders and receipts')],[(0,1,''),(1,2,''),(0,3,''),(1,4,''),(2,5,'')])

im=Image.new('RGB',(1500,860),'white');draw=ImageDraw.Draw(im)
f=ImageFont.truetype('C:/Windows/Fonts/tahoma.ttf',25)
draw.rectangle((320,60,1180,810),outline='#46685b',width=3)
draw.text((610,75),'CoffeeBackoffice',fill='black',font=f)
for x,label in [(140,'Owner'),(1360,'Manager')]:
    draw.ellipse((x-25,300,x+25,350),outline='black',width=3)
    draw.line([(x,350),(x,440)],fill='black',width=3)
    draw.line([(x-45,380),(x+45,380)],fill='black',width=3)
    draw.line([(x,440),(x-40,490)],fill='black',width=3)
    draw.line([(x,440),(x+40,490)],fill='black',width=3)
    draw.text((x-50,510),label,fill='black',font=f)
for j,label in enumerate(['Manage menu and shop picks','View sales statistics','Record demo observations','Manage stock and recipes','Reports and closing']):
    y=145+j*125
    draw.line([(185,385),(390,y+40)],fill='#53666d',width=2)
    if j>0:draw.line([(1315,385),(1110,y+40)],fill='#53666d',width=2)
    draw.ellipse((390,y,1110,y+90),fill='#edf3f0',outline='#46685b',width=3)
    box=draw.textbbox((0,0),label,font=f);draw.text((750-(box[2]-box[0])/2,y+28),label,fill='black',font=f)
im.save(usecase)
context=assets/'context.png'
im=Image.new('RGB',(1500,900),'white');draw=ImageDraw.Draw(im)
for rect,label in [((30,100,370,235),'Customer'),((1130,100,1470,235),'Cashier'),((30,630,370,765),'Bar / kitchen'),((1130,630,1470,765),'Owner / manager')]:
    draw.rectangle(rect,outline='#46685b',width=3);draw.text((rect[0]+35,rect[1]+45),label,fill='black',font=f)
draw.rounded_rectangle((540,345,960,535),20,outline='#46685b',fill='#edf3f0',width=3)
draw.text((610,390),'0 CoffeeBackoffice',fill='black',font=f)
draw.text((610,435),'Shop management',fill='black',font=f)
for points,label,xy in [([(370,140),(560,140),(560,345)],'Order / options',(385,105)), ([(600,345),(600,270),(200,270),(200,235)],'Menu / order status',(265,285)), ([(1130,140),(940,140),(940,345)],'Order / payment',(915,105)), ([(900,345),(900,270),(1300,270),(1300,235)],'Amount / receipt',(1000,285)), ([(370,675),(560,675),(560,535)],'Preparation status',(375,700)), ([(600,535),(600,600),(200,600),(200,630)],'Queue / recipe',(270,560)), ([(1130,675),(940,675),(940,535)],'Settings / report request',(900,700)), ([(900,535),(900,600),(1300,600),(1300,630)],'Sales / stock / menu statistics',(925,560))]:
    draw.line(points,fill='#53666d',width=3)
    x,y=points[-1];px,py=points[-2];angle=math.atan2(y-py,x-px)
    draw.polygon([(x,y),(x-13*math.cos(angle-.45),y-13*math.sin(angle-.45)),(x-13*math.cos(angle+.45),y-13*math.sin(angle+.45))],fill='#53666d')
    draw.text(xy,label,fill='black',font=f)
im.save(context)

# Replace diagrams carrying the removed forecasting architecture.
for index,path in [(257,architecture),(271,context),(281,dfd),(292,usecase),(315,erd)]:
    p=original[index]
    for r in list(p.runs):r._element.getparent().remove(r._element)
    p.add_run().add_picture(str(path),width=Cm(14.7))

texts={
38:'โครงงานนี้พัฒนา CoffeeBackoffice สำหรับบริหารร้านกาแฟหนึ่งสาขา เชื่อมการขายผ่าน POS และคิวอาร์โค้ดประจำโต๊ะกับหน้าจอบาร์ การส่งมอบ การรับชำระ สูตรวัตถุดิบ สต็อก และรายงาน ใช้ React และ TypeScript ในส่วนติดต่อ Node.js ในส่วนธุรกรรม และ PostgreSQL เป็นฐานข้อมูลธุรกิจ',
39:'ส่วนเมนูน่าสนใจประกอบด้วยเมนูที่เจ้าของร้านเลือกและเมนูขายดีจากสถิติย้อนหลัง 30 วัน ผู้จัดการดูสถิติช่วง 7 หรือ 30 วันได้ ระบบนับเฉพาะรายการที่ส่งมอบและรับเงินแล้ว ไม่รวมรายการคืนเงิน ยกเลิก และรายการจำลอง พร้อมเก็บข้อมูลทดลองแยกจากธุรกรรมร้าน',
40:'การทดสอบตรวจความถูกต้องของขั้นตอนขาย การป้องกันคำขอซ้ำ การควบคุมสิทธิ์ และการแยกแหล่งข้อมูล สำหรับเมนูแนะนำ ตรวจว่าการบันทึกข้อมูลทดลองไม่เปลี่ยนยอดขาย สต็อก หรือป้ายขายดีของลูกค้า ผลทดสอบแสดงการทำงานตามเงื่อนไขระบบ โดยยังไม่อ้างผลเพิ่มยอดขายจากผู้ใช้จริง',
41:'คำสำคัญ  ระบบจุดขาย  เมนูแนะนำ  สถิติการขาย  สต็อกวัตถุดิบ',
49:'CoffeeBackoffice is a single-shop web application integrating POS and table QR ordering, bar preparation, delivery, payments, ingredient recipes, inventory, and sales reports. React and TypeScript provide the interface, Node.js handles business transactions, and PostgreSQL stores operational records.',
50:'Menu recommendations combine owner-selected products with the top three eligible products by paid and delivered quantity over the last 30 days. Staff can review 7-day or 30-day statistics. Refunded, cancelled, incomplete and simulated orders are excluded from customer-facing bestseller labels. Synthetic observations are stored separately for system demonstrations.',
51:'Automated checks cover access control, completed-sale counting, refund exclusion and separation of synthetic observations from business transactions. The evaluation establishes software behavior under declared test cases. It does not claim a measured increase in customer satisfaction or sales.',
52:'Keywords  point of sale, menu recommendations, sales statistics, ingredient inventory',
55:'ขอขอบคุณคณาจารย์และผู้พัฒนาเครื่องมือโอเพนซอร์สที่ใช้ในการวิเคราะห์ ออกแบบ พัฒนา และทดสอบระบบ รวมถึงผู้ให้ข้อเสนอแนะในการกำหนดขอบเขตงานให้สัมพันธ์กับกระบวนการร้านกาแฟ',
203:'หากข้อมูลการขายและวัตถุดิบไม่เชื่อมโยงกัน พนักงานอาจติดตามรายการค้างหรือหาสาเหตุของยอดคงเหลือไม่ตรงได้ยาก ขณะเดียวกันการแสดงเมนูจำนวนมากโดยไม่มีข้อมูลประกอบทำให้ลูกค้าต้องค้นหารายการด้วยตนเอง โครงงานนี้จึงมุ่งแก้ช่องว่างด้านการเชื่อมกระบวนการภายในระบบต้นแบบ ตั้งแต่การสั่งจนถึงรายงาน และนำจำนวนขายที่ตรวจย้อนกลับได้มาจัดอันดับเมนู โดยแยกคำแนะนำที่เจ้าของร้านเลือกออกจากความนิยมที่คำนวณจากธุรกรรม ขอบเขตดังกล่าวเป็นการพัฒนาระบบสารสนเทศสำหรับสนับสนุนงานร้าน',
204:'จากเหตุผลข้างต้น ผู้จัดทำจึงพัฒนาโครงงาน “ระบบบริหารร้านกาแฟและแนะนำเมนู” หรือ CoffeeBackoffice สำหรับร้านกาแฟสาขาเดียว เพื่อเชื่อมการขายหน้าร้าน การสั่งผ่านคิวอาร์โค้ดประจำโต๊ะ การติดตามงานบาร์ การรับชำระ และการจัดการวัตถุดิบ ระบบเพิ่มการแสดงเมนูแนะนำโดยร้านและเมนูขายดีจากสถิติย้อนหลัง พร้อมหน้าสำหรับทดลองข้อมูลโดยไม่กระทบธุรกรรมร้าน ประโยชน์ที่คาดหวังคือผู้ใช้สามารถติดตามงานและอ่านที่มาของคำแนะนำได้สะดวก โดยประเมินความถูกต้องผ่านกรณีทดสอบที่กำหนด',
208:'พัฒนาระบบแนะนำเมนูจากการเลือกของเจ้าของร้านและจำนวนสินค้าที่ขายสำเร็จ พร้อมหน้าสถิติย้อนหลังและข้อมูลทดลองที่แยกจากธุรกรรมร้าน',
214:'การรับเงินรองรับเงินสดและ PromptPay โดยพนักงานตรวจและยืนยัน ใบเสร็จพิมพ์ผ่านเบราว์เซอร์ รายงานเงินใช้วันรับชำระ ส่วนสถิติเมนูขายดีนับรายการที่ส่งมอบและชำระครบแล้ว ณ เวลาที่เรียกดู',
215:'ขอบเขตเมนูแนะนำมีการเลือกโดยเจ้าของร้านและการจัดอันดับย้อนหลัง 30 วัน ผู้จัดการเลือกดูสถิติ 7 หรือ 30 วันได้ ข้อมูลทดลองบันทึกในตารางเฉพาะ ไม่สร้างใบเสร็จ ไม่ตัดวัตถุดิบ และไม่ใช้ติดป้ายความนิยมให้ลูกค้า',
217:'พนักงานติดตามหมายเลขออเดอร์เดียวกันตั้งแต่รับรายการถึงส่งมอบ เจ้าของร้านตรวจยอดรับชำระและประวัติสต็อกได้ ลูกค้าเห็นเมนูที่ร้านแนะนำและเมนูขายดีพร้อมเหตุผลจากป้ายที่แสดง',
219:'เกณฑ์ตรวจแบ่งเป็นการรับรายการ การควบคุมวัตถุดิบ และการแสดงเมนูแนะนำ งานขายต้องติดตามสถานะและยอดค้างได้ งานคลังต้องตัดตามสูตรหลังตัวเลือกและตรวจสอบกับล็อตได้ งานแนะนำต้องอ้างอิงข้อมูลตามประเภทที่ระบุ',
220:'เกณฑ์ของเมนูแนะนำคือใช้รายการส่งมอบและรับเงินแล้วอย่างถูกต้อง ไม่นับรายการคืนเงินหรือข้อมูลทดลองเป็นยอดจริง และแสดงคำแนะนำโดยร้านตามที่เจ้าของเลือก การไม่มีประวัติขายต้องแสดงสถิติศูนย์พร้อมข้อความแจ้ง ไม่สร้างความนิยมขึ้นเอง',
224:'สถิติขายดีใช้วันรับชำระตามเขตเวลา Asia/Bangkok ภายในช่วงที่เลือก และนับเฉพาะออเดอร์กับรายการที่มีสถานะ completed และการชำระ paid การคืนเงินทำให้รายการนั้นไม่อยู่ในยอดจัดอันดับเมื่อเรียกดูครั้งถัดไป',
225:'จำนวนขายหมายถึงผลรวม qty ของรายการสินค้า หนึ่งออเดอร์อาจมีหลายหน่วยและหลายเมนู จึงแสดงจำนวนออเดอร์แยกจากจำนวนหน่วย สำหรับข้อมูลทดลอง จำนวนรายการหมายถึงจำนวนบันทึกทดลองที่สร้าง ไม่ใช่ออเดอร์ธุรกิจ',
229:'บัญชีสต็อกเก็บรายการรับเข้า ขาย คืน ของเสีย และปรับยอด การจัดสรรล็อตเลือกล็อตที่หมดอายุก่อนและยังใช้ได้ ช่วยให้ตรวจสอบปริมาณวัตถุดิบที่ใช้จริงตามบันทึกและติดตามสถานะวันหมดอายุได้',
232:'หน้าพนักงานใช้ Server-Sent Events แจ้งการเปลี่ยนแปลงข้อมูล แล้วโหลดข้อมูลล่าสุด สถิติเมนูใช้การรวมรายการขายใน Node.js และ PostgreSQL โดยไม่ต้องเปิดบริการประมวลผลเพิ่มเติม',
254:'กำหนดบทบาทและเส้นทางออเดอร์ การจ่ายหลังรับประทาน และการปิดวัน จากนั้นพัฒนาเมนู สูตร สต็อก รายงาน และการแนะนำเมนูเป็นช่วง ทดสอบ API กับเบราว์เซอร์ในสคีมาแยกเพื่อไม่กระทบข้อมูลธุรกิจ',
256:'React ติดต่อ Node.js ผ่าน API โดย Node.js ตรวจสิทธิ์และธุรกรรม PostgreSQL เก็บออเดอร์ การรับเงิน สูตร และล็อต ส่วนสถิติเมนูอ่านออเดอร์จริงโดยตรงและแยกตาราง menu_demo_sales สำหรับการทดลอง',
267:'ผู้จัดการทำใบสั่งซื้อและรับบางส่วนตามยอดค้าง โดยระบุปริมาณ ราคาซื้อ และสถานะวันหมดอายุ การเติมสินค้าพิจารณายอดคงเหลือที่ตรวจนับ จุดสั่งซื้อ และเงื่อนไขผู้ขายผ่านงานคลังและจัดซื้อ',
279:'กระแสข้อมูลสถิติและเมนูแนะนำ',
280:'กระบวนการ 4.0 รับคำขอจากเจ้าของร้านหรือผู้จัดการและตรวจสิทธิ์ อ่านรายการขายจากออเดอร์และการรับชำระ แล้วรวมจำนวนตามช่วง 7 หรือ 30 วัน กระบวนการ 4.1 เชื่อมข้อมูลการเลือกเมนูของร้านกับสามอันดับขายดีเพื่อส่งป้ายให้ POS และเมนูลูกค้า',
282:'ภาพที่ 5  กระแสข้อมูลการแนะนำเมนูและสถิติ',
283:'เส้นทางทดลองอ่านและเขียน menu_demo_sales เท่านั้น ไม่ไหลเข้าสู่รายงานเงิน บัญชีสต็อก หรือการจัดอันดับขายดีสำหรับลูกค้า',
291:'เจ้าของร้านจัดการบัญชี เมนู ผู้ขาย และเลือกเมนูแนะนำ ผู้จัดการอ่านสถิติและปฏิบัติงานสต็อก จัดซื้อ และรายงานตามสิทธิ์ API ตรวจบทบาททุกคำขอแก้ไข',
299:'UC04 ดูเมนูแนะนำ ผู้ใช้ร้านเลือกช่วงและแหล่งข้อมูลเพื่ออ่านจำนวนขาย เจ้าของร้านเลือกเมนูแนะนำได้ ลูกค้าและแคชเชียร์อ่านป้ายจากรายการที่เปิดขาย การเปลี่ยนแหล่งสถิติเป็นทดลองไม่เปลี่ยนข้อมูลที่ลูกค้าเห็น',
313:'ข้อมูลเมนูแนะนำและข้อมูลทดลอง',
314:'products เก็บสถานะ is_featured ของแต่ละเมนู menu_demo_sales อ้างอิงสินค้าและผู้บันทึกด้วย foreign key ส่วนยอดจริงอ่านจาก order_items ที่เชื่อม orders และ payments โดยตรง',
316:'ภาพที่ 10  ERD เมนูแนะนำและสถิติการขาย',
317:'หนึ่งเมนูมีบันทึกทดลองได้หลายวัน ผู้ใช้หนึ่งคนบันทึกได้หลายรายการ ตารางทดลองไม่อ้างเป็นการรับเงินหรือการตัดล็อต และการเลือกเมนูแนะนำไม่เปลี่ยนจำนวนวัตถุดิบ',
319:'พจนานุกรมข้อมูลแสดงฟิลด์ธุรกรรม สต็อก การจัดซื้อ เมนูแนะนำ และข้อมูลทดลอง อ่านชนิดข้อมูลและคีย์จาก PostgreSQL โดยแยกความหมายของข้อมูลทดสอบจากรายการธุรกิจ',
373:'การตรวจระบบใช้ชุดทดสอบ API และฐานข้อมูล รวมทั้ง workflow ผ่านเบราว์เซอร์ ขนาดหน้าจอเดสก์ท็อปและมือถือ 390 พิกเซล ตรวจการล้นหน้าจอ การใช้คีย์บอร์ด และ accessibility ตามที่เครื่องมือตรวจรองรับ ส่วนกรณีเมนูแนะนำตรวจการแยกข้อมูลทดลอง สิทธิ์ และการกรองสถานะขาย',
408:'ระบบเมนูแนะนำอ่านข้อมูลที่ตรวจย้อนกลับได้ แสดงป้ายแนะนำโดยร้านและขายดีใน 30 วันแยกกัน ผู้จัดการทดลองการนับโดยเก็บข้อมูลแยกได้ ขอบเขตการประเมินคือความถูกต้องของซอฟต์แวร์ตามเงื่อนไขที่กำหนด',
410:'ยังไม่มีการประเมินความพึงพอใจจากผู้ใช้งานร้านจริงและเครื่องพิมพ์จริง สถิติขายย้อนหลังขึ้นกับข้อมูลรับชำระและส่งมอบที่บันทึก การจัดอันดับไม่ได้ยืนยันว่าจะเพิ่มยอดขายหรือเหมาะกับความชอบเฉพาะบุคคล',
412:'เก็บออเดอร์ ส่งมอบ รับชำระ และปิดยอดตามการปฏิบัติงานจริง เพื่อให้สถิติของร้านตรวจสอบได้',
413:'ตรวจนับล็อต ระบุราคาซื้อและวันหมดอายุ และใช้ยอดคงเหลือกับจุดสั่งซื้อประกอบการจัดซื้อ',
414:'ทดลองกับผู้ใช้งานเพื่อประเมินความเข้าใจของป้ายเมนู และศึกษาการปรับช่วงสถิติตามบริบทร้าน',
417:'ตรวจสูตรและหน่วยฐาน ตรวจล็อตและราคาซื้อ แล้วทดลองหนึ่งรอบงานตั้งแต่รับรายการถึงปิดยอด เก็บหลักฐานยอดเงิน ผลต่างสต็อก และปัญหาที่พบ โดยแยกข้อมูลทดลองออกจากธุรกรรมร้าน',
418:'ทดสอบเมนูแนะนำกรณีไม่มีประวัติขาย มีออเดอร์ค้าง คืนเงิน และปิดขาย ตรวจว่าลูกค้าเห็นเฉพาะป้ายตามเงื่อนไข เจ้าของร้านควรทบทวนรายการแนะนำให้สัมพันธ์กับเมนูที่เปิดให้บริการ',
536:'ภาคผนวก ค คู่มือรายงาน เมนูแนะนำ และดูแลระบบ',
541:'ก่อนปิดวันให้เทียบยอดรับชำระและเคลียร์รายการค้างส่งมอบหรือค้างเงิน ระบบเก็บสรุปเพื่อให้ตรวจย้อนหลัง สถิติเมนูจะรวมเฉพาะรายการขายที่ครบเงื่อนไขรับเงินและส่งมอบ',
578:'ติดตั้ง Node.js และ PostgreSQL ตาม README ตั้งค่าแอปและ migration แล้วเปิด npm run local เก็บบัญชีเข้าสู่ระบบเป็นส่วนตัว ตรวจสุขภาพ API และเครือข่ายก่อนเริ่มสาธิต',
}
for i,t in texts.items():replace(original[i],t)

section(233,236,'แนวคิดการแนะนำเมนูจากกฎธุรกิจ',[
 'ระบบใช้กฎที่อธิบายได้สองแบบ ได้แก่ การเลือกเมนูโดยร้าน และการจัดอันดับจากจำนวนขายย้อนหลัง แต่ละแบบมีที่มาคนละประเภท จึงแสดงข้อความบนป้ายให้ผู้ใช้แยกความหมายได้',
 'เมนูที่ไม่มีประวัติขายยังรับคำแนะนำจากเจ้าของร้านได้ ส่วนป้ายขายดีต้องมีจำนวนมากกว่าศูนย์และอยู่ในสามอันดับของเมนูที่เปิดขาย มีสูตร และไม่เก็บถาวร'])
section(236,242,'สถิติการขายและการจัดอันดับ',[
 'จำนวนหน่วยขายของเมนูเท่ากับผลรวมจำนวนในรายการที่ผ่านเงื่อนไขภายในช่วงวันที่รับเงิน ตั้งแต่วันเริ่มถึงวันสิ้นสุดแบบรวมทั้งสองวัน ระบบรองรับช่วงย้อนหลัง 7 และ 30 วัน',
 'การเรียงยอดใช้จำนวนจากมากไปน้อย หากเท่ากันใช้รหัสเมนูเรียงเพื่อให้ผลคงที่ เมนูยอดศูนย์ไม่ติดป้ายขายดี การใช้จำนวนหน่วยช่วยให้ตีความตรงกับปริมาณสินค้า ขณะที่รายได้ยังอ่านจากรายงานขาย'])
section(242,245,'คุณภาพข้อมูลและการแยกชุดทดลอง',[
 'รายการคืนเงิน ยกเลิก หรือยังไม่ส่งมอบถูกกันออกจากสถิติขายดี เพราะยังไม่ตรงนิยามขายสำเร็จ วันไม่มีรายการในหน้าสถิติแสดงจำนวนบันทึกศูนย์ โดยไม่สรุปว่าไม่มีความต้องการจากลูกค้า',
 'ข้อมูลทดลองมีป้ายชัดเจนและเก็บในตารางเฉพาะ การตรวจผลรวมกับข้อมูลที่ทราบคำตอบช่วยประเมินการทำงานของระบบ แต่ไม่เป็นหลักฐานพฤติกรรมลูกค้าจริง'])
section(249,252,'การประเมินระบบแนะนำเมนู',[
 'เกณฑ์ประเมินเน้นความถูกต้องของการรวมยอด การจัดอันดับ สิทธิ์ การแสดงป้าย และการแยกข้อมูล ตัวอย่างคือบันทึกทดลอง 25 หน่วยแล้วพบเฉพาะในแหล่งทดลอง และการคืนเงินทำให้ยอดจริงลดตามรายการที่ถูกกันออก',
 'การประเมินความพึงพอใจหรือผลต่อรายได้จำเป็นต้องมีผู้ใช้จริงและแผนเก็บข้อมูลเพิ่มเติม จึงไม่ใช้จำนวนข้อมูลทดลองยืนยันประโยชน์เชิงพฤติกรรม'])
section(338,342,'ฟิลด์เมนูแนะนำ',[
 'ใช้ฟิลด์ในตารางสินค้าเดิม แทนการสร้างตารางสินค้าแนะนำซ้ำ เจ้าของร้านเป็นผู้แก้ไข และ audit_logs เก็บการเปลี่ยนแปลง'],table=[['ตาราง / ฟิลด์','ชนิด','ข้อกำหนด','ความหมาย'],['products.id','uuid','PK','รหัสเมนู'],['products.is_featured','boolean','NOT NULL, false','เจ้าของร้านเลือกแนะนำ'],['products.version','integer','NOT NULL','เวอร์ชันหลังแก้ไข'],['audit_logs.details','jsonb','บันทึกเหตุการณ์','รายละเอียดการตั้งค่าเมนู']])
section(342,346,'ข้อมูลขายทดลอง',[
 'ตาราง menu_demo_sales เก็บหลักฐานการทดลองแบบเพิ่มรายการ ไม่เชื่อมเป็นออเดอร์หรือการรับเงิน'],table=[['ฟิลด์','ชนิด','ข้อกำหนด','ความหมาย'],['id','uuid','PK','รหัสบันทึกทดลอง'],['product_id','uuid','FK products','เมนูทดลอง'],['sale_date','date','NOT NULL','วันที่ทดลอง ไม่เกินวันปัจจุบัน'],['qty','integer','1–10,000','จำนวนหน่วยทดลอง'],['note','text','1–1,000 ตัวอักษร','เหตุผลและที่มาข้อมูล'],['created_by','uuid','FK users','ผู้บันทึก'],['created_at','timestamptz','NOT NULL','เวลาที่บันทึก']])
section(346,350,'การเตรียมสถิติและข้อมูลทดลอง',[
 'อ่านข้อมูลจริงจาก orders ร่วมกับ order_items และ payments ตามวันที่รับชำระในเขตเวลา Asia/Bangkok กรองสถานะครบก่อนรวม qty รายเมนู ไม่ใช้ตารางยอดสรุปที่อาจปะปนข้อมูลจำลอง',
 'ชุดทดลองเริ่มต้นสร้างด้วยสูตรคงที่ 30 วัน จำนวน q = 1 + ((ลำดับเมนู + 1) × 7 + ลำดับวัน × 3) mod 15 จึงมีค่า 1–15 หน่วยต่อเมนูต่อวัน สูตรนี้ใช้ทดสอบการนับและจัดอันดับเท่านั้น',
 'การสร้างชุดเดิมซ้ำตรวจจากข้อความระบุชุดและใช้ transaction lock เพื่อไม่เพิ่มซ้ำ ผู้ใช้บันทึกการทดลองเพิ่มเติมเองได้ในหน้าข้อมูลทดลอง'])
section(350,355,'การออกแบบกรณีทดสอบระบบ',[
 'เตรียมข้อมูลในฐานทดสอบแยกและระบุคำตอบที่คาดไว้ก่อนเรียก API ตรวจผลผ่านข้อมูลตอบกลับและยอดที่จัดเก็บ พร้อมตรวจคำขอจากบัญชีที่ไม่มีสิทธิ์',
 'กรณีสำคัญประกอบด้วยออเดอร์ชำระแล้วแต่ยังไม่ส่งมอบ การส่งมอบครบ การคืนเงิน ข้อมูลทดลอง จำนวนไม่ถูกต้อง และวันที่อนาคต ตรวจยอดสต็อกก่อนและหลังบันทึกข้อมูลทดลองให้เท่ากัน'])
section(355,361,'การแสดงผลและการตรวจสอบย้อนหลัง',[
 'หน้าสถิติแสดงช่วงเวลา แหล่งข้อมูล จำนวนหน่วย จำนวนออเดอร์ และสถานะเมนู การเลือกเมนูแนะนำต้องผ่านสิทธิ์เจ้าของร้าน และถูกบันทึกใน audit log',
 'หน้าขายและเมนูลูกค้าใช้ตัวกรองเมนูน่าสนใจร่วมกับหมวดหมู่และการค้นหา ป้ายขายดีคำนวณจากข้อมูลจริง 30 วัน ส่วนข้อมูลทดลองแสดงเฉพาะหน้าเจ้าหน้าที่ที่เลือกแหล่งทดลอง'])
section(377,384,'ผลการพัฒนาหน้าสถิติเมนู',[
 'หน้าเมนูน่าสนใจให้เลือกช่วงย้อนหลัง 7 หรือ 30 วันและแหล่งข้อมูลได้ แสดงจำนวนหน่วยขายและจำนวนออเดอร์แยกกัน เรียงตามจำนวนขาย เจ้าของร้านเลือกแนะนำได้จากแต่ละแถว',
 'เมื่อไม่มีรายการขายในช่วงที่เลือก ระบบแสดงข้อความแจ้งและยังเปิดให้เจ้าของเลือกเมนูเองได้ การแสดงคำแนะนำจึงไม่จำเป็นต้องสร้างประวัติขายที่ไม่มีอยู่จริง'])
section(384,391,'ผลตรวจการแยกข้อมูลทดลอง',[
 'กรณีทดสอบเพิ่มข้อมูลทดลอง 25 หน่วย ตรวจพบจำนวน 25 เฉพาะเมื่อเลือกข้อมูลทดลอง ส่วนยอดจริงยังเป็นศูนย์และยอดสต็อกเท่าเดิม',
 'กรณีออเดอร์ชำระแล้วแต่ยังไม่ส่งมอบไม่ถูกนับ หลังเปลี่ยนเป็นส่งมอบครบจึงนับจำนวนขาย เมื่อสถานะการชำระเป็นคืนเงิน รายการถูกกันออกจากผลรวมอีกครั้ง'])
section(391,396,'ข้อจำกัดในการตีความสถิติ',[
 'สถิติเป็นจำนวนสินค้าที่ขายสำเร็จตามบันทึก ไม่ใช่จำนวนผู้สนใจ จำนวนคนเห็นเมนู หรือความต้องการที่สูญเสียไปเมื่อสินค้าหมด การเปรียบเทียบช่วงต้องคำนึงถึงวันเปิดร้านและความครบของรายการ',
 'ชุดสาธิต 30 วันเก็บในตารางทดลองเท่านั้น แม้มีรายการจำนวนมากก็ไม่ใช่หลักฐานว่าร้านมีประวัติขายจริงมากขึ้น ผลลัพธ์นี้ใช้แสดงการทำงานของหน้าจอและการรวมข้อมูล'])
section(401,405,'ตัวอย่างการอ่านเมนูแนะนำ',[
 'สมมติลาเต้มีรายการส่งมอบและรับเงินแล้วรวม 20 หน่วย โกโก้ 15 หน่วย และชาไทย 10 หน่วยใน 30 วัน หากทั้งสามเมนูเปิดขายและมีสูตร จะอยู่ในสามอันดับขายดีตามลำดับ ตัวเลขนี้เป็นตัวอย่างอธิบายกฎ',
 'หากเจ้าของร้านเลือกครัวซองต์เป็นเมนูแนะนำ ครัวซองต์แสดงป้ายแนะนำโดยร้านได้แม้ไม่อยู่สามอันดับ การบันทึกทดลองให้ครัวซองต์ 100 หน่วยจะเปลี่ยนเฉพาะสถิติทดลอง'])
section(526,531,'ใช้สถิติเพื่อประกอบการจัดซื้อ',[
 'ตรวจยอดคงเหลือในแท็บวัตถุดิบและตรวจนับของจริงก่อนทำใบสั่งซื้อ ใช้หน้ารายงานและสถิติเมนูประกอบการอ่านสินค้าที่ขายไปแล้ว จากนั้นตรวจผู้ขาย จำนวน และเวลาส่งในแท็บจัดซื้อ',
 'สถิติเมนูเป็นยอดย้อนหลัง ไม่ใช่ปริมาณวัตถุดิบที่จะใช้ในอนาคต ผู้ปฏิบัติงานต้องพิจารณาสูตร หน่วย และยอดล็อตร่วมกันก่อนสั่งซื้อ'])
qa=Path('C:/Users/safeh/AppData/Local/Temp/coffee-backoffice-qa')
section(542,547,'เมนูน่าสนใจและเมนูแนะนำโดยร้าน',[
 'เปิดเมนูน่าสนใจ เลือกยอดขายของร้านและช่วง 7 หรือ 30 วัน อ่านจำนวนขายกับจำนวนออเดอร์ เจ้าของร้านกดเลือกเป็นเมนูแนะนำได้ เมื่อต้องการถอนให้กดนำออกจากเมนูแนะนำ',
 'ป้ายแนะนำโดยร้านจะปรากฏในหน้าขายและเมนูลูกค้า ป้ายขายดีใน 30 วันคำนวณแยกจากยอดจริงที่ผ่านเกณฑ์'],picture=qa/'recommendations-actual.png' if (qa/'recommendations-actual.png').exists() else None)
section(547,552,'บันทึกข้อมูลขายทดลอง',[
 'เลือกข้อมูลสถิติเป็นข้อมูลทดลอง เปิดส่วนบันทึกข้อมูลขายทดลอง เลือกเมนู วันที่ จำนวน และรายละเอียด แล้วกดบันทึก วันที่ต้องไม่เกินปัจจุบันและจำนวนเป็นจำนวนเต็มบวก',
 'รายการทดลองเพิ่มในสถิติทดลองเท่านั้น ไม่เปลี่ยนยอดเงินจริง ยอดวัตถุดิบ หรือป้ายขายดีที่ลูกค้าเห็น'],picture=qa/'recommendations-demo.png' if (qa/'recommendations-demo.png').exists() else None)
section(552,557,'แนวทางสาธิตการจัดอันดับ',[
 'เริ่มจากแสดงยอดขายของร้านแล้วเปลี่ยนเป็นข้อมูลทดลอง อธิบายที่มาของตัวเลขก่อนให้ผู้ตรวจดูอันดับ เปลี่ยนช่วง 30 วันเป็น 7 วันเพื่อดูการรวมข้อมูลตามช่วง',
 'กลับไปหน้าขาย POS แล้วเลือกตัวกรองเมนูน่าสนใจ แสดงความต่างของป้ายแนะนำโดยร้านและขายดีใน 30 วัน การสาธิตนี้ประเมินความถูกต้องของระบบ ไม่ได้อ้างความแม่นยำในการทำนายอนาคต'])

# Refresh retained figures from the current isolated UI run.
screens={'หน้าจัดการโต๊ะ':'current-tables','หน้าจุดขาย':'current-pos','หน้ารายการออเดอร์':'current-orders',
 'หน้าจอบาร์':'kds-desktop','หน้าลูกค้าเลือกเมนู':'customer-menu-mobile','หน้าจัดการเมนู':'current-menu',
 'หน้าจัดการหมวดหมู่':'current-categories','แท็บวัตถุดิบ':'current-inventory','แท็บสูตร':'current-recipe',
 'แท็บประวัติการเคลื่อนไหว':'current-movements','แท็บตรวจนับ':'current-stocktake','แท็บล็อต':'current-lots',
 'แท็บจัดซื้อ':'current-purchasing','แท็บต้นทุน':'current-finance','หน้ารายงาน':'current-reports',
 'หน้าจัดการผู้ใช้งาน':'current-users','หน้าบัญชี':'current-account','หน้าทดสอบกระดาษ':'current-printer',
 'แบบฟอร์มบันทึกผล':'current-acceptance'}
for p in doc.paragraphs:
    if not p._p.xpath('.//w:drawing'):continue
    following=p._p.getnext()
    caption=''.join(following.xpath('.//w:t/text()')) if following is not None else ''
    file=next((qa/(file+'.png') for label,file in screens.items() if label in caption),None)
    if not file or not file.exists():continue
    for run in list(p.runs):p._p.remove(run._element)
    with Image.open(file) as image:
        iw,ih=image.size
    visible_height=min(ih,1100 if iw<600 else 1300)
    width=min(7 if iw<600 else 14.7,13*iw/visible_height)
    shape=p.add_run().add_picture(str(file),width=Cm(width))
    if visible_height<ih:
        rect=OxmlElement('a:srcRect');rect.set('b',str(round((1-visible_height/ih)*100000)))
        fill=shape._inline.xpath('.//pic:blipFill')[0];fill.insert(1,rect)
        shape.height=Cm(width*visible_height/iw)
    p.paragraph_format.keep_with_next=True

# Replace old forecast-related cells across retained tables with current requirements.
for table in doc.tables:
    for row in list(table.rows):
        if 'forecast_' in row.cells[0].text:
            table._tbl.remove(row._tr);continue
        for cell in row.cells:
            text=cell.text
            if any(k in text for k in ['พยากรณ์','Historical','WAPE','FastAPI','XGBoost','MAPE','RMSE','MAE','holdout','replay','forecast','ข้อมูลสาธารณะ','สาธิตย้อนหลัง']):
                cell.text='เมนูแนะนำและสถิติการขาย' if len(text)<75 else 'ตรวจการนับยอดขายสำเร็จ การแยกข้อมูลทดลอง และการแสดงป้ายตามสิทธิ์'

# Update title, remove research-only bibliography and cached contents mentioning old scope.
for p in list(doc.paragraphs):
    if p._p.getparent() is None:continue
    text=p.text
    if any(text.startswith(x) for x in ['Chen, T.','Engel, M.','Hyndman, R.','Isaienkov, Y.']):
        p._p.getparent().remove(p._p);continue
    if 'CoffeeBackoffice [ซอร์ส' in text:replace(p,'ปรัชญ์กร หวลจิตร์. (2569). CoffeeBackoffice [ซอร์สโค้ดและกรณีทดสอบระบบ]. GitHub. https://github.com/cappici52/CoffeeBackoffice_Project')
    if 'ระบบบริหารร้านกาแฟและพยากรณ์ยอดขาย' in p.text:replace(p,p.text.replace('ระบบบริหารร้านกาแฟและพยากรณ์ยอดขาย','ระบบบริหารร้านกาแฟและแนะนำเมนู'))
    if 'Coffee Shop Management and Sales Forecasting System' in p.text:replace(p,p.text.replace('Coffee Shop Management and Sales Forecasting System','Coffee Shop Management and Menu Recommendation System'))
    if p.style.name=='Normal' and len(p.text)>80:
        p.paragraph_format.alignment=WD_ALIGN_PARAGRAPH.LEFT
    # Prevent dot leaders in all contents styles and tab stops.
    for tabs in p._p.xpath('./w:pPr/w:tabs/w:tab'):
        if tabs.get(qn('w:leader')):tabs.set(qn('w:leader'),'none')
    for t in p._p.xpath('.//w:t'):
        if t.text:t.text=t.text.replace('\u200b','')
for style in doc.styles:
    for tab in style.element.xpath('.//w:tab'):
        if tab.get(qn('w:leader')):tab.set(qn('w:leader'),'none')

def field(p,code,result=''):
    for kind in ['begin','instruction','separate','result','end']:
        r=OxmlElement('w:r')
        if kind in ['begin','separate','end']:
            node=OxmlElement('w:fldChar');node.set(qn('w:fldCharType'),kind)
        elif kind=='instruction':node=OxmlElement('w:instrText');node.text=code
        else:node=OxmlElement('w:t');node.text=result
        r.append(node);p._p.append(r)

# Rebuild all contents as native Word fields instead of stale hyperlink results.
for first,last,code in [(57,132,' TOC \\o "1-3" \\h \\z \\u '),(132,176,' TOC \\h \\z \\c "Figure" '),(176,199,' TOC \\h \\z \\c "Table" ')]:
    head,end=original[first]._p,original[last]._p
    node=head.getnext()
    while node is not None and node is not end:
        nxt=node.getnext()
        # Keep the section break that starts numbered chapter pages.
        if not node.xpath('./w:pPr/w:sectPr'):body.remove(node)
        node=nxt
    p=doc.add_paragraph();field(p,code,'');head.addnext(p._p)

# Every caption uses native SEQ numbering and is included in automatic lists.
for p in doc.paragraphs:
    if p.style.name!='Caption':continue
    text=p.text
    is_table=text.startswith('ตารางที่')
    title=re.sub(r'^(ภาพที่|ตารางที่)\s*\d*\s*','',text)
    for child in list(p._p):
        if child.tag!=qn('w:pPr'):p._p.remove(child)
    p.add_run('ตารางที่ ' if is_table else 'ภาพที่ ')
    field(p,' SEQ '+('Table' if is_table else 'Figure')+' \\* ARABIC ','1')
    p.add_run('  '+title)
update=OxmlElement('w:updateFields');update.set(qn('w:val'),'true');doc.settings.element.append(update)
output=root/'CoffeeBackoffice_6605675_Menu_Recommendations_Rev8.docx'
doc.save(output)
print(output)
