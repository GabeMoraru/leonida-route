// Run in Node: the model is pure (eslint.config.js keeps it so), so its rules are tested without a browser.
// Every src/model/ file imports here as plain Node (no DOM, no runes). Add a case per rule as the model grows.
import assert from 'node:assert/strict';
import {readdirSync} from 'node:fs';
import {STEPS, STEP_BY_ID, STORY_STEPS, CHAPTERS, TROPHIES, stepById, stepsOfChapter} from '../src/model/guide.ts';
import {earnedLast} from '../src/model/checklists.ts';
import {COLLECTIBLES, COLLECTIBLE_SETS, serialOf} from '../src/model/collectibles.ts';
import {isPlaceLayerId} from '../src/model/mapLayers.ts';
import {PLACES, PLACE_GROUPS, PLACE_LAYERS} from '../src/model/places.ts';
import {SAVINGS_PERKS, parseMoney, savingsTrackFraction} from '../src/model/money.ts';
import {planSession} from '../src/model/planner.ts';
import {normalizePreferences, normalizeProgress, readBackup} from '../src/model/progress.ts';
import {isScratched, lineSpoilerKey, scratchedKeysOf} from '../src/model/spoilers.ts';
import {STREET_VIEWS} from '../src/model/streetviews.ts';
import {directionStopsOf, mapStopsOf, markNumberOf, placeLabelFits, spreadMarks} from '../src/model/stepMap.ts';
import {
  FIRST_STORY_STEP,
  deadlineIsClose,
  isAvailable,
  isClosed,
  isPassed,
  lastFinishedStep,
  missHeadline,
  missStateOf,
  missablesBeforeNextPointOfNoReturn,
  nextPointOfNoReturn,
  nextUp,
  nextUpAfterDone,
  openMissablesBefore,
  storyStepAfterDone,
  urgentMissables,
} from '../src/model/story.ts';
import {maskSpoilers, textRuns, toBullets} from '../src/model/text.ts';
import {clockTime, secondsAtStill, videosFor} from '../src/model/videos.ts';
import {wayAheadOf} from '../src/model/wayAhead.ts';
import {CARD_SET_LETTERS, SET_SYMBOL_PATHS} from '../src/ui/parts/lists/setSymbols.ts';
import directionsData from '../src/model/data/directions.json' with {type: 'json'};
import videosData from '../src/model/data/videos.json' with {type: 'json'};

const modelFiles = readdirSync(new URL('../src/model/', import.meta.url)).filter((name) => name.endsWith('.ts'));
for (const name of modelFiles) {
  const exported = await import(new URL('../src/model/' + name, import.meta.url).href);
  // types.ts holds only types: nothing exists at run time
  if (name !== 'types.ts') assert.ok(Object.keys(exported).length, `src/model/${name} exports something`);
}

// ---- the route's shape
assert.equal(new Set(STEPS.map((step) => step.id)).size, STEPS.length, 'step ids are unique');
assert.equal(FIRST_STORY_STEP.id, 'prologue', 'a new player starts at the Prologue');
assert.ok(STEP_BY_ID.has('wtvc'), 'the Mac guide ids survive');
assert.deepEqual(
  CHAPTERS.map((chapter) => chapter.key),
  ['0', '1', '2', '3', '4', '5', '99', 'any'],
  'chapters in story order, then post-game and any time',
);
assert.equal(
  CHAPTERS.reduce((sum, chapter) => sum + stepsOfChapter(chapter).length, 0),
  STEPS.length,
  'every step sits in exactly one chapter',
);
for (let index = 1; index < STORY_STEPS.length; index++)
  assert.ok(STORY_STEPS[index].chapter >= STORY_STEPS[index - 1].chapter, 'story missions run in chapter order');

// ---- the story pointer: the Mac guide's progress.json imports as it was saved
const legacy = readBackup(
  JSON.stringify({done: {'bayside-sweep': true}, storyStepId: 'wtvc', money: {checking: 7000}}),
);
assert.equal(legacy.progress.storyStepId, 'wtvc');
assert.equal(legacy.progress.done['bayside-sweep'], 0, 'a done mark without a time imports as 0');
assert.equal(legacy.progress.money.checking, 7000);
assert.throws(() => readBackup('{"nope": 1}'), /no done steps/);
assert.throws(() => readBackup('not json'), /isn't JSON/);
assert.equal(
  normalizeProgress({done: legacy.progress.done}).done['bayside-sweep'],
  0,
  'a mark without a time survives being saved and read again',
);
const garbage = normalizeProgress({done: {'no-such-step': 5}, storyStepId: 'bayside-sweep', found: 'x'});
assert.deepEqual(garbage.done, {}, 'unknown steps are dropped');
assert.equal(garbage.storyStepId, 'prologue', 'a non-story pointer falls back to the first mission');
assert.equal(normalizePreferences({who: 'Z', planner: {minutes: 999}}).planner.minutes, 60);
assert.equal(normalizePreferences({}).mapFadeOffWayAhead, true, 'an older save fades pins off the way ahead');
assert.equal(normalizePreferences({mapFadeOffWayAhead: false}).mapFadeOffWayAhead, false);

const inChapter3 = legacy.progress;
assert.equal(nextPointOfNoReturn(inChapter3).id, 'cartel-heist');
assert.ok(isPassed(inChapter3, STEP_BY_ID.get('gone-fishing')), 'earlier chapters are behind the player');
assert.ok(!isPassed(inChapter3, STEP_BY_ID.get('dealers-choice')), 'later missions in the chapter are not');
assert.ok(isClosed(inChapter3, STEP_BY_ID.get('shirley')), "Chapter 1's missables closed at Tourist Trap");
assert.ok(!isAvailable(inChapter3, STEP_BY_ID.get('bayside-sweep')), 'a done step is not available');
assert.equal(nextUp(inChapter3).id, 'wtvc');
assert.equal(
  lastFinishedStep({done: {prologue: 5, 'lab-fees': 9, 'gone-fishing': 7}, storyStepId: 'pipework'})?.id,
  'lab-fees',
  'welcome back names the step finished last',
);
assert.equal(lastFinishedStep(inChapter3), null, 'marks without a time name nothing');
assert.ok(
  urgentMissables(inChapter3).every((step) => step.miss && !(step.id in inChapter3.done)),
  'urgent missables are open',
);
assert.equal(missStateOf(inChapter3, STEP_BY_ID.get('bayside-sweep')).kind, 'done');
const cartelHeist = STEP_BY_ID.get('cartel-heist');
assert.deepEqual(
  openMissablesBefore(inChapter3, cartelHeist).map((step) => step.id),
  urgentMissables(inChapter3).map((step) => step.id),
  "the next point of no return's gate lists the urgent missables",
);
assert.deepEqual(openMissablesBefore(inChapter3, STEP_BY_ID.get('wtvc')), [], 'only a point of no return gates');
assert.deepEqual(
  openMissablesBefore({...inChapter3, done: {...inChapter3.done, 'cartel-heist': 1}}, cartelHeist),
  [],
  'a done point of no return gates nothing',
);
// at Sunset, Chapter 3's Naked Gene (it closes at Sunset) is behind the player yet still open: Up next skips it
assert.ok(!deadlineIsClose({done: {}, storyStepId: 'wtvc'}), 'far from the point of no return, nothing timed yet');
assert.ok(deadlineIsClose({done: {}, storyStepId: 'cartel-heist'}), 'at the point of no return with missables open');
const atSunset = {done: {}, storyStepId: 'sunset'};
assert.ok(
  openMissablesBefore(atSunset, STEP_BY_ID.get('sunset')).some((step) => step.id === 'naked-gene'),
  'a passed chapter missable still open is gated',
);
assert.ok(
  openMissablesBefore(atSunset, STEP_BY_ID.get('sunset')).every(
    (step) => step.id !== 'sunset' && step.id !== 'pre-heist',
  ),
  'neither the point of no return itself nor a closed missable is gated',
);
assert.equal(storyStepAfterDone(inChapter3, STEP_BY_ID.get('wtvc')), 'dealers-choice', 'done moves the pointer on');
assert.equal(storyStepAfterDone(inChapter3, STEP_BY_ID.get('bayside-sweep')), 'wtvc', 'side steps never move it');
assert.notEqual(nextUpAfterDone(inChapter3, STEP_BY_ID.get('wtvc'))?.id, 'wtvc', 'Done hands over to the next ticket');
assert.equal(inChapter3.storyStepId, 'wtvc', 'nextUpAfterDone leaves the saved progress alone');
assert.equal(
  missHeadline({miss: "TIMED. Can't be re-triggered once the message expires."}),
  "Can't be re-triggered once the message expires.",
  'a missable headline skips a bare TIMED.',
);

// ---- collectibles: a name that only repeats its set reads as a serial; a real name stays
const collectibleNamed = (name) => COLLECTIBLES.find((item) => item.name === name);
assert.equal(serialOf(collectibleNamed('Cocaine Flamingo 01')), '01');
assert.equal(serialOf(collectibleNamed('Burg Facility 3')), null);
// a pin alone doesn't find something hidden indoors or on a roof
for (const item of COLLECTIBLES)
  if (/^(flamingos|magazines|cards-)/.test(item.set)) assert.ok(item.note, `${item.id} says where to look`);

// ---- place layers: every place on a known layer inside the map, ids apart from the collectibles' (found marks share)
const layerIds = PLACE_LAYERS.map((layer) => layer.id);
assert.ok(PLACE_LAYERS.every((layer) => isPlaceLayerId(layer.id) && PLACE_GROUPS.some(({id}) => id === layer.group)));
assert.deepEqual([...new Set(PLACES.map((place) => place.set))].sort(), [...layerIds].sort());
assert.ok(PLACES.every((place) => place.pos.every((each) => each > 0 && each < 1)));
const itemIds = [...COLLECTIBLES, ...PLACES].map((item) => item.id);
assert.equal(new Set(itemIds).size, itemIds.length, 'no id is shared');

// ---- a step that sends you to several places has a map of each one, in their order
for (const {id, position} of STEPS) {
  const places = [...(position?.pos ? ['pin'] : []), ...(position?.spots ?? []).map((_, index) => index + 1)];
  if (places.length < 2) continue;
  assert.deepEqual(
    (STREET_VIEWS[id] ?? []).map((view) => view.focus),
    places,
    `${id}: a street view per place`,
  );
}

// ---- the map's places are Where's: every line under Where is accounted for, every pinned place belongs to a line
for (const step of STEPS) {
  const {pos, spots = [], stops, approx = []} = step.position ?? {};
  const lines = toBullets(step.where, {listSeparator: true}).items;
  const places = [...(pos ? [0] : []), ...spots.map((_, index) => index + 1)];
  // a list of dozens of places (banks, substations) is a picker of its own, not a walk through Where
  if (!places.length || lines.length < 2 || spots.length > 8) continue;
  const accounted = stops ?? places.map((place) => [place]);
  assert.equal(
    accounted.length,
    lines.length,
    `${step.id}: a stop per line of Where (STOPS in scripts/streetviews.py)`,
  );
  const mapped = accounted.flat().filter((place) => typeof place === 'number');
  assert.deepEqual([...new Set(mapped)].sort(), places, `${step.id}: every pinned place has a line under Where`);
  assert.ok(approx.every((place) => places.includes(place)));
}
const stopNumbers = (id) => mapStopsOf(STEP_BY_ID.get(id)).map((stop) => [stop.number, stop.name, stop.place]);
assert.deepEqual(
  mapStopsOf(STEP_BY_ID.get('girls-trip')).map((stop) => stop.number + ' ' + stop.name),
  ['1 Starlet Motel', '2 Delights Cabaret', "3 Dunk's trailer", '4 Boatyard', '5 Car wash', "6 Dunk's trailer"],
);
assert.deepEqual(stopNumbers('ufo').slice(-2), [
  ['1h', 'Abandoned car (possible spawn)', 7],
  ['2', 'Radio-tower compound', null],
]);
assert.equal(markNumberOf(mapStopsOf(STEP_BY_ID.get('slam-dunk')), 0), '1·4', 'one place for two lines');
assert.deepEqual(
  spreadMarks(
    [
      [0, 0],
      [100, 0],
      [5, 3],
      [2, 1],
    ],
    24,
  ),
  [
    [0, 0],
    [100, 0],
    [24, 3],
    [48, 1],
  ],
  'marks on one spot print side by side',
);
assert.equal(markNumberOf(mapStopsOf(STEP_BY_ID.get('coffee-break')), 0), '', 'a single place needs no number');

// ---- text
assert.deepEqual(toBullets('Go here → then there → done.'), {ordered: true, items: ['Go here', 'Then there', 'Done']});
assert.equal(toBullets('Talk to St. Mary. Then leave.').items.length, 2, 'abbreviations stay in their sentence');
assert.match(maskSpoilers('Try to save Yago (he dies either way).', 'brother'), /\[spoiler\]/);
// each line of a spoiler list has its own key; the bare list key (saves from before that) still uncovers every line
const oneLine = {[lineSpoilerKey('chapter:1', 'A')]: true};
assert(isScratched(oneLine, 'chapter:1:A') && !isScratched(oneLine, 'chapter:1:B'));
assert(isScratched({'chapter:1': true}, 'chapter:1:B') && !isScratched({'chapter:1': true}, 'chapter:10:B'));
assert.deepEqual(scratchedKeysOf({...oneLine, 'chapter:1': true, 'chapter:10:A': true}, 'chapter:1'), [
  'chapter:1:A',
  'chapter:1',
]);
const runs = textRuns('Keypad code 92665 at the garage.', 'x');
assert.deepEqual(
  runs.filter((run) => run.kind === 'code').map((run) => run.text),
  ['92665'],
);
assert.equal(textRuns('Costs $15000 now.', 'x').filter((run) => run.kind === 'code').length, 0, 'money is no code');

// ---- money and the planner
assert.equal(parseMoney('$75k'), 75000);
assert.equal(savingsTrackFraction(null), 0);
assert.equal(savingsTrackFraction(5000), 1 / SAVINGS_PERKS.length, 'the first perk is the first equal step');
assert.equal(savingsTrackFraction(7500), 1.5 / SAVINGS_PERKS.length, 'between perks the track fills in proportion');
assert.equal(savingsTrackFraction(9e6), 1);
assert.equal(parseMoney('1.2m'), 1200000);
assert.equal(parseMoney(''), null);
assert.ok(Number.isNaN(parseMoney('lots')));
const plan = planSession(inChapter3, {minutes: 60, who: 'any', timeOfDay: 'any'}, null);
assert.equal(plan.story?.step.id, 'wtvc', 'the current mission closes the session');
assert.ok(plan.usedMinutes <= plan.budget || plan.regions.length === 0, 'the plan fits the time');
const dayPlan = planSession(inChapter3, {minutes: 120, who: 'any', timeOfDay: 'day'}, null);
assert.ok(
  dayPlan.regions.flatMap((region) => region.items).every((item) => !/night/i.test(item.reasons.join())),
  'a day session plans no night-only stops',
);
const prologuePlan = planSession(normalizeProgress({}), {minutes: 120, who: 'any', timeOfDay: 'any'}, null);
assert.equal(prologuePlan.story?.step.id, 'prologue', 'the Prologue plans its own mission');
assert.deepEqual(prologuePlan.regions, [], 'nothing but the story is suggested while Lucia is in prison');
const goneFishingPlan = planSession(
  normalizeProgress({done: {prologue: 1}, storyStepId: 'gone-fishing'}),
  {minutes: 120, who: 'any', timeOfDay: 'any'},
  null,
);
assert.ok(goneFishingPlan.regions.length, 'free roam opens side suggestions from Gone Fishing on');

// ---- the Map's way ahead: from Up next to the chapter's point of no return, never past it
const wayAtWtvc = wayAheadOf(normalizeProgress({storyStepId: 'wtvc'}));
assert.equal(wayAtWtvc.steps[0]?.id, 'wtvc', 'the way starts at Up next');
assert.equal(wayAtWtvc.pointOfNoReturn?.id, 'cartel-heist', "Chapter 3's way stops at the Cartel Heist");
assert.equal(wayAtWtvc.steps.at(-1)?.id, 'cartel-heist', 'nothing after the point of no return is on the way');
assert.ok(
  wayAtWtvc.steps.every(
    (step, index) => step.chapter === 3 && (!index || step.index > wayAtWtvc.steps[index - 1].index),
  ),
  'the way stays in the chapter, in play order',
);
const wayWithDone = wayAheadOf(normalizeProgress({storyStepId: 'wtvc', done: {'bayside-sweep': 1}}));
assert.ok(!wayWithDone.steps.some((step) => step.id === 'bayside-sweep'), 'done steps leave the way');

// the celebration hands off to Up next: after the Prologue, Gone Fishing and the missables before Tourist Trap
const afterPrologue = {
  done: {prologue: 1},
  storyStepId: storyStepAfterDone({done: {}, storyStepId: 'prologue'}, STEP_BY_ID.get('prologue')),
};
assert.equal(nextUp(afterPrologue)?.id, 'gone-fishing');
assert.match(missablesBeforeNextPointOfNoReturn(afterPrologue), /^\d+ missables before Tourist Trap$/);
assert.equal(
  missablesBeforeNextPointOfNoReturn(afterPrologue),
  urgentMissables(afterPrologue).length + ' missables before Tourist Trap',
);
const pastEveryPointOfNoReturn = {done: {}, storyStepId: STORY_STEPS.at(-1).id};
assert.equal(nextPointOfNoReturn(pastEveryPointOfNoReturn), null);
assert.equal(missablesBeforeNextPointOfNoReturn(pastEveryPointOfNoReturn), '', 'no point of no return ahead: no line');

// the poster's tiles cover it exactly once over (plus the 1 px overlap), and a crop finds only the tiles under it
const {POSTER_TILES, POSTER_WIDTH, POSTER_HEIGHT, posterTilesIn} = await import('../src/model/map.ts');
assert.equal(
  POSTER_TILES.reduce(
    (sum, tile) =>
      sum +
      (tile.width - (tile.left + tile.width < POSTER_WIDTH ? 1 : 0)) *
        (tile.height - (tile.top + tile.height < POSTER_HEIGHT ? 1 : 0)),
    0,
  ),
  POSTER_WIDTH * POSTER_HEIGHT,
  'the poster tiles cover the poster without gaps',
);
assert.ok(
  POSTER_TILES.every((tile) => tile.left + tile.width <= POSTER_WIDTH && tile.top + tile.height <= POSTER_HEIGHT),
);
assert.deepEqual(
  posterTilesIn(10, 10, 20, 20).map((tile) => [tile.column, tile.row]),
  [[0, 0]],
);
assert.equal(posterTilesIn(0, 0, POSTER_WIDTH, POSTER_HEIGHT).length, POSTER_TILES.length);

// ---- checklists
assert.deepEqual(
  earnedLast(TROPHIES.slice(0, 3), {[TROPHIES[0].id]: true}).map((trophy) => trophy.id),
  [1, 2, 0].map((index) => TROPHIES[index].id),
);
for (const {id} of COLLECTIBLE_SETS) assert.ok(SET_SYMBOL_PATHS[id] || CARD_SET_LETTERS[id], `${id} has a symbol`);

// ---- directions: every stop is on the step's map, and a step opens only after steps that come before it
for (const id of Object.keys(directionsData.directions))
  assert.ok(STEP_BY_ID.has(id), `directions.json: ${id} is a step`);
for (const step of STEPS) {
  assert.ok(step.directions, `${step.id} has directions`);
  for (const id of step.directions.after ?? [])
    assert.ok(stepById(id).index < step.index, `${step.id} opens after ${id}, which comes later in the route`);
  for (const stop of directionStopsOf(step))
    assert.ok(stop.name && stop.lines.length, `${step.id}: its stop has a name and something to do`);
}
assert.deepEqual(
  directionStopsOf(stepById('wtvc')).map((stop) => stop.place),
  [0, 1],
);

// ---- walkthrough videos
const collectibleSetIds = new Set(COLLECTIBLES.map((item) => item.set));
for (const [id, videos] of Object.entries(videosData.videos)) {
  assert.ok(STEP_BY_ID.has(id) || collectibleSetIds.has(id), `videos.json: ${id} is a step or a collectible set`);
  for (const video of videos) {
    assert.match(video.id, /^[\w-]{11}$/, `videos.json: ${id} has a YouTube id`);
    assert.ok(video.by && video.seconds > 0, `videos.json: ${id} names its channel and length`);
    assert.ok(videos.length === 1 || video.label, `videos.json: ${id} labels each of its videos`);
  }
}
for (const setId of collectibleSetIds) assert.ok(videosFor(setId).length, `${setId} has a video`);
assert.equal(secondsAtStill(videosFor('wtvc')[0], 2), 230);
assert.deepEqual([461, 12657].map(clockTime), ['7:41', '3:30:57']);

// a street map's place label prints only when it fits whole, clear of the scale bar in the bottom left corner
const boxTallCrop = {zoom: 1.2, left: 0, top: 0};
const labelFits = (place, em = 0.035) => placeLabelFits(boxTallCrop, em, 0.2, place);
assert.ok(labelFits([0.5, 0.5, 'Boatyard']));
assert.ok(!labelFits([0.5, 0.5, 'Boatyard'], 0.12), 'cut in large text');
assert.ok(!labelFits([0.75, 0.5, 'Boatyard']), 'cut on the right');
assert.ok(labelFits([0.75, 0.5, 'Boatyard', 'r']), 'its other side has room');
assert.ok(!labelFits([0.1, 0.92, 'Boatyard']), 'on the scale bar');

console.log(
  `Passed model: ${modelFiles.length} files import in Node; route, story, text, money, planner and way-ahead rules`,
);

// ---- the Map's pins: the grid finds the same clusters as comparing every pin with every cluster
const {clusterOnScreen} = await import('../src/model/map.ts');
const {clusterMarks, marksUnderTap, stopOffsets} = await import('../src/model/mapLayers.ts');
const scattered = Array.from({length: 900}, (_, index) => ({
  item: index,
  at: [(index * 7919) % 613, (index * 104729) % 877],
}));
const comparedOneByOne = [];
for (const {item, at} of scattered) {
  const near = comparedOneByOne.find((each) => Math.hypot(each.at[0] - at[0], each.at[1] - at[1]) <= 22);
  if (near) {
    const count = near.items.push(item);
    near.at = near.at.map((value, axis) => value + (at[axis] - value) / count);
  } else comparedOneByOne.push({items: [item], at});
}
assert.deepEqual(
  clusterOnScreen(scattered, 22).map((each) => each.items),
  comparedOneByOne.map((each) => each.items),
);
const markAt = (key, x, solo = false) => ({key, at: [x, 0], solo});
const overlapping = clusterMarks([markAt('a', 0, true), markAt('b', 10), markAt('c', 90)], 1);
assert.deepEqual(
  marksUnderTap(overlapping[0], overlapping, 1).map((mark) => mark.key),
  ['a', 'b'],
  'a tap also means the pins a finger covers',
);
assert.equal(marksUnderTap(overlapping[0], overlapping, 4).length, 1, 'zoomed in, they are apart');
assert.deepEqual(
  stopOffsets(
    [
      [0, 0],
      [0, 0],
      [200, 0],
      [5, 0],
    ],
    1,
  ).map(([x]) => x),
  [0, 26, 0, 221],
  'stops on one spot print in a row',
);
assert.equal(normalizePreferences({}).mapKeySeen, false, 'an older save sees the map key once');
