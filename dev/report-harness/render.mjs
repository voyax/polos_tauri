// DEV ONLY —— 构建后的报告测试页 → 截图与打印 PDF
// 用法：node dev/report-harness/render.mjs <baseUrl> <outDir>
// 需要 playwright-core（通过 PLAYWRIGHT_CORE 环境变量指定路径）。
import { createRequire } from "module";
import fs from "fs";
import path from "path";

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_CORE || "playwright-core");
const [baseUrl, outDir] = process.argv.slice(2);
fs.mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch(process.env.PW_CHANNEL ? { channel: process.env.PW_CHANNEL } : {});
const page = await browser.newPage({ viewport: { width: 1000, height: 1400 }, deviceScaleFactor: 2 });
page.on("console", (m) => m.type() === "error" && console.log("[console]", m.text()));
page.on("pageerror", (e) => console.log("[pageerror]", e.message));

await page.goto(`${baseUrl}/index.html?view=report`, { waitUntil: "networkidle" });
await page.evaluate(() => document.fonts.ready);
await page.waitForTimeout(500);

const sheets = page.locator(".report-modal > div > div.flex-1 .report-sheet");
const count = await sheets.count();
console.log("preview sheets:", count);
for (let i = 0; i < count; i++) {
  const file = path.join(outDir, `report-page${i + 1}.png`);
  await sheets.nth(i).screenshot({ path: file });
  console.log("wrote", file);
}

// 打印：使用 print 媒体（只输出 .print-root）
const pdfFile = path.join(outDir, "report.pdf");
await page.pdf({ path: pdfFile, preferCSSPageSize: true, printBackground: true });
console.log("wrote", pdfFile);

// 打印布局检查：每页内容高度
await page.emulateMedia({ media: "print" });
const info = await page.evaluate(() => {
  const root = document.querySelector(".print-root");
  const visible = root && getComputedStyle(root).display !== "none";
  const hiddenOthers = [...document.body.children]
    .filter((el) => el !== root)
    .every((el) => getComputedStyle(el).display === "none");
  const pages = [...document.querySelectorAll(".print-root .report-page")].map((p) =>
    Math.round(p.getBoundingClientRect().height)
  );
  const svgs = [...document.querySelectorAll(".print-root svg.recharts-surface")].map((s) => [
    s.getAttribute("width"),
    s.getAttribute("height"),
  ]);
  const babyDots = document.querySelectorAll(".print-root .recharts-line-dots circle").length;
  return { visible, hiddenOthers, pages, svgs, babyDots };
});
console.log("print check:", JSON.stringify(info), "(content area 273mm ≈ 1032px)");
await page.emulateMedia({ media: "screen" });

// 男童头围曲线
await page.goto(`${baseUrl}/index.html?view=boy`, { waitUntil: "networkidle" });
await page.evaluate(() => document.fonts.ready);
await page.waitForTimeout(800);
const boyFile = path.join(outDir, "hc-chart-boy.png");
await page.locator("#boy-chart").screenshot({ path: boyFile });
const boyDots = await page.locator("#boy-chart .recharts-line-dots circle").count();
console.log("wrote", boyFile, "baby dots:", boyDots);

await browser.close();
