/* The route's steps as written, one file per chapter (data/route/). guide.ts puts them in play order. */
import anyTime from './data/route/any-time.json' with {type: 'json'};
import chapter1 from './data/route/chapter-1.json' with {type: 'json'};
import chapter2 from './data/route/chapter-2.json' with {type: 'json'};
import chapter3 from './data/route/chapter-3.json' with {type: 'json'};
import chapter4 from './data/route/chapter-4.json' with {type: 'json'};
import chapter5 from './data/route/chapter-5.json' with {type: 'json'};
import postGame from './data/route/post-game.json' with {type: 'json'};
import prologue from './data/route/prologue.json' with {type: 'json'};
import type {RouteStep} from './types.ts';

export const ROUTE_STEPS = [
  prologue,
  chapter1,
  chapter2,
  chapter3,
  chapter4,
  chapter5,
  postGame,
  anyTime,
].flat() as unknown as RouteStep[];
