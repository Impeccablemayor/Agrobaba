import { chromium } from '@playwright/test';

const browser = await chromium.launch({
  headless: true,
  executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
});
const page = await browser.newPage({ viewport: { width: 412, height: 823 }, deviceScaleFactor: 2 });
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push(String(e)));

await page.goto('http://127.0.0.1:4173/', { waitUntil: 'domcontentloaded' });
await page.waitForSelector('#hp-hero-title', { timeout: 15000 });
await page.waitForTimeout(1500);

const result = await page.evaluate(() => {
  const img = (sel) => {
    const el = document.querySelector(sel);
    if (!el) return null;
    return { complete: el.complete, naturalWidth: el.naturalWidth, w: el.getBoundingClientRect().width, h: el.getBoundingClientRect().height };
  };
  return {
    heroTitle: document.querySelector('#hp-hero-title')?.textContent?.trim(),
    heroTitleVisible: !!document.querySelector('#hp-hero-title')?.getBoundingClientRect().height,
    navbarLogo: img('.navbar-brand-logo-img'),
    footerLogo: img('.footer-brand-logo-img'),
    heroImage: img('.hp-hero-media img'),
    search: !!document.querySelector('.hp-search'),
    popular: !!document.querySelector('.hp-popular'),
    toastCount: document.querySelectorAll('.app-toast').length,
    banner: !!document.querySelector('.server-unavailable-banner'),
    faSolid: document.fonts.check('900 16px "Font Awesome 6 Free"'),
    jakarta: document.fonts.check('800 16px "Plus Jakarta Sans"'),
    scrollHeight: document.documentElement.scrollHeight,
  };
});
console.log(JSON.stringify({ ...result, consoleErrors: errors }, null, 2));
await page.screenshot({ path: 'lighthouse-reports/home-after.png', fullPage: false });
await browser.close();
