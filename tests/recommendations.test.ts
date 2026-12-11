import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, expect, test } from "vitest";
import request from "supertest";
import { createApp } from "../src/app.js";
import { readConfig } from "../src/config.js";
import { migrate } from "../src/migrate.js";
import { seedOwner } from "../src/seed.js";
import { testDatabase } from "./database.js";
const origin = "http://localhost:3001";
const password = "Coffee-owner-password1";
let fixture: Awaited<ReturnType<typeof testDatabase>>;
let app: ReturnType<typeof createApp>;
let cookie: string;
let kitchen: string;
let cashier: string;
let product: string;
let ingredient: string;
let option: string;
const write = (url: string, body: object, session = cookie) =>
  request(app)
    .post(url)
    .set("Origin", origin)
    .set("Cookie", session)
    .send(body);
const balance = async () =>
  Number(
    (
      await fixture.db.query(
        "SELECT current_stock FROM ingredients WHERE id=$1",
        [ingredient],
      )
    ).rows[0]?.current_stock,
  );
const orderBody = () => ({
  request_key: randomUUID(),
  type: "takeaway",
  payment_method: "cash",
  items: [{ product_id: product, qty: 1, option_ids: [option] }],
});
beforeAll(async () => {
  fixture = await testDatabase();
  await migrate(fixture.db);
  await seedOwner(fixture.db, "owner@example.com", password);
  app = createApp(
    fixture.db,
    readConfig({ DATABASE_URL: "postgresql://test:test@localhost/test" }),
  );
  const hash = (
    await fixture.db.query("SELECT password_hash FROM users LIMIT 1")
  ).rows[0]?.password_hash;
  for (const role of ["kitchen", "cashier"])
    await fixture.db.query(
      "INSERT INTO users (id,name,email,password_hash,role) VALUES ($1,$2,$3,$4,$2)",
      [randomUUID(), role, `${role}@example.com`, hash],
    );
  await fixture.db.query("INSERT INTO user_branches(user_id,branch_id) SELECT id,'00000000-0000-4000-8000-000000000016' FROM users WHERE role<>'owner' ON CONFLICT DO NOTHING");
  async function login(email: string) {
    const r = await request(app)
      .post("/api/auth/login")
      .set("Origin", origin)
      .send({ email, password })
      .expect(200);
    return r.headers["set-cookie"]![0]!.split(";")[0]!;
  }
  cookie = await login("owner@example.com");
  kitchen = await login("kitchen@example.com");
  cashier = await login("cashier@example.com");
  const category = (
    await write("/api/categories", { name: "กาแฟ" }).expect(201)
  ).body.category.id;
  ingredient = (
    await write("/api/ingredients", {
      name: "เมล็ด",
      unit: "g",
      reorder_point: 100,
      cost_satang: 2,
    }).expect(201)
  ).body.id;
  await write("/api/stock-movements", {
    ingredient_id: ingredient,
    type: "receipt",
    qty: 1000,
    reason: "เปิดร้าน",
  }).expect(204);
  const p = (
    await write("/api/products", {
      name: "ลาเต้",
      category_id: category,
      price_satang: 7500,
      option_groups: [
        {
          name: "ขนาด",
          is_required: true,
          multi_select: false,
          options: [
            { name: "ใหญ่", extra_price_satang: 500 },
            { name: "ปกติ" },
          ],
        },
      ],
    }).expect(201)
  ).body.product;
  product = p.id;
  option = p.option_groups[0].options[0].id;
  await request(app)
    .put(`/api/recipes/${product}`)
    .set("Origin", origin)
    .set("Cookie", cookie)
    .send({
      expected_version: 0,
      ingredients: [{ ingredient_id: ingredient, qty: 18 }],
      steps: [{ instruction: "สกัดช็อต" }],
    })
    .expect(204);
}, 30000);
afterAll(async () => fixture?.close());

test('recommendations separate test observations, enforce permissions and count settled orders', async()=>{
 const read=async(source='actual')=>(await request(app).get('/api/recommendations?source='+source).set('Cookie',cookie).expect(200)).body;
 expect((await read()).products.find((p:any)=>p.id===product).qty).toBe(0);
 const stockBefore=await balance();
 const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Bangkok'}).format(new Date());
 await write('/api/recommendations/demo-sales',{product_id:product,sale_date:today,qty:25,note:'Declared synthetic fixture'}).expect(201);
 expect((await read('demo')).products.find((p:any)=>p.id===product).qty).toBe(25);
 expect((await read()).products.find((p:any)=>p.id===product).qty).toBe(0);
 expect(await balance()).toBe(stockBefore);
 await request(app).get('/api/recommendations').set('Cookie',cashier).expect(403);
 await request(app).get('/api/recommendations').expect(401);
 await request(app).patch('/api/recommendations/'+product).set('Origin',origin).set('Cookie',cookie).send({is_featured:true}).expect(204);
 let catalog=(await request(app).get('/api/catalog').set('Cookie',cookie).expect(200)).body;
 expect(catalog.products.find((p:any)=>p.id===product).is_featured).toBe(true);
 expect(catalog.products.find((p:any)=>p.id===product).is_bestseller).toBe(false);
 const order=(await write('/api/orders',orderBody(),cashier).expect(201)).body.order;
 // Pending orders already paid at checkout are not delivered sales yet.
 expect((await read()).products.find((p:any)=>p.id===product).qty).toBe(0);
 await fixture.db.query("UPDATE order_items SET status='completed',completed_at=now() WHERE order_id=$1",[order.id]);
 await fixture.db.query("UPDATE orders SET status='completed',completed_at=now() WHERE id=$1",[order.id]);
 expect((await read()).products.find((p:any)=>p.id===product).qty).toBe(1);
 catalog=(await request(app).get('/api/catalog').set('Cookie',cookie).expect(200)).body;
 expect(catalog.products.find((p:any)=>p.id===product).is_bestseller).toBe(true);
 await fixture.db.query("UPDATE payments SET status='refunded',refunded_at=now() WHERE order_id=$1",[order.id]);
 expect((await read()).products.find((p:any)=>p.id===product).qty).toBe(0);
 await request(app).get('/api/recommendations?days=90').set('Cookie',cookie).expect(400);
 await write('/api/recommendations/demo-sales',{product_id:product,sale_date:'2099-01-01',qty:1,note:'future'}).expect(400);
 await request(app).get('/api/forecasts').set('Cookie',cookie).expect(404);
});
