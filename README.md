# Coffee Backoffice

ระบบจัดการร้านกาแฟสาขาเดียว รองรับการขายหน้าร้าน (POS) การสั่งผ่าน QR ที่โต๊ะ การติดตามออเดอร์บนหน้าจอบาร์ (KDS) การจัดการสูตรและสต็อก รายงานยอดขาย และเมนูแนะนำจากสถิติการขาย

พัฒนาด้วย React, Node.js และ PostgreSQL

## เริ่มใช้งานบน Windows

ต้องมี Node.js 22.14 ขึ้นไป, PostgreSQL 18

1. สร้างฐานข้อมูลชื่อ `coffee_backoffice` ใน PostgreSQL
2. คัดลอก `.env.example` เป็น `.env` แล้วตั้ง `DATABASE_URL`, `SEED_OWNER_EMAIL` และ `SEED_OWNER_PASSWORD` (อย่างน้อย 12 ตัวอักษร และไม่เกิน 72 ไบต์ UTF-8)
3. รันจากโฟลเดอร์โปรเจกต์

```powershell
npm ci
npm run db:migrate
npm run db:seed
npm run build
npm run local
```

เปิด [localhost:3001](http://localhost:3001) แล้วเข้าสู่ระบบด้วยบัญชีที่ตั้งไว้ใน `.env` คำสั่ง `npm run local` เปิดเว็บและ API ของร้าน

ถ้าจะทดสอบ QR บนมือถือ ให้เชื่อมมือถือกับคอมในเครือข่ายเดียวกัน ใช้ `npm run local:lan` แทน แล้วเปิดหน้า **โต๊ะ / QR** เพื่อใช้ QR จาก IP ปัจจุบัน

## เอกสาร

- [คู่มือเปิดร้าน ปิดวัน และสำรองข้อมูล](docs/operations.md)
- [โครงสร้างระบบ แผนภาพ และพจนานุกรมข้อมูล](docs/system-design.md)
- [เมนูแนะนำ สถิติ และข้อมูลทดลอง](docs/menu-recommendations.md)
