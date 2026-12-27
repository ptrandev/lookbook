// Records a page through the browser's own frame stream, with the time of each frame, and logs the pointer.

import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { writeFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';

export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Opens Google Chrome. The scale is set at launch, so that the frame stream has the full resolution. */
export async function openPage({ width, height, scale }) {
  const browser = await chromium.launch({
    channel: 'chrome',
    args: [
      '--hide-scrollbars',
      '--force-color-profile=srgb',
      `--force-device-scale-factor=${scale}`,
      `--window-size=${width},${height + 87}`,
    ],
  });
  const context = await browser.newContext({ viewport: null, colorScheme: 'light' });
  // "Surprise me" then picks the same outfits in every recording.
  await context.addInitScript(() => {
    let seed = 7;
    Math.random = () => {
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  });
  const page = await context.newPage();
  const size = await page.evaluate(() => [innerWidth, innerHeight]);
  if (size[0] !== width || size[1] !== height) {
    await page.setViewportSize({ width, height });
  }
  return { browser, page };
}

/** Writes the frames, marks, clicks and pointer moves of one take to a folder. */
export class Recorder {
  frames = [];
  events = [];
  writes = [];

  constructor(page, folder, { width, height, scale, x = 0, y = 0 }) {
    Object.assign(this, { page, folder, width, height, scale, x, y });
    rmSync(folder, { recursive: true, force: true });
    mkdirSync(folder, { recursive: true });
  }

  log(type, data = {}) {
    this.events.push({ t: Date.now() / 1000, type, ...data });
  }

  mark(name) {
    this.log('mark', { name });
  }

  async start() {
    this.cdp = await this.page.context().newCDPSession(this.page);
    this.cdp.on('Page.screencastFrame', ({ data, metadata, sessionId }) => {
      const file = `${String(this.frames.length).padStart(6, '0')}.jpg`;
      this.frames.push({ t: metadata.timestamp, file });
      this.writes.push(writeFile(`${this.folder}/${file}`, Buffer.from(data, 'base64')));
      this.cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
    });
    await this.cdp.send('Page.startScreencast', {
      format: 'jpeg',
      quality: 94,
      maxWidth: this.width * this.scale,
      maxHeight: this.height * this.scale,
      everyNthFrame: 1,
    });
    this.log('move', { x: this.x, y: this.y });
  }

  async stop() {
    await sleep(200);
    await this.cdp.send('Page.stopScreencast');
    await Promise.all(this.writes);
    const { width, height, scale, frames, events } = this;
    writeFileSync(`${this.folder}/index.json`, JSON.stringify({ width, height, scale, frames, events }));
  }

  /** An eased move. The real mouse goes along the path that the film draws. */
  async move(x, y, ms) {
    const [x0, y0, start] = [this.x, this.y, Date.now()];
    this.log('glide', { x0, y0, x, y, ms });
    for (let k = 0; k < 1;) {
      k = Math.min(1, (Date.now() - start) / ms);
      const eased = k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2;
      await this.page.mouse.move(x0 + (x - x0) * eased, y0 + (y - y0) * eased);
      await sleep(12);
    }
    Object.assign(this, { x, y });
  }

  /** `down` is the height of the click in the target, from 0 at the top to 1. */
  async click(target, { ms = 350, after = 150, down = 0.5 } = {}) {
    const box = await target.boundingBox();
    if (!box) throw new Error(`Not on the page: ${target}`);
    const [x, y] = [box.x + box.width / 2, box.y + box.height * down];
    await this.move(x, y, ms);
    await sleep(130);
    this.log('click', { x, y });
    await this.page.mouse.down();
    await sleep(70);
    await this.page.mouse.up();
    await sleep(after);
  }
}
