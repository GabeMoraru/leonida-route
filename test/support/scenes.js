// The app's moments to test from (app-owned: list your screens and sheets here). Each scene is built in the page from
// the app's own modules (window.T) and real state, then shown. Waits that the app makes on its own are held still
// (T.pace.scale), so what a tap changes is the tap's own doing. Used by taps.js, motion.js and mobile.js: a new
// screen, sheet or state worth tapping through gets a scene, or the crawlers never see it.

/** Runs in the page: builds and shows scene `name`. Returns (a promise of) a short description. */
export function showScene(name) {
  const {
    pace,
    navigator,
    sheets,
    tabs,
    progressDocument,
    preferencesDocument,
    normalizeProgress,
    normalizePreferences,
  } = T;
  // app waits about 30 minutes long: nothing happens by itself while a scene is open
  pace.scale = 500;
  sheets.open.length = 0;
  // every scene starts from the same player: in Chapter 3 at Welcome to Vice City, nothing done, default filters,
  // spoilers hidden
  progressDocument.value = normalizeProgress({storyStepId: 'wtvc'});
  preferencesDocument.value = normalizePreferences({});
  T.forgetTrophyList();
  T.mapMemory.camera = null;
  T.mapMemory.upNextStepId = null;
  const tab = (tabName, extra = {}) => {
    tabs.current = tabName;
    return {screen: 'tab', tab: tabName, ...extra};
  };
  switch (name) {
    case 'route':
      navigator.resetTo(tab('route'));
      break;
    case 'routeStamped':
      // the ticket just stamped done, with its Undo under the next one
      navigator.resetTo(tab('route'));
      return new Promise((resolve) => {
        const whenShown = (selector, then) => {
          const element = document.querySelector(selector);
          if (element) then(element);
          else requestAnimationFrame(() => whenShown(selector, then));
        };
        // this player's ticket, not the one the scene just replaced
        const upNextId = T.nextUp(progressDocument.value).id;
        whenShown(`.upNext:not([inert])[data-step="${upNextId}"] #markUpNextDone`, (button) => {
          button.click();
          whenShown('#undoStamp', () => resolve(name));
        });
      });
    case 'chapter':
      navigator.resetTo(tab('route'), {screen: 'chapter', chapterKey: '3'});
      break;
    case 'step':
      navigator.resetTo(tab('route'), {screen: 'step', stepId: 'bayside-sweep'});
      break;
    case 'map':
      // a fixed camera over Vice City: no opening flight, so every copy of the scene clusters its pins the same way
      T.mapMemory.camera = T.cameraFor([[0.62, 0.52]], innerWidth, innerHeight, 3);
      navigator.resetTo(tab('map'));
      break;
    case 'mapPlaces':
      // the same view with a place layer on
      T.mapMemory.camera = T.cameraFor([[0.62, 0.52]], innerWidth, innerHeight, 3);
      preferencesDocument.value.mapCollectibleSets = ['places-hospitals'];
      navigator.resetTo(tab('map'));
      break;
    case 'mapKey':
      // the first visit: the map flies to Up next, then opens the key to its pins
      // (from another tab: a map already open has had its first look)
      navigator.resetTo(tab('lists'));
      return new Promise((resolve) => {
        const openOnceGone = () => {
          if (document.querySelector('.posterMap')) return setTimeout(openOnceGone, 30);
          T.mapMemory.camera = null;
          T.mapMemory.upNextStepId = null;
          navigator.resetTo(tab('map'));
          whenKeyShows();
        };
        // the key shows as the flight lands, the pins are laid out for the new zoom a frame later: until then they carry
        // a counter-scale, and on a busy machine the crawlers measured them off screen
        // and the pins of the old zoom, fading out (inert), are gone
        const pinsLaidOut = () =>
          !document.querySelector('.pins [inert]') &&
          [...document.querySelectorAll('.pins .slot')].every((slot) => !slot.style.transform);
        const whenKeyShows = () =>
          document.querySelector('#mapKey') && pinsLaidOut() ? resolve(name) : setTimeout(whenKeyShows, 30);
        openOnceGone();
      });
    case 'lists':
      navigator.resetTo(tab('lists'));
      break;
    case 'set':
      navigator.resetTo(tab('lists'), {screen: 'set', setId: 'flamingos'});
      break;
    case 'trophies':
      navigator.resetTo(tab('lists'), {screen: 'trophies'});
      break;
    case 'stepOpened':
      // everything on the step that folds is unfolded: a stop's map in its directions, the video for whoever is stuck
      navigator.resetTo(tab('route'), {screen: 'step', stepId: 'wtvc'});
      return new Promise((resolve) => {
        const whenShown = () => {
          const openers = document.querySelectorAll('.directions button.stopHead, .walkthrough .stuck');
          if (openers.length < 3) return requestAnimationFrame(whenShown);
          openers[0].click();
          openers[openers.length - 1].click();
          resolve(name);
        };
        whenShown();
      });
    case 'stepStory':
      navigator.resetTo(tab('route'), {screen: 'step', stepId: 'cartel-heist'});
      break;
    case 'stepPonrClear': {
      // the Cartel Heist with every missable it takes away already done: the gate is calm, Done is one tap
      const cartelHeist = T.STEP_BY_ID.get('cartel-heist');
      for (const missable of T.openMissablesBefore(progressDocument.value, cartelHeist))
        progressDocument.value.done[missable.id] = 1;
      navigator.resetTo(tab('route'), {screen: 'step', stepId: 'cartel-heist'});
      break;
    }
    case 'routePonr': {
      // at Sunset with Chapter 3's Naked Gene still open: Up next is a point of no return, so Mark done is a tear
      const sunset = T.STEP_BY_ID.get('sunset');
      const done = Object.fromEntries(
        T.STEPS.filter((step) => step.index < sunset.index && step.id !== 'naked-gene').map((step) => [step.id, 1]),
      );
      progressDocument.value = normalizeProgress({storyStepId: 'sunset', done});
      navigator.resetTo(tab('route'));
      break;
    }
    case 'stepSpots':
      navigator.resetTo(tab('route'), {screen: 'step', stepId: 'ufo'});
      break;
    case 'story':
    case 'storyEnding':
    case 'storyMoney':
    case 'storyTips': {
      navigator.resetTo(tab('story'));
      // the tab remembers its section: every scene picks its own
      T.storySection.section = name.slice('story'.length).toLowerCase() || 'story';
      break;
    }
    case 'storyEndingScratched':
      // one ending scratched off: the others stay covered, and it can be covered again
      navigator.resetTo(tab('story'));
      T.storySection.section = 'ending';
      T.reveal(T.lineSpoilerKey('endings', T.toBullets(T.ENDINGS.spoiler).items[1]));
      return new Promise((resolve) => {
        const whenShown = () => {
          const heading = document.querySelector('[data-cover]');
          if (!heading) return requestAnimationFrame(whenShown);
          heading.scrollIntoView({block: 'center'});
          resolve(name);
        };
        whenShown();
      });
    case 'searchFilters':
      navigator.resetTo(tab('route'));
      void T.openSearch();
      return new Promise((resolve) => {
        const whenShown = (selector, then) => {
          const element = document.querySelector(selector);
          if (element) then(element);
          else requestAnimationFrame(() => whenShown(selector, then));
        };
        const openFilters = () =>
          whenShown('#toggleFilters', (button) => {
            button.click();
            whenShown('#showResults', () => resolve(name));
          });
        // a frame later: a Search left open by the scene before is gone by then
        requestAnimationFrame(openFilters);
      });
    case 'plannerFinished':
      progressDocument.value = normalizeProgress({done: Object.fromEntries(T.STEPS.map((step) => [step.id, 1]))});
      navigator.resetTo(tab('route'));
      void T.openPlanner();
      break;
    case 'storyPicker':
      navigator.resetTo(tab('route'));
      void T.openStoryPicker();
      break;
    case 'missablesMissed':
      progressDocument.value = normalizeProgress({storyStepId: 'sunset'});
      navigator.resetTo(tab('route'));
      void T.openMissables();
      break;
    case 'chapterDone':
      navigator.resetTo(tab('route'), {screen: 'chapterDone', chapter: 3});
      break;
    case 'settings':
      navigator.resetTo(tab('route'));
      void T.openSettings();
      break;
    case 'credits':
      navigator.resetTo(tab('route'));
      void T.openCredits();
      break;
    case 'search':
      navigator.resetTo(tab('route'));
      void T.openSearch();
      break;
    case 'planner':
      navigator.resetTo(tab('route'));
      void T.openPlanner();
      break;
    case 'missables':
      navigator.resetTo(tab('route'));
      void T.openMissables();
      break;
    case 'firstLaunch':
      progressDocument.value = normalizeProgress({});
      navigator.resetTo(tab('route'));
      break;
    case 'routeFinished':
      progressDocument.value = normalizeProgress({
        storyStepId: T.STORY_STEPS.at(-1).id,
        done: Object.fromEntries(T.STEPS.map((step) => [step.id, 1e12])),
      });
      navigator.resetTo(tab('route'));
      break;
    case 'chapterPassed': {
      // Chapter 1 from Chapter 3: its first section finished (folded), the rest still to tick off
      const [firstGroup] = T.CHAPTERS.find((chapter) => chapter.key === '1').groups;
      for (const step of T.STEPS) if (step.g === firstGroup.id) progressDocument.value.done[step.id] = 1;
      navigator.resetTo(tab('route'), {screen: 'chapter', chapterKey: '1'});
      break;
    }
    case 'listsStarted':
      // a set finished, one under way, the rest untouched
      navigator.resetTo(tab('lists'));
      return T.loadCollectibles().then(({COLLECTIBLES}) => {
        const found = COLLECTIBLES.filter((item) => item.set === 'underwater' || item.id === 'flamingo-001');
        progressDocument.value.found = Object.fromEntries(found.map((item) => [item.id, true]));
        return name;
      });
    case 'trophyOpen': {
      // the trophy with the most steps unfolded: its tip, the first steps, and how many more
      navigator.resetTo(tab('lists'), {screen: 'trophies'});
      const longest = T.TROPHIES.toSorted((a, b) => b.steps.length - a.steps.length)[0];
      return new Promise((resolve) => {
        const whenShown = () => {
          const opener = document.querySelector(`[data-trophy="${longest.id}"] [aria-expanded=false]`);
          if (!opener) return requestAnimationFrame(whenShown);
          opener.click();
          resolve(name);
        };
        whenShown();
      });
    }
    default:
      throw new Error('unknown scene ' + name);
  }
  // a sheet's code may load lazily: the scene is shown once the sheet is in the page
  if (!sheets.open.length) return name;
  return new Promise((resolve) => {
    const whenSheetShows = () =>
      document.querySelector('[role=dialog]') ? resolve(name) : requestAnimationFrame(whenSheetShows);
    whenSheetShows();
  });
}

/** every scene the crawlers and the fit test visit */
export const SCENES = [
  'route',
  'routeStamped',
  'chapter',
  'step',
  'map',
  'mapPlaces',
  'mapKey',
  'lists',
  'set',
  'trophies',
  'story',
  'storyEnding',
  'storyMoney',
  'storyTips',
  'stepOpened',
  'stepStory',
  'stepPonrClear',
  'routePonr',
  'stepSpots',
  'storyPicker',
  'missablesMissed',
  'chapterDone',
  'settings',
  'credits',
  'search',
  'planner',
  'missables',
  'firstLaunch',
  'routeFinished',
  'chapterPassed',
  'storyEndingScratched',
  'searchFilters',
  'plannerFinished',
  'listsStarted',
  'trophyOpen',
];
