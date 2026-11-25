// Render a page of the running app to PDF with local Chrome (same engine as production).
//   node scripts/pdf-local.mjs <url> <out.pdf>
import fs from "node:fs";
import puppeteer from "puppeteer-core";

const [url, out] = process.argv.slice(2);
const candidates = [
  process.env.CHROME_PATH,
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "/usr/bin/google-chrome",
].filter(Boolean);
const executablePath = candidates.find((p) => fs.existsSync(p));
if (!executablePath) throw new Error("No Chrome found. Set CHROME_PATH.");

const browser = await puppeteer.launch({ executablePath, headless: true, args: ["--no-sandbox", "--enable-unsafe-swiftshader"] });
try {
  const page = await browser.newPage();
  await page.goto(url, { waitUntil: "networkidle0", timeout: 120_000 });
  await page.evaluate(() => document.fonts.ready);
  await page.emulateMediaType("print");
  await page.pdf({ path: out, format: "A4", printBackground: true, preferCSSPageSize: true, margin: { top: 0, right: 0, bottom: 0, left: 0 } });
  console.log("Wrote", out);
} finally {
  await browser.close();
}
