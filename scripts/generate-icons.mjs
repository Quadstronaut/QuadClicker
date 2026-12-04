// Regenerates every icon file from the two SVG sources in assets/icon (the source of truth):
//   quadclicker-small.svg  bold pictogram drawn on a 16 px grid, rendered at 16, 24, 32 and 48 px
//   quadclicker.svg        the detailed line art, rendered at 64 px and up (and the Linux scalable icon)
// Below 64 px the line art's strokes (3-16 units of 512) are at most 1.5 px wide and smear into
// a blob, so small sizes get their own drawing of the same idea instead of a scaled-down copy.
// Run:  NODE_PATH=<dir containing node_modules/playwright> node scripts/generate-icons.mjs
// Needs: Playwright (headless Chromium) for PNGs, Python 3 + Pillow for the .ico.
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, copyFileSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const svgPath = path.join(root, 'assets/icon/quadclicker.svg');            // large art
const smallSvgPath = path.join(root, 'assets/icon/quadclicker-small.svg'); // small art
const pngDir = path.join(root, 'assets/icon/png');
const sizes = [16, 24, 32, 48, 64, 128, 256, 512];
const SMALL_MAX = 48; // sizes up to and including this one are rendered from the small art
const largeSvg = readFileSync(svgPath, 'utf8');
const smallSvg = readFileSync(smallSvgPath, 'utf8');

mkdirSync(pngDir, { recursive: true });
const browser = await chromium.launch();
try {
  for (const s of sizes) {
    const svg = s <= SMALL_MAX ? smallSvg : largeSvg;
    // Fresh context per size; the SVG is scaled by the browser at exactly s x s px.
    const ctx = await browser.newContext({ viewport: { width: s, height: s }, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    await page.setContent(
      `<html><body style="margin:0;background:transparent">` +
      `<img id="i" style="display:block;width:${s}px;height:${s}px" ` +
      `src="data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}"></body></html>`);
    await page.waitForFunction(() => document.getElementById('i').complete);
    await page.screenshot({ path: path.join(pngDir, `quadclicker-${s}.png`), omitBackground: true,
                            clip: { x: 0, y: 0, width: s, height: s } });
    await ctx.close();
  }
} finally {
  await browser.close();
}

// Multi-size Windows .ico (16-256) built from the PNGs above, so its 16-48 frames carry the small art.
// Windows draws the frame nearest the size it needs: Explorer for the exe, the window's title bar and
// Alt+Tab, and the tray (TrayManager asks for the small-icon size). The Linux hicolor PNGs are these
// same files (linux/CMakeLists.txt installs them per size).
const py = `
from PIL import Image
import sys
d, out = sys.argv[1], sys.argv[2]
sizes = [16, 24, 32, 48, 64, 128, 256]
imgs = [Image.open(f"{d}/quadclicker-{s}.png").convert("RGBA") for s in sizes]
imgs[-1].save(out, format="ICO", sizes=[(s, s) for s in sizes], append_images=imgs[:-1])
`;
const ico = path.join(root, 'assets/icon/quadclicker.ico');
execFileSync('python', ['-c', py, pngDir, ico], { stdio: 'inherit' });

// Copy the consumers' files into place.
copyFileSync(ico, path.join(root, 'windows/Assets/quadclicker.ico'));
copyFileSync(svgPath, path.join(root, 'linux/assets/quadclicker.svg'));
console.log('icons regenerated');
