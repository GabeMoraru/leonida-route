/* The step screen's two maps on a phone: which part of a street-level crop fits the 4:3 box (zoomed in, keeping every
   mark in view when it can), which labels survive the crop, and how the region poster frames a step. Pure. */
import {PLACES, placeName, type Step} from './guide.ts';
import {cameraFor, fitScale, POSTER_WIDTH} from './map.ts';
import {toBullets} from './text.ts';
import type {Point, StreetView} from './types.ts';

/** street-view images are 8:5 and the phone box is 4:3: at zoom 1 (image as wide as the box) it is this much taller */
const IMAGE_HEIGHT_PER_BOX_HEIGHT = 5 / 8 / (3 / 4);
/** the Mac guide's phone crop: the middle 62.5% of the image */
const MAX_STREET_ZOOM = 1.6;
/** below this the image no longer covers the box's height */
const MIN_STREET_ZOOM = 1 / IMAGE_HEIGHT_PER_BOX_HEIGHT;
/** room kept around the marks, as image fractions */
const MARK_MARGIN = 0.07;

/** the part of a street-view image the box shows: `zoom` = image width / box width; left/top in image fractions */
export interface StreetCrop {
  zoom: number;
  left: number;
  top: number;
}
const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

/** as close as the Mac guide's phone crop, zoomed out (to the image's full height) when that keeps every mark in
    view; when even that can't, centred on the focus mark */
export function streetCropFor(view: StreetView): StreetCrop {
  const xs = view.marks.map((mark) => mark[0]),
    ys = view.marks.map((mark) => mark[1]);
  let zoom = MAX_STREET_ZOOM,
    centre: Point = [0.5, 0.5];
  if (view.marks.length) {
    const spanX = Math.max(...xs) - Math.min(...xs) + 2 * MARK_MARGIN,
      spanY = Math.max(...ys) - Math.min(...ys) + 2 * MARK_MARGIN;
    const zoomFittingMarks = Math.min(1 / spanX, 1 / (spanY * IMAGE_HEIGHT_PER_BOX_HEIGHT));
    const focus = view.marks.find((mark) => mark[2] === view.focus) ?? view.marks[0];
    zoom = clamp(zoomFittingMarks, MIN_STREET_ZOOM, MAX_STREET_ZOOM);
    centre =
      zoomFittingMarks >= MIN_STREET_ZOOM
        ? [(Math.max(...xs) + Math.min(...xs)) / 2, (Math.max(...ys) + Math.min(...ys)) / 2]
        : [focus[0], focus[1]];
  }
  const visibleWidth = 1 / zoom,
    visibleHeight = 1 / (zoom * IMAGE_HEIGHT_PER_BOX_HEIGHT);
  return {
    zoom,
    left: clamp(centre[0] - visibleWidth / 2, 0, 1 - visibleWidth),
    top: clamp(centre[1] - visibleHeight / 2, 0, 1 - visibleHeight),
  };
}

/** an image point → where it lands in the box, as box fractions */
export const boxPointOf = (crop: StreetCrop, [x, y]: Point): Point => [
  (x - crop.left) * crop.zoom,
  (y - crop.top) * crop.zoom * IMAGE_HEIGHT_PER_BOX_HEIGHT,
];
const insideVertically = (boxY: number) => boxY > 0.04 && boxY < 0.96;
/** a street name is centred on its point: drop it when its middle sits too near a side to fit */
export function streetLabelFits(crop: StreetCrop, x: number, y: number) {
  const [boxX, boxY] = boxPointOf(crop, [x, y]);
  return boxX > 0.13 && boxX < 0.87 && insideVertically(boxY);
}
/** a place label's width in its own font sizes: its dot, then an estimate per character */
const PLACE_DOT_EMS = 0.8,
  PLACE_CHARACTER_EMS = 0.54;
/** a place label runs right of its dot (left with side 'r'): drop it when it would be cut, or land on the scale bar in
    the bottom left corner. `em` is the label's font size as a fraction of the box's width */
export function placeLabelFits(
  crop: StreetCrop,
  em: number,
  scaleBarWidth: number,
  place: StreetView['places'][number],
) {
  const [x, y, name, side] = place;
  const [boxX, boxY] = boxPointOf(crop, [x, y]);
  const width = (PLACE_DOT_EMS + name.length * PLACE_CHARACTER_EMS) * em;
  const left = side === 'r' ? boxX - width : boxX,
    right = side === 'r' ? boxX : boxX + width;
  const scaleBarRight = 0.05 + scaleBarWidth + 4 * em,
    scaleBarTop = 1 - (0.03 + 2 * em) * (4 / 3);
  const onScaleBar = left < scaleBarRight && boxY > scaleBarTop;
  return left > 0.02 && right < 0.98 && insideVertically(boxY) && !onScaleBar;
}

const SCALE_BAR_METRES = [25, 50, 100, 200, 250, 500, 1000, 2000];
/** the longest round distance whose bar stays under a third of the box */
export function scaleBarFor(crop: StreetCrop, scaleM: number) {
  const boxFractionPerMetre = crop.zoom / scaleM;
  const metres = SCALE_BAR_METRES.filter((each) => each * boxFractionPerMetre <= 0.33).pop() ?? SCALE_BAR_METRES[0];
  return {metres, widthFraction: metres * boxFractionPerMetre};
}

/** a place a step's Where sends you to */
export interface MapStop {
  /** its line's number under Where ("2"; "2a", "2b" when the line names several); '' when Where has nothing to match */
  number: string;
  name: string;
  /** 0 = the start (position.pos), n = the nth spot, null = its exact spot isn't known */
  place: number | null;
  approximate: boolean;
}
/** every place the step sends you to, in Where's order and with Where's numbers (counted up when Where isn't numbered) */
export function mapStopsOf(step: Step): MapStop[] {
  const {pos, label, spots = [], stops, approx = []} = step.position ?? {};
  const places = [...(pos ? [0] : []), ...spots.map((_, index) => index + 1)];
  const nameOf = (place: number) => (place ? spots[place - 1][2] : (label ?? 'Start'));
  const stopAt = (place: number | string, number: string): MapStop =>
    typeof place === 'string'
      ? {number, name: place, place: null, approximate: false}
      : {number, name: nameOf(place), place, approximate: approx.includes(place)};
  const where = toBullets(step.where, {listSeparator: true});
  const lines = stops ?? (where.items.length === places.length ? places.map((place) => [place]) : null);
  if (!lines || lines.flat().length < 2) return places.map((place) => stopAt(place, place ? String(place) : ''));
  if (!where.ordered) return lines.flat().map((place, index) => stopAt(place, String(index + 1)));
  return lines.flatMap((line, lineIndex) =>
    line.map((place, index) =>
      stopAt(place, `${lineIndex + 1}${line.length > 1 ? String.fromCharCode(97 + index) : ''}`),
    ),
  );
}
/** the step's directions, each stop with its number and name on the map; a place visited twice takes its next number */
export function directionStopsOf(step: Step) {
  const mapStops = mapStopsOf(step);
  const visits = new Map<number, number>();
  return (step.directions?.stops ?? []).map(({at, do: lines}) => {
    if (typeof at === 'string') return {number: '', name: at, place: null, lines};
    const visit = visits.get(at) ?? 0;
    visits.set(at, visit + 1);
    const here = mapStops.filter((stop) => stop.place === at);
    if (!here.length) throw new Error(`${step.id}: its directions go to place ${at}, which the map doesn't have`);
    const {number, name} = here[Math.min(visit, here.length - 1)];
    return {number, name, place: at, lines};
  });
}
/** what a place's mark on the map says: its number, or both when two lines of Where happen there */
export const markNumberOf = (stops: MapStop[], place: number) =>
  stops
    .filter((stop) => stop.place === place)
    .map((stop) => stop.number)
    .join('·');

/** what the region poster marks for a step: exact start, numbered exact spots, or a ring round its district */
export function regionMarksOf(step: Step) {
  const pin = step.position?.pos ?? null;
  const spots = step.position?.spots ?? [];
  const district: Point | null = typeof step.at === 'string' ? (PLACES[step.at] ?? null) : step.at;
  return {pin, spots, ring: !pin && !spots.length ? district : null};
}
export const hasRegionMap = (step: Step) => {
  const marks = regionMarksOf(step);
  return !!(marks.pin || marks.spots.length || marks.ring);
};

/** where the marks print (box px): one that would cover an earlier one steps right of it, so every number is readable */
export function spreadMarks(marks: Point[], gapPx = 24): Point[] {
  const printed: Point[] = [];
  for (const [x, y] of marks) {
    let at: Point = [x, y];
    for (let covered; (covered = printed.find((each) => Math.hypot(each[0] - at[0], each[1] - at[1]) < gapPx));)
      at = [covered[0] + gapPx, y];
    printed.push(at);
  }
  return printed;
}

/** the Mac guide's framing: several points fit with at most `zoom` (default 6) poster-widths per box width; one exact
    point at least 6; a district `zoom` or 4. Its zoom counts poster widths; cameraFor counts multiples of the fit. */
export function regionCameraFor(step: Step, width: number, height: number) {
  const {pin, spots, ring} = regionMarksOf(step);
  const points: Point[] = [...(pin ? [pin] : []), ...spots.map(([x, y]): Point => [x, y])];
  const posterWidths =
    points.length > 1
      ? (step.zoom ?? 6)
      : pin
        ? Math.max(step.zoom ?? 6, 6)
        : spots.length
          ? (step.zoom ?? 6)
          : (step.zoom ?? 4);
  const maxZoom = (posterWidths * width) / POSTER_WIDTH / fitScale(width, height);
  return cameraFor(points.length ? points : ring ? [ring] : [], width, height, maxZoom, 0.18);
}

/** "Approx. area: Little Havana" when only the district is known */
export const districtNameOf = (step: Step) => (typeof step.at === 'string' ? placeName(step.at) : 'district');
