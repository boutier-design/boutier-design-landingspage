import puppeteer from 'puppeteer';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const url   = process.argv[2] || 'http://localhost:3000';
const label = process.argv[3] || '';

// Ensure output directory exists
const screenshotsDir = path.join(__dirname, 'temporary screenshots');
if (!fs.existsSync(screenshotsDir)) {
  fs.mkdirSync(screenshotsDir, { recursive: true });
}

// Auto-increment filename
function getNextFilename() {
  const existing = fs.readdirSync(screenshotsDir)
    .filter(f => f.startsWith('screenshot-') && f.endsWith('.png'))
    .map(f => {
      const match = f.match(/screenshot-(\d+)/);
      return match ? parseInt(match[1], 10) : 0;
    });
  const next = existing.length > 0 ? Math.max(...existing) + 1 : 1;
  const suffix = label ? `-${label}` : '';
  return path.join(screenshotsDir, `screenshot-${next}${suffix}.png`);
}

(async () => {
  const browser = await puppeteer.launch({
    headless: 'new',
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 2 });
  await page.goto(url, { waitUntil: 'networkidle2', timeout: 30000 });

  // Trigger all scroll-reveal elements so they're visible in the full-page screenshot
  await page.evaluate(() => {
    document.querySelectorAll('.reveal').forEach(el => el.classList.add('visible'));
  });

  // Scroll slowly to trigger any lazy-loaded images, then back to top
  await page.evaluate(async () => {
    await new Promise(resolve => {
      let y = 0;
      const step = 400;
      const timer = setInterval(() => {
        window.scrollBy(0, step);
        y += step;
        if (y >= document.body.scrollHeight) {
          window.scrollTo(0, 0);
          clearInterval(timer);
          resolve();
        }
      }, 80);
    });
  });

  // Short wait for any final paint
  await new Promise(r => setTimeout(r, 500));

  const filename = getNextFilename();
  await page.screenshot({ path: filename, fullPage: true });
  console.log(`Screenshot saved: ${filename}`);

  await browser.close();
})();
