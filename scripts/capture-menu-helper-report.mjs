import { chromium } from 'playwright';
import { mkdir } from 'node:fs/promises';

// Read-only capture of an existing table link; never submit a customer order.
const tableUrl = process.argv[2];
if (!tableUrl) throw Error('Usage: node scripts/capture-menu-helper-report.mjs <customer-table-url>');
const url = new URL(tableUrl);
const directory = '.local/word/rev9-assets';
await mkdir(directory, { recursive: true });
const browser = await chromium.launch({ headless: true, ...(process.platform === 'win32' ? { channel: 'msedge' } : {}) });
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(url.href);
  await page.getByRole('button', { name: 'ช่วยเลือกเมนู', exact: true }).waitFor();
  await page.screenshot({ path: directory + '/customer-menu.png' });
  await page.getByRole('button', { name: 'ช่วยเลือกเมนู', exact: true }).click();
  await page.getByRole('textbox', { name: 'อยากกินอะไร' }).fill('อยากกินของหวาน ไม่เอากาแฟ ไม่เกิน 70 บาท');
  await page.getByRole('button', { name: 'ส่งข้อความช่วยเลือกเมนู' }).click();
  await page.getByRole('button', { name: /ชาไทย.*เลือกเมนูนี้/ }).waitFor();
  await page.screenshot({ path: directory + '/helper-result.png' });
  await page.getByRole('button', { name: /ชาไทย.*เลือกเมนูนี้/ }).click();
  await page.screenshot({ path: directory + '/helper-item.png' });
  console.log('Captured three screens. No order submitted.');
} finally { await browser.close(); }
