"""Incrementally update the retained Rev8 report for the customer menu helper."""
from pathlib import Path
from copy import deepcopy
from docx import Document
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Cm, Pt
from docx.enum.text import WD_ALIGN_PARAGRAPH
from PIL import Image, ImageDraw, ImageFont

root = Path('.local/word')
assets = root / 'rev9-assets'
assets.mkdir(parents=True, exist_ok=True)
doc = Document('docs/report/CoffeeBackoffice_6605675_Menu_Recommendations_Rev8.docx')
original = list(doc.paragraphs)
body_template = next(p for p in original if p.style.name == 'Normal' and p.text.startswith('โครงงานนี้พัฒนา'))

def replace(p, text):
    runs = list(p.runs)
    if runs:
        runs[0].text = text
        for run in runs[1:]:
            run.text = ''
    else:
        p.add_run(text)

def anchor(text):
    return next(p for p in original if p.text == text and p.style.name.startswith('Heading'))

def para(before, text, style='Normal'):
    p = before.insert_paragraph_before(text, style)
    if style == 'Heading 2':
        preceding = original[:original.index(before)]
        template = next(x for x in reversed(preceding) if x.style.name == 'Heading 2')
        num = template._p.xpath('./w:pPr/w:numPr')
        if num:
            p._p.get_or_add_pPr().append(deepcopy(num[0]))
    if style == 'Normal':
        pr = body_template._p.pPr
        if p._p.pPr is not None:
            p._p.remove(p._p.pPr)
        p._p.insert(0, deepcopy(pr))
        p.paragraph_format.page_break_before = False
        p.paragraph_format.keep_with_next = False
        p.paragraph_format.widow_control = True
        p.alignment = WD_ALIGN_PARAGRAPH.LEFT
    return p

def section(before, title, texts):
    para(before, title, 'Heading 2')
    for text in texts:
        para(before, text)

def field(p, instruction):
    for kind in ['begin', 'instruction', 'separate', 'result', 'end']:
        run = OxmlElement('w:r')
        if kind in ['begin','separate','end']:
            node = OxmlElement('w:fldChar'); node.set(qn('w:fldCharType'), kind)
        elif kind == 'instruction':
            node = OxmlElement('w:instrText'); node.text = instruction
        else:
            node = OxmlElement('w:t'); node.text = '1'
        run.append(node); p._p.append(run)

def caption(before, title, table=False):
    p = para(before, '', 'Caption')
    p.add_run('ตารางที่ ' if table else 'ภาพที่ ')
    field(p, ' SEQ ' + ('Table' if table else 'Figure') + ' \\* ARABIC ')
    p.add_run('  ' + title)
    return p

def picture(before, file, title, width=7.5):
    p = para(before, '')
    p.paragraph_format.first_line_indent = Cm(0)
    p.paragraph_format.keep_with_next = True
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.add_run().add_picture(str(assets/file), width=Cm(width))
    caption(before, title)

def table(before, title, headers, rows):
    caption(before, title, True)
    t = doc.add_table(rows=1, cols=len(headers))
    t.style = 'Table Grid'
    before._p.addprevious(t._tbl)
    for c, value in zip(t.rows[0].cells, headers):
        c.text = value
    repeat = OxmlElement('w:tblHeader'); t.rows[0]._tr.get_or_add_trPr().append(repeat)
    for values in rows:
        for c, value in zip(t.add_row().cells, values):
            c.text = value
    for row in t.rows:
        for c in row.cells:
            for p in c.paragraphs:
                p.paragraph_format.space_after = Pt(3)
                p.paragraph_format.keep_with_next = False
                for r in p.runs:
                    r.font.name = 'TH Sarabun New'; r.font.size = Pt(14)
    return t

# Preserve the existing four-paragraph background, formatting, and all other modules.
for p in original:
    if p.text.startswith('ส่วนเมนูน่าสนใจประกอบด้วย'):
        replace(p, 'ส่วนเมนูน่าสนใจประกอบด้วยเมนูที่เจ้าของร้านเลือกและเมนูขายดีจากสถิติย้อนหลัง 30 วัน ผู้จัดการดูสถิติช่วง 7 หรือ 30 วันได้ หน้าลูกค้าแสดงรายการแบบสไลด์และมีส่วนช่วยเลือกเมนูจากข้อความสั้นเกี่ยวกับประเภท รสหวาน และงบประมาณ โดยใช้กฎกรองเมนูที่เปิดขายจริง ระบบไม่นับรายการคืนเงิน ยกเลิก หรือรายการจำลองเป็นยอดขายดี และแยกข้อมูลทดลองออกจากธุรกรรมร้าน')
    elif p.text.startswith('Menu recommendations combine owner-selected'):
        replace(p, 'Menu recommendations combine owner-selected products and eligible bestsellers over the last 30 days. A fixed-size carousel presents available items, while a local rule-based menu helper filters the current catalog using preferences and budget. The helper does not call an external language model. Staff can review 7-day or 30-day statistics; synthetic observations remain separate from operational sales.')

ch3 = anchor('วิธีดำเนินงานและการออกแบบระบบ')
section(ch3, 'หลักการช่วยเลือกเมนูด้วยกฎ', [
    'การช่วยเลือกเมนูในโครงงานใช้กฎที่ตรวจสอบได้ แทนการสร้างคำตอบแบบอิสระ ระบบรับข้อความสั้นแล้วแปลงเป็นเงื่อนไข เช่น ไม่เอากาแฟ ไม่หวาน และงบไม่เกิน 70 บาท จากนั้นกรองข้อมูลชื่อสินค้า หมวด ราคาเริ่มต้น สถานะเปิดขาย ตัวเลือก และป้ายแนะนำที่ได้รับจากระบบร้าน',
    'วิธีนี้เหมาะกับขอบเขตเมนูของร้านที่มีจำนวนจำกัด สามารถตรวจสอบเหตุผลของผลลัพธ์และทดสอบซ้ำได้ โดยไม่ต้องส่งข้อความไปบริการภายนอก อย่างไรก็ตาม ระบบไม่ได้เข้าใจภาษาทุกลักษณะ ไม่สร้างเมนูนอกบัญชี และไม่ประเมินสารก่อภูมิแพ้จากชื่อหรือภาพสินค้า',
    'การจัดอันดับมีสองส่วนที่ต้องแยกกัน ส่วนแรกคือการเรียงเมนูที่ผ่านเงื่อนไขของลูกค้า ส่วนที่สองคือป้ายขายดีซึ่งต้องอ้างอิงรายการขายสำเร็จจริง การกรองตรงงบประมาณเพียงอย่างเดียวไม่ใช่หลักฐานว่าเมนูดังกล่าวได้รับความนิยมจากลูกค้า'])

ch4 = anchor('ผลการดำเนินงาน')
section(ch4, 'การออกแบบส่วนช่วยเลือกเมนูของลูกค้า', [
    'หน้าลูกค้ารับแค็ตตาล็อกจาก Node.js ซึ่งอ่าน PostgreSQL เช่นเดียวกับหน้าขาย POS เมื่อกดช่วยเลือกเมนู React จะเปิดกล่องสนทนาและเรียกฟังก์ชัน adviseMenu ภายในเบราว์เซอร์ การวิเคราะห์ข้อความไม่เรียก ChatGPT API และไม่สร้างตารางสนทนาในฐานข้อมูล',
    'ขั้นแรกปรับข้อความเป็นตัวพิมพ์เล็กและแปลงเลขไทยเป็นเลขอารบิก จากนั้นอ่านงบประมาณ ประเภทเมนู ความหวาน ชื่อสินค้าที่ระบุ และคำขอเมนูขายดี เงื่อนไขจากคำถามถัดไปสืบต่อจากคำถามเดิมได้ เช่น เริ่มด้วยไม่เอากาแฟ แล้วเพิ่มงบไม่เกิน 70 บาท การกดเริ่มใหม่ล้างเงื่อนไขและประวัติในหน้าจอ',
    'ระบบคัดเฉพาะเมนูที่เปิดขายและผ่านทุกเงื่อนไข แล้วเรียงตามป้ายแนะนำโดยร้าน ป้ายขายดี ราคา และชื่อสินค้า กรณีขอราคาประหยัดจะให้ราคามาก่อน แสดงผลได้สูงสุดสามรายการพร้อมราคาเริ่มต้น เมื่อกดเลือก ระบบเปิดตัวเลือกสินค้าปกติเพื่อให้ยืนยันความหวานและตัวเลือกเพิ่มเติมก่อนเพิ่มลงตะกร้า',
    'หากไม่พบสินค้า ระบบแจ้งให้ปรับเงื่อนไขโดยไม่สร้างคำตอบขึ้นเอง ข้อความเกี่ยวกับการแพ้ ส่วนผสมที่ต้องหลีกเลี่ยง หรือคาเฟอีนบางรูปแบบจะให้ตรวจสอบกับพนักงาน ระบบไม่รับรองความปลอดภัยของอาหาร และไม่มีการส่งออเดอร์หรือรับเงินจากข้อความสนทนาโดยอัตโนมัติ'])

im = Image.new('RGB', (1400, 820), 'white'); draw = ImageDraw.Draw(im)
font = ImageFont.truetype('C:/Windows/Fonts/tahoma.ttf', 25)
boxes = [(50,90,450,240,'Customer preferences\nType, sweetness, budget'), (550,90,950,240,'Local rule parser\nNormalize and merge filters'), (550,330,950,480,'Current catalog filter\nAvailable products only'), (1000,330,1370,480,'Node.js / PostgreSQL\nCatalog and sales labels'), (550,610,950,760,'Up to three menu results\nOpen existing item editor')]
for x1,y1,x2,y2,text in boxes:
    draw.rounded_rectangle((x1,y1,x2,y2),15,fill='#edf3f0',outline='#46685b',width=3)
    for j,line in enumerate(text.split('\n')): draw.text((x1+18,y1+30+j*42),line,fill='#172d37',font=font)
for a,b in [((450,165),(550,165)),((750,240),(750,330)),((1000,405),(950,405)),((750,480),(750,610))]:
    draw.line([a,b],fill='#46685b',width=4)
    x,y=b;dx,dy=b[0]-a[0],b[1]-a[1]
    draw.polygon([(x,y),(x-12 if dx>0 else x+12 if dx<0 else x-8,y-8 if dx else y-12),(x-12 if dx>0 else x+12 if dx<0 else x+8,y+8 if dx else y-12)],fill='#46685b')
im.save(assets/'helper-flow.png')
picture(ch4, 'helper-flow.png', 'กระบวนการช่วยเลือกเมนูด้วยกฎภายในเบราว์เซอร์', 14.7)
table(ch4, 'โครงสร้างเงื่อนไขชั่วคราวของส่วนช่วยเลือกเมนู', ['ข้อมูล','ชนิดและการใช้','ที่จัดเก็บ'], [
    ['budget','จำนวนเงินสูงสุด หน่วยบาท เทียบกับราคาเริ่มต้น','หน่วยความจำของหน้าลูกค้า'],
    ['kind','กาแฟ ไม่ใช่กาแฟ ขนม หรือเครื่องดื่ม','หน่วยความจำของหน้าลูกค้า'],
    ['sweetness','รสหวานหรือมีตัวเลือกไม่หวาน','หน่วยความจำของหน้าลูกค้า'],
    ['popular / cheap','ต้องมีป้ายขายดี หรือเรียงราคาประหยัดก่อน','หน่วยความจำของหน้าลูกค้า'],
    ['names','รหัสสินค้าที่ตรงชื่อในข้อความ','อ้างอิงรหัสในแค็ตตาล็อกปัจจุบัน'],
    ['history','ประวัติคำถามและคำตอบที่แสดงสูงสุดห้ารอบ','ไม่มีตารางสนทนาใน PostgreSQL']])
section(ch4, 'การออกแบบสไลด์เมนูและแค็ตตาล็อกเพิ่มเติม', [
    'ส่วนเมนูน่าสนใจแสดงครั้งละหนึ่งรายการจากเมนูที่เปิดขายสูงสุดแปดรายการ เรียงเมนูแนะนำโดยร้านก่อนเมนูขายดีและรายการอื่น เลื่อนอัตโนมัติทุกห้าวินาที มีปุ่มก่อนหน้า ถัดไป จุดเลือกรายการ และปุ่มหยุดหรือเล่น สามารถปัดบนจอสัมผัสได้',
    'เมื่อผู้ใช้เลื่อนเมาส์มาที่ส่วนแสดงผล ใช้แป้นพิมพ์โฟกัส หรือสลับแท็บ ระบบพักการเลื่อนตามเงื่อนไขการใช้งาน สำหรับผู้ที่ตั้งค่าลดการเคลื่อนไหว ระบบไม่เริ่มเลื่อนเองจนกว่าจะกดเล่น ความสูงกรอบและพื้นที่รูปกำหนดคงที่ตามขนาดจอเพื่อป้องกันหน้าจอกระโดดระหว่างเปลี่ยนเมนู',
    'บัญชีสินค้าของร้านเพิ่มเครื่องดื่มอีก 12 รายการ เช่น มอคค่า มัทฉะเอสเปรสโซ่ ดาร์กโกโก้ และเครื่องดื่มนมโอ๊ต แต่ละรายการมีราคา สูตร และตัวเลือกความหวาน การเพิ่มเมนูไม่เพิ่มยอดขาย ไม่เพิ่มสต็อก และไม่ทำให้ได้รับป้ายขายดีโดยอัตโนมัติ เมนูที่แสดงต่อลูกค้ายังต้องผ่านเงื่อนไขเปิดขายและมีสูตร'])

ch5 = anchor('บทสรุปและข้อเสนอแนะ')
section(ch5, 'ผลทดสอบส่วนช่วยเลือกเมนู', [
    'การตรวจฟังก์ชัน adviseMenu ใช้ชุดข้อมูลควบคุมที่กำหนดหมวด ราคา ตัวเลือก และสถานะเปิดขายชัดเจน ชุดทดสอบอัตโนมัติห้ากลุ่มผ่านเมื่อวันที่ 11 ธันวาคม 2569 โดยแยกผลทดสอบฟังก์ชันออกจากยอดขายร้านจริงและการประเมินความพึงพอใจ',
    'ตัวอย่างข้อมูลควบคุมมีชาไทยราคา 65 บาท โกโก้และลาเต้ราคา 75 บาท เมื่อถามของหวาน ไม่เอากาแฟ และไม่เกิน 70 บาท ผลที่คาดหวังคือชาไทย ส่วนในหน้าร้านปัจจุบันอาจมีผลลัพธ์อื่นเพิ่มขึ้นตามแค็ตตาล็อก การตรวจจึงใช้เงื่อนไขราคา ประเภท และสถานะเปิดขาย ไม่กำหนดว่าทุกร้านต้องได้ชื่อสินค้าเหมือนกัน'])
table(ch5, 'ผลตรวจพฤติกรรมช่วยเลือกเมนูจากการทดสอบอัตโนมัติ', ['กลุ่มทดสอบ','ผลที่ตรวจ','ผล'], [
    ['หลายเงื่อนไขร่วมกัน','กรองหวาน ไม่เอากาแฟ และงบไม่เกิน 70 บาท ไม่แสดงเมนูปิดขาย','ผ่าน'],
    ['สนทนาต่อเนื่อง','รักษาเงื่อนไขก่อนหน้า รองรับเลขไทย และล้างค่าเมื่อเริ่มใหม่','ผ่าน'],
    ['ความนิยมและข้อควรตรวจสอบ','ไม่สร้างป้ายขายดีเอง และให้พนักงานตรวจเรื่องแพ้อาหาร','ผ่าน'],
    ['ไม่เข้าใจหรือไม่มีผลลัพธ์','ขอให้ระบุใหม่เมื่อข้อความไม่รองรับ และแจ้งเมื่อสินค้าไม่ตรงงบ','ผ่าน'],
    ['ข้อมูลปัจจุบัน','ใช้ราคาและสถานะสินค้าปัจจุบัน กรองตัวเลือกไม่หวานตามแค็ตตาล็อก','ผ่าน']])
para(ch5, 'ตรวจหน้าจอเพิ่มเติมด้วยเบราว์เซอร์ Edge ที่ขนาด 390 × 844 พิกเซล โดยเปิดหน้า QR จริง พิมพ์เงื่อนไข กดส่ง และกดเลือกชาไทยเพื่อเปิดหน้าตัวเลือกสินค้า การจับภาพครั้งนี้ไม่ได้ยืนยันส่งออเดอร์หรือสร้างธุรกรรมขาย ผลดังกล่าวยืนยันเส้นทางใช้งานที่ตรวจ แต่ยังไม่ใช่การทดลองกับลูกค้าจริงหรือการวัดว่ายอดขายเพิ่มขึ้น')

appendix = anchor('ภาคผนวก ข คู่มือจัดการเมนูและคลังวัตถุดิบ')
section(appendix, 'ดูและควบคุมสไลด์เมนูน่าสนใจ', [
    'เปิดลิงก์ QR ของโต๊ะแล้วดูส่วนเมนูน่าสนใจ หน้าจอแสดงรายการครั้งละหนึ่งเมนูพร้อมชื่อ ราคา และเหตุผลที่แสดง หากต้องการเลือกเอง กดลูกศร จุดเลือกรายการ หรือปัดซ้ายขวา กดหยุดเมื่อต้องการอ่านรายละเอียด และกดเล่นเมื่อต้องการให้เปลี่ยนรายการต่อ',
    'ป้ายแนะนำโดยร้านหมายถึงเจ้าของเลือกรายการนั้น ป้ายขายดีใน 30 วันหมายถึงผ่านเกณฑ์สถิติยอดขาย ส่วนป้ายเมนูที่เปิดขายบอกเพียงว่าสามารถเลือกสั่งได้ ห้ามตีความว่าทุกภาพในสไลด์เป็นเมนูขายดี'])
picture(appendix, 'customer-menu.png', 'หน้าลูกค้าพร้อมสไลด์เมนูน่าสนใจและปุ่มช่วยเลือกเมนู')
section(appendix, 'สนทนาเพื่อช่วยเลือกเมนู', [
    'กดช่วยเลือกเมนู แล้วพิมพ์ข้อความสั้น เช่น อยากกินของหวาน ไม่เอากาแฟ ไม่เกิน 70 บาท หรือใช้ปุ่มข้อความตัวอย่าง จากนั้นกดปุ่มส่ง ระบบแสดงเมนูที่ตรงเงื่อนไขได้สูงสุดสามรายการพร้อมราคาเริ่มต้น',
    'ถามต่อเพื่อเพิ่มเงื่อนไขได้ เช่น กำหนดงบในคำถามถัดไป หากต้องการเปลี่ยนความต้องการทั้งหมดให้กดเริ่มใหม่ ถ้าไม่พบรายการ ให้เพิ่มงบหรือลดเงื่อนไข ส่วนคำถามเกี่ยวกับการแพ้อาหารและส่วนผสมควรให้พนักงานตรวจสูตรก่อนสั่ง'])
picture(appendix, 'helper-result.png', 'ผลช่วยเลือกเมนูตามประเภท ความหวาน และงบประมาณ')
section(appendix, 'เลือกสินค้าและตรวจสอบก่อนสั่ง', [
    'กดเลือกเมนูนี้จากคำตอบ ระบบเปิดหน้าสินค้าปกติ ตรวจความหวาน ตัวเลือก ราคา และหมายเหตุ แล้วเพิ่มลงตะกร้า การกดชื่อเมนูในบทสนทนายังไม่ถือว่าได้ส่งออเดอร์',
    'ตรวจตะกร้าและยอดรวมอีกครั้งก่อนยืนยันสั่งอาหาร ราคาในคำตอบเป็นราคาเริ่มต้น ตัวเลือกเพิ่มเติมอาจเพิ่มราคาได้ หลังส่งออเดอร์จึงติดตามสถานะและชำระตามขั้นตอนจ่ายหลังรับประทานของร้าน'])
picture(appendix, 'helper-item.png', 'หน้าตัวเลือกสินค้าที่เปิดจากผลช่วยเลือกเมนู')

limits = anchor('ข้อเสนอแนะ')
para(limits, 'ส่วนช่วยเลือกเมนูรองรับเฉพาะถ้อยคำและรูปแบบเงื่อนไขที่กำหนดในกฎ จึงยังไม่เข้าใจการสนทนาอิสระทุกแบบ ไม่ใช่โมเดลเรียนรู้จากประวัติลูกค้ารายบุคคล และไม่คาดการณ์ยอดขาย การเปลี่ยนแปลงเมนู หมวด หรือชื่อทางเลือกควรทดสอบกฎอีกครั้ง โดยเฉพาะเครื่องดื่มผสมกาแฟและตัวเลือกระดับความหวาน')

# Keep captions ordered as Word SEQ fields and preserve automatic contents.
for p in doc.paragraphs:
    for text in p._p.xpath('.//w:t'):
        if text.text: text.text = text.text.replace('\u200b','')
    for tab in p._p.xpath('./w:pPr/w:tabs/w:tab'):
        if tab.get(qn('w:leader')): tab.set(qn('w:leader'),'none')
for style in doc.styles:
    for tab in style.element.xpath('.//w:tab'):
        if tab.get(qn('w:leader')): tab.set(qn('w:leader'),'none')
output = root / 'CoffeeBackoffice_6605675_Menu_Recommendations_Rev9_Final.docx'
doc.save(output)
print(str(output))
