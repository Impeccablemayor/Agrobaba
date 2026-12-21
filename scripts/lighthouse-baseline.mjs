import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const url = process.argv[2] || 'http://localhost:4173/';
const label = process.argv[3] || 'before';
const outputDir = 'lighthouse-reports';
mkdirSync(outputDir, { recursive: true });

const args = [
  'lighthouse', url,
  '--chrome-flags=--headless=new --no-sandbox --disable-gpu',
  '--output=json',
  `--output-path=${outputDir}/${label}.json`,
  '--only-categories=performance',
  '--form-factor=mobile',
  '--screenEmulation.mobile=true',
  '--screenEmulation.width=412',
  '--screenEmulation.height=823',
  '--screenEmulation.deviceScaleFactor=1.75',
  '--throttling-method=simulate',
  '--throttling.rttMs=150',
  '--throttling.throughputKbps=1638.4',
  '--throttling.cpuSlowdownMultiplier=4',
  '--quiet',
  '--no-enable-error-reporting',
];

const result = spawnSync('npx.cmd', ['--yes', ...args], { encoding: 'utf8', shell: true });
if (result.status !== 0) {
  console.error(result.stdout, result.stderr);
  process.exit(result.status || 1);
}

const report = JSON.parse(readFileSync(`${outputDir}/${label}.json`, 'utf8'));
const audits = report.audits;
const metrics = {
  label,
  url,
  performance: report.categories.performance.score * 100,
  fcp: audits['first-contentful-paint'].displayValue,
  lcp: audits['largest-contentful-paint'].displayValue,
  tbt: audits['total-blocking-time'].displayValue,
  cls: audits['cumulative-layout-shift'].displayValue,
  speedIndex: audits['speed-index'].displayValue,
  totalTransferKb: +(audits['total-byte-weight'].numericValue / 1024).toFixed(1),
  requests: audits['network-requests'].details.items.length,
  fontTransferKb: +(
    audits['network-requests'].details.items
      .filter((r) => r.resourceType === 'Font' || /woff2?|ttf|font/i.test(r.url))
      .reduce((sum, r) => sum + (r.transferSize || 0), 0) / 1024
  ).toFixed(1),
  thirdPartyRequests: audits['third-party-summary']?.details?.items?.length ?? 0,
  unusedCss: audits['unused-css-rules']?.displayValue,
  renderBlocking: audits['render-blocking-resources']?.displayValue,
  lcpElement: audits['largest-contentful-paint-element']?.details?.items?.[0]?.node?.snippet,
  clsItems: (audits['layout-shift-elements']?.details?.items ?? []).map((i) => ({
    score: i.score,
    node: i.node?.snippet,
  })),
  failedRequests: audits['network-requests'].details.items.filter((r) => r.status >= 400).map((r) => ({ url: r.url, status: r.status })),
};
writeFileSync(`${outputDir}/${label}-summary.json`, JSON.stringify(metrics, null, 2));
console.log(JSON.stringify(metrics, null, 2));
