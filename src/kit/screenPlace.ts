/* Where the user was on a screen: going back returns to the same scroll position and puts the focus on the control that
   opened the screen being left; a new screen takes the focus on its title, so VoiceOver and the keyboard start there. */

/** a screen left for a deeper one: how far it was scrolled and which of its controls was tapped */
export interface ScreenPlace {
  scrollTop: number;
  openerIndex: number;
}

// iOS Safari does not focus a tapped button: the last click says what opened the next screen
let lastClicked: Element | null = null;
addEventListener('click', (event) => (lastClicked = (event.target as Element).closest?.('button, a[href]')), {
  capture: true,
});

const shownScreen = () => document.querySelector<HTMLElement>('[data-screen]');
const scrollerOf = (screen: HTMLElement) => screen.querySelector<HTMLElement>('.scroller');
const controlsOf = (screen: HTMLElement) => [...screen.querySelectorAll<HTMLElement>('button, a[href]')];

export function placeOnScreen(): ScreenPlace {
  const screen = shownScreen();
  if (!screen) return {scrollTop: 0, openerIndex: -1};
  return {
    scrollTop: scrollerOf(screen)?.scrollTop ?? 0,
    openerIndex: controlsOf(screen).indexOf(lastClicked as HTMLElement),
  };
}

export function returnToPlace(place: ScreenPlace | undefined) {
  const screen = shownScreen();
  if (!screen || !place) return focusScreenTitle();
  const scroller = scrollerOf(screen);
  if (scroller) scroller.scrollTop = place.scrollTop;
  const opener = controlsOf(screen)[place.openerIndex];
  if (opener) opener.focus({preventScroll: true});
  else focusScreenTitle();
}

export function focusScreenTitle() {
  const screen = shownScreen();
  const title = screen?.querySelector<HTMLElement>('h1') ?? screen;
  if (!title) return;
  title.tabIndex = -1;
  title.focus({preventScroll: true});
}
