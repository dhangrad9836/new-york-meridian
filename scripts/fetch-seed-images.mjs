#!/usr/bin/env node
/**
 * One-time helper used to fetch the credited Commons photos that ship with the
 * seeded edition. The live site only serves the downloaded local copies, so it
 * never hotlinks an image at runtime. Re-run with `node scripts/fetch-seed-images.mjs`.
 */
import { mkdir, writeFile } from 'node:fs/promises';

const UA = 'MeridianNews/1.0 (https://github.com/; newsroom@example.com)';
const OUT_DIR = 'assets/images';

// `page` resolves through Wikipedia's pageimage; `file` is an exact Commons title.
const IMAGES = [
  { key: 'kyiv', page: 'Kyiv', alt: 'A panoramic view of central Kyiv, Ukraine.', caption: 'Kyiv, Ukraine, the capital, where Russian drone attacks killed one person on Sunday. File photo.' },
  { key: 'noreaster', page: "Nor'easter", alt: 'A satellite image of a large nor’easter off the U.S. East Coast.', caption: 'A satellite image of a January 2018 nor’easter. Forecasters expect a similar coastal storm on Monday. File photo.' },
  { key: 'capitol', page: 'United States Capitol', alt: 'The east front of the United States Capitol.', caption: 'The United States Capitol. The Export Controls Modernization Act passed the House 331–0 and the Senate by unanimous consent.' },
  { key: 'havana', file: 'File:AvMalecon-LaHabanaCuba-04735.jpg', alt: 'The Malecón seawall in Havana, Cuba.', caption: 'The Malecón in Havana. Washington has tightened sanctions and oil restrictions on Cuba this year. File photo.' },
  { key: 'belgrade', page: 'Belgrade', alt: 'A panorama of Belgrade, Serbia.', caption: 'Belgrade, the Serbian capital, where Radomir Saičić was on course for a first-round presidential win. File photo.' },
  { key: 'telaviv-protest', page: '2023 Israeli anti-judicial reform protests', alt: 'A crowd of protesters demonstrating with Israeli flags.', caption: 'A protest in Israel in 2023. File photo: Saturday’s demonstration was the third consecutive weekly protest against Prime Minister Gadi Eisenkot’s government.' },
  { key: 'nyc', page: 'New York City', alt: 'The Empire State Building rises above the Manhattan skyline.', caption: 'Manhattan on a clear day. Forecasters warn of flooding rain and wind gusts up to 58 m.p.h. on Monday. File photo.' },
  { key: 'times-square', page: 'Times Square', alt: 'Times Square at night, filled with billboards and crowds.', caption: 'Times Square. The crystal ball will drop at midnight on Dec. 31 to mark the start of 2027. File photo.' },
  { key: 'soho-church', page: 'St. Anthony of Padua Church (Manhattan)', alt: 'The brick and stone facade of St. Anthony of Padua Church in SoHo.', caption: 'The Church of St. Anthony of Padua on West Houston Street in SoHo.' },
  { key: 'tokyo', page: 'Economy of Japan', alt: 'Office towers in Marunouchi, Tokyo, in autumn.', caption: 'The Marunouchi district of Tokyo. Japan’s factory output rose just 0.2 percent in November. File photo.' },
  { key: 'hydrothermal', page: 'Hydrothermal vent', alt: 'A black smoker hydrothermal vent on the ocean floor.', caption: 'A black smoker vents mineral-rich water on the seafloor. Endurance Energy tested a geothermal plant near a vent off Oregon. File photo: NOAA.' },
  { key: 'coral', page: 'Coral reef', alt: 'A vivid coral reef with a blue starfish.', caption: 'A coral reef. Hawai‘i’s new parametric reef insurance policy paid out after two hurricanes this year. File photo.' },
  { key: 'sydney', page: 'Sydney Opera House', alt: 'The Sydney Opera House beside the harbour.', caption: 'Sydney recorded its coldest Christmas in 14 years as a coastal low brought rain and wind. File photo.' },
  { key: 'metlife', page: 'MetLife Stadium', alt: 'An aerial view of MetLife Stadium in East Rutherford, New Jersey.', caption: 'MetLife Stadium, where the Jets beat the Patriots 34–0 on Sunday.' },
  { key: 'opera-kyiv', page: 'National Opera of Ukraine', alt: 'The columned facade of the National Opera of Ukraine in Kyiv.', caption: 'The National Opera of Ukraine in Kyiv. Its new ballet honours composer Volodymyr Zaremba. File photo.' },
  { key: 'brooklyn-museum', page: 'Brooklyn Museum', alt: 'The entrance of the Brooklyn Museum on Eastern Parkway.', caption: 'The Brooklyn Museum. More than 300 works entered its collection between December 2025 and October 2026.' },
  { key: 'la-river', file: 'File:The Los Angeles River in Reseda after several days of rain (November 2025).jpg', alt: 'The Los Angeles River running high after several days of rain.', caption: 'The Los Angeles River in Reseda after a storm in November 2025. Forecasters expect two atmospheric rivers this week. File photo.' },
  { key: 'airport', page: 'Hartsfield–Jackson Atlanta International Airport', alt: 'An airport terminal concourse with travellers and aircraft.', caption: 'Travelers faced delays on Sunday as a winter storm approached the East Coast. File photo.' },
  { key: 'pfchangs', page: "P.F. Chang's", alt: 'The exterior of a P.F. Chang’s restaurant.', caption: 'P.F. Chang’s opened its U.S. restaurants on Christmas Day for the first time in its 33-year history. File photo.' },
];

function stripHtml(value = '') {
  return String(value)
    .replace(/<[^>]*>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

async function getJson(url) {
  for (let attempt = 1; attempt <= 4; attempt += 1) {
    const res = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/json' } });
    if (res.ok) return res.json();
    if (res.status === 429 || res.status >= 500) {
      await new Promise((r) => setTimeout(r, attempt * 1500));
      continue;
    }
    throw new Error(`HTTP ${res.status} for ${url}`);
  }
  throw new Error(`Gave up on ${url}`);
}

async function resolveFile(item) {
  if (item.file) return item.file;
  const api = `https://en.wikipedia.org/w/api.php?action=query&titles=${encodeURIComponent(item.page)}&prop=pageimages&piprop=name&redirects=1&format=json`;
  const data = await getJson(api);
  const page = Object.values(data.query?.pages || {})[0];
  if (!page || page.missing !== undefined || !page.pageimage) {
    throw new Error(`No pageimage for ${item.page}`);
  }
  return `File:${page.pageimage}`;
}

async function main() {
  await mkdir(OUT_DIR, { recursive: true });
  const credits = {};
  for (const item of IMAGES) {
    try {
      const fileTitle = await resolveFile(item);
      const api = `https://commons.wikimedia.org/w/api.php?action=query&titles=${encodeURIComponent(fileTitle)}&prop=imageinfo&iiprop=url%7Cextmetadata&iiurlwidth=960&format=json`;
      const data = await getJson(api);
      const page = Object.values(data.query?.pages || {})[0];
      const info = page?.imageinfo?.[0];
      if (!info?.thumburl && !info?.url) throw new Error(`No image URL for ${fileTitle}`);
      const src = info.thumburl || info.url;
      const meta = info.extmetadata || {};
      const license = stripHtml(meta.LicenseShortName?.value || 'See source');
      const artist = stripHtml(meta.Artist?.value || 'Unknown author').slice(0, 90) || 'Unknown author';
      const dest = `${OUT_DIR}/${item.key}.jpg`;
      let downloaded = false;
      for (let attempt = 1; attempt <= 3 && !downloaded; attempt += 1) {
        const res = await fetch(src, { headers: { 'User-Agent': UA, Accept: 'image/jpeg,image/*' } });
        if (res.ok) {
          const buf = Buffer.from(await res.arrayBuffer());
          if (buf.length < 5000) throw new Error(`Downloaded file too small (${buf.length} bytes)`);
          await writeFile(dest, buf);
          downloaded = true;
        } else {
          await new Promise((r) => setTimeout(r, attempt * 1500));
        }
      }
      if (!downloaded) throw new Error('Download failed');
      credits[item.key] = {
        src: `assets/images/${item.key}.jpg`,
        alt: item.alt,
        caption: item.caption,
        credit: `${artist} / Wikimedia Commons, ${license}`,
        sourcePage: `https://commons.wikimedia.org/wiki/${encodeURIComponent(fileTitle.replace(/ /g, '_'))}`,
        license,
      };
      console.log(`OK  ${item.key.padEnd(15)} ${license} — ${artist}`);
    } catch (error) {
      console.error(`FAIL ${item.key}: ${error.message}`);
    }
    await new Promise((r) => setTimeout(r, 350));
  }
  await writeFile('content/image-credits.json', JSON.stringify(credits, null, 2) + '\n');
  console.log(`\nWrote ${Object.keys(credits).length}/${IMAGES.length} images to ${OUT_DIR} and content/image-credits.json`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
