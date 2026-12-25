#!/usr/bin/env node
/** Draws every icon and launch image from the WASALNY mark. Usage: node scripts/make-icons.mjs */
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";

const ROOT = path.resolve(import.meta.dirname, "..");
const BLUE = "#1769AA";
const RES = "android/app/src/main/res";
const mark = (line, dot, pin, hole) =>
  `<path d="M12 36 C12 26, 22 28, 22 20 S30 12, 34 14" fill="none" stroke="${line}" stroke-width="4" stroke-linecap="round"/><circle cx="12" cy="36" r="3.5" fill="${dot}"/>` +
  `<path fill-rule="evenodd" d="M34 7a7 7 0 0 1 7 7c0 5.2-7 12-7 12s-7-6.8-7-12a7 7 0 0 1 7-7z${hole ? "" : "M34 11.4a2.6 2.6 0 1 0 0 5.2a2.6 2.6 0 0 0 0-5.2z"}" fill="${pin}"/>${hole ? `<circle cx="34" cy="14" r="2.6" fill="${hole}"/>` : ""}`;
const COLOUR = mark("#56B4E9", "#fff", "#FF9F43", "#fff");
const WHITE = mark("#fff", "#fff", "#fff", null);

/** The mark centred on a canvas; `share` is how much of the shorter side it covers. */
function svg(w, h, { art = COLOUR, bg = BLUE, share = 0.8, radius = 0, extra = "" } = {}) {
  const size = Math.min(w, h) * share;
  const k = size / 34; // the mark's drawn area is about 34 units, centred on (24.75, 23.25)
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${bg ? `<rect width="${w}" height="${h}" rx="${radius}" fill="${bg}"/>` : ""}` +
      `<g transform="translate(${w / 2 - 24.75 * k} ${h / 2 - 23.25 * k}) scale(${k})">${art}</g>${extra}</svg>`,
  );
}

async function save(file, w, h, options, opaque = false) {
  const target = path.join(ROOT, file);
  mkdirSync(path.dirname(target), { recursive: true });
  const image = sharp(svg(w, h, options));
  await (opaque ? image.flatten({ background: BLUE }).removeAlpha() : image).png({ compressionLevel: 9 }).toFile(target);
}

const DENSITIES = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };
const PORTRAIT = { mdpi: [320, 480], hdpi: [480, 800], xhdpi: [720, 1280], xxhdpi: [960, 1600], xxxhdpi: [1280, 1920] };
const jobs = [
  save("public/icon-192.png", 192, 192, { radius: 44, share: 0.66 }),
  save("public/icon-512.png", 512, 512, { radius: 116, share: 0.66 }),
  save("public/icon-maskable-512.png", 512, 512, { share: 0.52 }, true),
  save("src/app/apple-icon.png", 180, 180, { share: 0.64 }, true),
  save("store/play-icon-512.png", 512, 512, { share: 0.64 }, true),
  save("ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png", 1024, 1024, { share: 0.64 }, true),
  save(`${RES}/drawable/splash.png`, 480, 320, { share: 0.4 }, true),
  ...["splash-2732x2732", "splash-2732x2732-1", "splash-2732x2732-2"].map((n) => save(`ios/App/App/Assets.xcassets/Splash.imageset/${n}.png`, 2732, 2732, { share: 0.13 }, true)),
  ...Object.entries(DENSITIES).flatMap(([d, k]) => [
    save(`${RES}/mipmap-${d}/ic_launcher.png`, 48 * k, 48 * k, { radius: 10 * k, share: 0.66 }),
    save(`${RES}/mipmap-${d}/ic_launcher_round.png`, 48 * k, 48 * k, { radius: 24 * k, share: 0.56 }),
    save(`${RES}/mipmap-${d}/ic_launcher_foreground.png`, 108 * k, 108 * k, { bg: null, share: 0.42 }),
    save(`${RES}/mipmap-${d}/ic_launcher_monochrome.png`, 108 * k, 108 * k, { bg: null, art: WHITE, share: 0.42 }),
    save(`${RES}/drawable-${d}/ic_stat_wasalny.png`, 24 * k, 24 * k, { bg: null, art: WHITE, share: 0.92 }),
    save(`${RES}/drawable-port-${d}/splash.png`, ...PORTRAIT[d], { share: 0.36 }, true),
    save(`${RES}/drawable-land-${d}/splash.png`, ...[...PORTRAIT[d]].reverse(), { share: 0.36 }, true),
  ]),
];
await Promise.all(jobs);

const adaptive = `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@color/ic_launcher_background"/>
    <foreground android:drawable="@mipmap/ic_launcher_foreground"/>
    <monochrome android:drawable="@mipmap/ic_launcher_monochrome"/>
</adaptive-icon>
`;
for (const n of ["ic_launcher", "ic_launcher_round"]) writeFileSync(path.join(ROOT, RES, `mipmap-anydpi-v26/${n}.xml`), adaptive);
writeFileSync(path.join(ROOT, RES, "values/ic_launcher_background.xml"), `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">${BLUE}</color>\n</resources>\n`);
console.log(`${jobs.length} images written`);
