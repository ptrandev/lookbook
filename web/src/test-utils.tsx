// A small closet and a fake server for the tests.

import { render } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router';
import { vi } from 'vitest';
import { App } from './App.tsx';
import type { ClosetState, Item, SavedOutfit } from './lib/types.ts';

const TOP_STYLES = ['out', 'full', 'front', 'half', 'roll'];
const SHIRT_STYLES = ['out', 'open', 'full', 'front', 'half', 'ralph', 'roll'];

export function makeItem(id: string, category: string, changes: Partial<Item> = {}): Item {
  return {
    id,
    category,
    name: '',
    item: id,
    brand: 'Demo',
    color: 'blue',
    owned: true,
    retired: false,
    always_worn: false,
    warmth: 2,
    formality: 1,
    stamp: id,
    cutout: null,
    kind: null,
    specs: [['Size', [['Size', 'M']]]],
    shop: null,
    part: { id, slot: 'top', k: 'tee', col: '#335577' },
    rank: null,
    tuck: null,
    collar: false,
    sleeves: false,
    buttons: false,
    tuck_rule: null,
    styles: [],
    ...changes,
  };
}

export const tee = makeItem('tee', 'tshirts', { rank: 1, styles: TOP_STYLES, tuck_rule: 'either' });
export const shirt = makeItem('shirt', 'shirts', {
  rank: 2,
  styles: SHIRT_STYLES,
  tuck_rule: 'either',
  collar: true,
  sleeves: true,
  formality: 2,
  part: { id: 'shirt', slot: 'top', k: 'shirt', col: '#eeeeee' },
});
export const cardigan = makeItem('cardigan', 'knitwear', {
  rank: 3.5,
  styles: SHIRT_STYLES,
  tuck_rule: 'either',
  warmth: 4,
  sleeves: true,
  buttons: true,
  part: { id: 'cardigan', slot: 'top', k: 'cardigan', col: '#aa7744' },
});
export const jacket = makeItem('jacket', 'outerwear', {
  rank: 4,
  styles: ['open', 'mid', 'out'],
  sleeves: true,
  part: { id: 'jacket', slot: 'outer', k: 'bomber', col: '#445522' },
});
export const dress = makeItem('dress', 'dresses', {
  rank: 1.5,
  styles: ['out'],
  part: { id: 'dress', slot: 'dress', k: 'dress', col: '#993311' },
});
export const jeans = makeItem('jeans', 'trousers', {
  part: { id: 'jeans', slot: 'legs', k: 'trousers', col: '#335577' },
});
export const chinos = makeItem('chinos', 'trousers', {
  cutout: '/cutouts/chinos.png',
  kind: 'stand-in',
  part: { id: 'chinos', slot: 'legs', k: 'trousers', col: '#998866' },
});
export const boots = makeItem('boots', 'footwear', {
  part: { id: 'boots', slot: 'feet', k: 'boots', col: '#222222' },
});
export const tie = makeItem('tie', 'ties', { part: { id: 'tie', slot: 'tie', k: 'tie', col: '#662233' } });
export const glasses = makeItem('glasses', 'eyewear', {
  always_worn: true,
  part: { id: 'glasses', slot: 'face', k: 'glasses', col: '#777777' },
});
export const wanted = makeItem('scarf', 'scarves', {
  owned: false,
  shop: 'https://shop.example/scarf',
  part: { id: 'scarf', slot: 'neck', k: 'scarf', col: '#227744' },
});
export const retired = makeItem('old-tee', 'tshirts', { ...tee, id: 'old-tee', owned: false, retired: true });

export const items = [tee, shirt, cardigan, jacket, dress, jeans, chinos, boots, tie, glasses, wanted, retired];
export const closet = new Map(items.map((item) => [item.id, item]));

export const avatar: ClosetState['avatar'] = {
  settings: { height_in: 68, build: 'regular', skin: '#dba982', hair: { style: 'short', color: '#3a271d' } },
  profile: {
    height_in: 68,
    build: 'regular',
    shape: 'straight',
    chest_in: 38,
    waist_in: 32,
    hips_in: 38.5,
    skin: '#dba982',
    hair: { style: 'short', color: '#3a271d' },
  },
  choices: {
    builds: ['regular', 'broad'],
    shapes: ['straight', 'curved'],
    hair: ['short', 'long', 'none'],
    hair_colors: { black: '#1c191b', 'dark brown': '#3a271d' },
    skin: { medium: '#dba982', deep: '#5b3a29' },
    around: {
      regular: {
        straight: { chest_in: 38, waist_in: 32, hips_in: 38.5 },
        curved: { chest_in: 37, waist_in: 29, hips_in: 40 },
      },
      broad: {
        straight: { chest_in: 42, waist_in: 36, hips_in: 41.5 },
        curved: { chest_in: 41, waist_in: 33.5, hips_in: 44 },
      },
    },
    frame_height_in: 68,
    ranges: { height_in: [54, 84], chest_in: [26, 64], waist_in: [20, 64], hips_in: [28, 68] },
  },
};

export function makeState(changes: Partial<ClosetState> = {}): ClosetState {
  return {
    version: '1',
    body: {
      chest: 38,
      waist: 32,
      hips: 38.5,
      shape: 'straight',
      skin: '#dba982',
      hair: 'short',
      hairColor: '#3a271d',
    },
    marks: {},
    items,
    wrong: [],
    outfits: [{ name: 'Office', ids: ['shirt', 'jeans'], tucked: { shirt: 'full' } }],
    days: [{ date: '2026-12-25', name: 'Warm day', ids: ['shirt', 'tee', 'jeans'], tucked: {} }],
    worn: [
      {
        file: '/photos/1.jpg',
        ids: ['tee', 'jeans'],
        likely: ['glasses', 'boots'],
        tucked: ['tee'],
        other: ['a red cap'],
      },
    ],
    activity: [
      { at: '2026-12-25T10:00:00', by: 'agent', did: 'added', text: 'Added Demo tee.', ids: ['tee'] },
      { at: '2026-12-24T10:00:00', by: 'page', did: 'outfit saved', text: 'Saved Office.', ids: ['shirt', 'jeans'] },
    ],
    styles: { out: 'Untucked', open: 'Unbuttoned', full: 'Full tuck', front: 'Front tuck' },
    login: false,
    avatar,
    ...changes,
  };
}

interface FakeRequest {
  method: string;
  path: string;
  body: Record<string, unknown> | undefined;
}

type FakeError = { status: number; error: string } | 'offline';
type Profile = ClosetState['avatar']['profile'];
type Answer = Record<string, unknown> | ClosetState | undefined;

/** Keeps a closet state in memory. Tests can change `state` or set an entry of `errors` for a path. */
class FakeServer {
  readonly requests: FakeRequest[] = [];
  session = { login_needed: true, logged_in: false };

  constructor(
    public state: ClosetState,
    readonly errors: Map<string, FakeError>,
  ) {}

  /** Changes the state, as the agent does. */
  update(changes: Partial<ClosetState>) {
    this.state = { ...this.state, ...changes, version: `${this.state.version}+` };
  }

  readonly fetch = (path: string, init: RequestInit): Promise<Response> => {
    const { method = 'GET', body } = init;
    const request = { method, path, body: typeof body === 'string' ? parse<FakeRequest['body']>(body) : undefined };
    this.requests.push(request);
    const error = this.errors.get(path);
    if (error === 'offline') return Promise.reject(new TypeError('Failed to fetch'));
    if (error) return Promise.resolve(Response.json({ error: error.error }, { status: error.status }));
    const answer = this.answer(request);
    return Promise.resolve(answer ? Response.json(answer) : new Response(null, { status: 204 }));
  };

  /** The requests that change something. */
  get changes(): FakeRequest[] {
    return this.requests.filter(({ method }) => method !== 'GET');
  }

  private answer({ method, path, body }: FakeRequest): Answer {
    switch (`${method} ${path}`) {
      case 'GET /api/version':
        return { version: this.state.version };
      case 'GET /api/session':
        return this.session;
      case 'POST /api/login':
      case 'POST /api/logout':
        return undefined;
      case 'POST /api/outfits':
        this.update({
          outfits: [
            ...this.state.outfits.filter(({ name }) => name !== body?.name),
            parse<SavedOutfit>(JSON.stringify(body)),
          ],
        });
        return this.state;
      case 'POST /api/avatar/preview':
        return { frame: { ...this.state.body, chest: 50 }, parts: {} };
      case 'PUT /api/avatar':
        this.update({
          avatar: {
            ...avatar,
            profile: { ...avatar.profile, ...parse<Partial<Profile>>(JSON.stringify(body?.settings)) },
          },
        });
        return this.state;
      case 'DELETE /api/outfits/Office':
        this.update({ outfits: [] });
        return this.state;
      default:
        return this.state;
    }
  }
}

// eslint-disable-next-line @typescript-eslint/no-unnecessary-type-parameters -- shorter than a cast at each call
function parse<T>(json: string): T {
  // eslint-disable-next-line @typescript-eslint/consistent-type-assertions -- the tests check the bodies
  return JSON.parse(json) as T;
}

function CurrentUrl() {
  const { pathname, search } = useLocation();
  return <output data-testid="url">{pathname + search}</output>;
}

interface Options {
  isSmall?: boolean;
  /** Errors by path, for requests that start with the first render. */
  errors?: Record<string, FakeError>;
}

/** Renders the whole app at a URL with a fake server. */
export function renderApp(
  url: string,
  changes: Partial<ClosetState> = {},
  { isSmall = false, errors = {} }: Options = {},
) {
  const server = new FakeServer(makeState(changes), new Map(Object.entries(errors)));
  vi.stubGlobal('fetch', server.fetch);
  vi.stubGlobal('matchMedia', () => ({ matches: isSmall }));
  const view = render(
    <MemoryRouter initialEntries={[url]}>
      <App />
      <CurrentUrl />
    </MemoryRouter>,
  );
  return { server, ...view };
}
