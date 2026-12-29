/* Centres an element in its own scrolling box only. scrollIntoView would also scroll every ancestor that can move,
   which slides a sheet's header (or a screen's bar) out from under the status bar or off the screen. */
export function centerInScroller(element: Element | null | undefined) {
  if (!element) return;
  let scroller = element.parentElement;
  while (scroller && !/(auto|scroll)/.test(getComputedStyle(scroller).overflowY)) scroller = scroller.parentElement;
  if (!scroller) return;
  const elementBox = element.getBoundingClientRect(),
    scrollerBox = scroller.getBoundingClientRect();
  // already in the upper two thirds: scrolling a little would only cut the heading above it
  if (scroller.scrollTop === 0 && elementBox.bottom < scrollerBox.top + scrollerBox.height * 0.67) return;
  scroller.scrollTop += elementBox.top + elementBox.height / 2 - (scrollerBox.top + scrollerBox.height / 2);
}
