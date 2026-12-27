// Records every take of the video from the real page. `node record.mjs before` or `story` records one closet only.
// The takes of a closet depend on each other: the outfit and the avatar carry over from one to the next.

import { execFile, spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { promisify } from 'node:util';
import { openPage, Recorder, sleep } from './recorder.mjs';

const BUILD = `${import.meta.dirname}/build`;
const LOOKBOOK = ['run', '--extra', 'photos', 'lookbook', '--closet'];
const SIZE = { width: 1200, height: 900, scale: 3 };

const closet = (name) => `${BUILD}/closets/${name}`;
const lookbook = (name, ...args) =>
  promisify(execFile)('uv', [...LOOKBOOK, closet(name), ...args], { cwd: import.meta.dirname });

/** A port that no other program uses, such as the server of a recording that was interrupted. */
const freePort = () =>
  new Promise((resolve, reject) => {
    const probe = createServer().on('error', reject);
    probe.listen(0, '127.0.0.1', () => {
      const { port } = probe.address();
      probe.close(() => resolve(port));
    });
  });

/** Runs `job` with the address of a closet's page, and stops the server afterwards. */
async function withServer(name, job) {
  const port = await freePort();
  const url = `http://127.0.0.1:${port}`;
  const server = spawn('uv', [...LOOKBOOK, closet(name), 'serve', '--port', port, '--no-open'], {
    cwd: import.meta.dirname,
    stdio: 'ignore',
  });
  try {
    for (let tries = 0; !(await fetch(`${url}/health`).catch(() => null))?.ok; tries++) {
      if (tries > 60) throw new Error(`The page of ${name} did not start`);
      await sleep(500);
    }
    await job(url);
  } finally {
    server.kill();
  }
}

/** The parts of the page that the takes use. */
class LookbookPage {
  constructor(page) {
    this.page = page;
    this.panel = page.locator('section[aria-labelledby=outfit-title]');
    this.surprise = page.getByRole('button', { name: 'Surprise me' });
    this.name = page.getByRole('textbox', { name: 'Outfit name' });
    this.save = page.getByRole('button', { name: 'Save outfit' });
  }

  /** Waits until the photo and the drawing of the outfit are both there. */
  async settle(ms = 300) {
    await this.page.waitForLoadState('networkidle');
    // A new photo starts to load a moment after the change, if there is one.
    const loading = this.page.locator('figure[aria-busy=true]');
    await loading.waitFor({ timeout: 400 }).catch(() => {});
    await loading.waitFor({ state: 'detached' });
    await sleep(ms);
  }

  async open(url) {
    await this.page.goto(url);
    await this.settle(500);
  }

  /** Follows a link of the header or the filters without a visible click. */
  async go(name) {
    if (name === 'Avatar') await this.page.getByRole('button', { name: 'Settings' }).click();
    await this.page.getByRole('link', { name: new RegExp(`^${name}`) }).evaluate((link) => link.click());
    await this.settle(250);
  }

  tile(text) {
    return this.page.locator('main li button').filter({ hasText: text }).first();
  }

  menu(text) {
    return this.page.getByLabel(text);
  }

  choice(group, name) {
    const text = new RegExp(`^${name}$`);
    return this.page.getByRole('group', { name: group, exact: true }).locator('label').filter({ hasText: text });
  }

  scrollTo(y) {
    return this.page.evaluate((top) => scrollTo(0, top), y);
  }

  scrollPanel(y) {
    return this.panel.evaluate((panel, top) => (panel.scrollTop = top), y);
  }

  /** The text of each piece in the outfit, on one line. */
  async outfit() {
    return (await this.panel.getByRole('listitem').allInnerTexts()).join('|').replaceAll('\n', ' ');
  }
}

/** A take that starts with the pointer at x and y. `pick` clicks a target and marks the moment its result is there. */
async function startTake(app, name, size, x = 0, y = 0) {
  const take = new Recorder(app.page, `${BUILD}/takes/${name}`, { ...size, x, y });
  if (x || y) await app.page.mouse.move(x, y);
  await take.start();
  await sleep(400);
  take.pick = async (target, mark, { hold = 450, ...options } = {}) => {
    await take.click(target, options);
    take.mark(mark);
    await app.settle(hold);
    take.mark(`${mark} set`);
  };
  return take;
}

async function withApp(size, job) {
  const { browser, page } = await openPage(size);
  try {
    await job(new LookbookPage(page));
  } finally {
    await browser.close();
  }
}

/** The full closet scrolls past. */
async function grid(app, url) {
  await app.open(`${url}/closet`);
  await app.scrollTo(2000);
  await sleep(700);
  await app.scrollTo(0);
  await sleep(500);
  const take = await startTake(app, 'grid', { width: 2000, height: 1250, scale: 2 });
  take.mark('scroll');
  await app.page.evaluate(async () => {
    const start = performance.now();
    await new Promise((resolve) => {
      const step = () => {
        const k = Math.min(1, (performance.now() - start) / 4000);
        scrollTo(0, 1100 * (1 - (1 - k) ** 2.2));
        if (k < 1) requestAnimationFrame(step);
        else resolve();
      };
      step();
    });
  });
  await sleep(300);
  await take.stop();
}

/** Six saved outfits, one after the other. */
async function flip(app, url) {
  const names = ['Record shopping', 'Snow day', 'The presentation', 'Park afternoon', 'Studio uniform', 'Rainy day'];
  await app.open(`${url}/looks`);
  for (const name of names) {
    await app.tile(name).click();
    await app.settle();
  }
  const take = await startTake(app, 'flip', SIZE);
  for (const name of names) {
    await app.tile(name).click();
    await app.settle(900);
    take.mark(`done ${name}`);
  }
  await take.stop();
}

/** The command adds the cardigan, and the open page shows it. */
async function add(app, url) {
  await app.open(`${url}/closet?category=knitwear`);
  const take = await startTake(app, 'add', { ...SIZE, height: 1010 });
  const { stdout } = await lookbook('before', 'add', `${BUILD}/cardigan.json`);
  const id = stdout.trim().split(' ').at(-1);
  await app.tile('Harley').waitFor({ timeout: 40_000 });
  await lookbook('before', 'photo', id, `${BUILD}/cardigan.jpg`, '--kind', 'retail-exact');
  await app.tile('Harley').locator('img').waitFor({ timeout: 40_000 });
  await app.settle(1500);
  await take.stop();
}

/** Five clicks make an outfit around the cardigan. */
async function build(app, url) {
  const steps = [
    ['T-shirts', /T-Shirt\s*white/i, 'tee', 0],
    ['Shirts', /Oxford\s*blue/, 'shirt', 0],
    ['Trousers', /khaki/, 'trousers', 0],
    ['Shoes', /Paraboot/, 'shoes', 340],
    ['Knitwear', /Cardigan/, 'cardigan', 400],
  ];
  await app.open(`${url}/closet`);
  await app.go('T-shirts');
  const take = await startTake(app, 'build', SIZE, 420, 560);
  for (const [category, piece, mark, y] of steps) {
    if (mark !== 'tee') await app.go(category); // a second click on a filter turns it off
    await app.scrollTo(y);
    await sleep(250);
    await take.pick(app.tile(piece), mark, { down: 0.45, hold: mark === 'cardigan' ? 1500 : 450 });
  }
  await take.stop();
}

/** The avatar changes from one person to three others. The last one stays for the rest of the video. */
async function avatar(app) {
  const choices = [
    ['Build', 'Full'],
    ['Skin tone', 'Deep'],
    ['Hairstyle', 'Buzz'],
    ['Build', 'Broad'],
    ['Skin tone', 'Light'],
    ['Hairstyle', 'Bun'],
    ['Shape', 'Curved'],
    ['Skin tone', 'Brown'],
    ['Hairstyle', 'Curly'],
    ['Build', 'Regular'],
  ];
  await app.scrollTo(0);
  await app.go('Avatar');
  await app.scrollTo(380);
  await sleep(300);
  const take = await startTake(app, 'avatar', SIZE, 420, 300);
  for (const [group, name] of choices) await take.pick(app.choice(group, name), `${group} ${name}`, { hold: 350 });
  await take.stop();
  await app.page.getByRole('button', { name: 'Save', exact: true }).click();
  await sleep(600);
}

/** The tucks and sleeves of the shirt, then the buttons of the cardigan. */
async function wear(app) {
  const hem = app.menu(/^How to wear Beams Plus/);
  const sleeves = app.menu(/^Sleeves of Beams Plus/);
  await app.scrollTo(0);
  await app.go('Closet');
  await app.page.getByRole('button', { name: /^Remove Harley/ }).click();
  await hem.selectOption('out');
  await app.settle(500);
  await app.scrollPanel(0);
  const take = await startTake(app, 'wear', SIZE, 300, 300);
  const show = async (name, change) => {
    await change();
    await app.settle(900);
    take.mark(name);
  };
  take.mark('untucked');
  await show('front', () => hem.selectOption('front'));
  await show('full', () => hem.selectOption('full'));
  await show('rolled', () => sleeves.selectOption('rolled'));
  await sleeves.selectOption('down');
  await app.go('Knitwear');
  await app.tile(/Cardigan/).evaluate((tile) => tile.click());
  await show('partly open', () => app.menu(/^Buttons of Harley/).selectOption('bottom2'));
  await show('open', () => app.menu(/^How to wear Harley/).selectOption('open'));
  await take.stop();
}

/** Random outfits until one has the cardigan in view, so that the story goes on. Then new shoes and a name. */
async function surprise(app) {
  const isFit = (outfit) =>
    /Harley/.test(outfit) &&
    /Oxford|T-Shirt/.test(outfit) &&
    !/Jacket|Coat|Blazer|Trainer|Seersucker|Trousers Cotton Linen/.test(outfit);
  await app.scrollTo(0);
  await app.go('Shoes');
  await app.scrollPanel(0);
  const take = await startTake(app, 'surprise', SIZE, 900, 330);
  let rolls = 0;
  do {
    rolls++;
    take.mark(`roll${rolls}`);
    await take.click(app.surprise, { ms: rolls === 1 ? 500 : 40, after: 120 });
    await app.settle(rolls < 5 ? 700 : 60);
  } while (rolls < 5 || (rolls < 400 && !isFit(await app.outfit())));
  await app.settle(1300);
  console.log(`"Surprise me" gave the outfit after ${rolls} clicks: ${await app.outfit()}`);
  take.mark('swap');
  await take.pick(app.tile(/Reproduction/), 'shoes', { down: 0.45, hold: 1000, ms: 600 });
  const { y } = await app.name.boundingBox();
  await app.scrollPanel((await app.panel.evaluate((panel) => panel.scrollTop)) + y - 560);
  await sleep(300);
  take.mark('name');
  await take.click(app.name, { ms: 450 });
  await app.page.keyboard.type('Friday', { delay: 80 });
  take.mark('typed');
  await sleep(200);
  await take.click(app.save, { ms: 400, after: 1500 });
  await take.stop();
}

/** The saved outfit in Looks, then the agent's pick for a rainy Friday. */
async function rain(app) {
  await app.scrollTo(0);
  await app.go('Looks');
  await app.scrollPanel(0);
  const card = app.tile(/^Friday\s*\d/);
  await card.evaluate((tile) => scrollTo(0, tile.getBoundingClientRect().top + scrollY - 150));
  await sleep(900);
  const saved = await startTake(app, 'friday', SIZE);
  saved.log('card', await card.boundingBox());
  await sleep(300);
  await saved.stop();

  const pick = app.tile(/^Smart/);
  await pick.evaluate((tile) => scrollTo(0, tile.getBoundingClientRect().top + scrollY - 110));
  await sleep(700);
  const take = await startTake(app, 'rain', SIZE, 700, 820);
  await take.pick(pick, 'smart', { hold: 2000 });
  await take.stop();

  await app.scrollTo(0);
  await app.go('Closet');
  await sleep(500);
  await app.page.screenshot({ path: `${BUILD}/takes/closet.png` });
}

const CLOSETS = {
  before: () =>
    withServer('before', async (url) => {
      await withApp({ width: 2000, height: 1250, scale: 2 }, (app) => grid(app, url));
      await withApp(SIZE, (app) => flip(app, url));
      await withApp({ ...SIZE, height: 1010 }, (app) => add(app, url));
    }),
  story: () =>
    withServer('story', (url) =>
      withApp(SIZE, async (app) => {
        await build(app, url);
        await avatar(app);
        await wear(app);
        await surprise(app);
        await rain(app);
      }),
    ),
};

const names = process.argv.slice(2);
await Promise.all((names.length ? names : Object.keys(CLOSETS)).map((name) => CLOSETS[name]()));
