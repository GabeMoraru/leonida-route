/* Each checklist's own mark, printed on its stub until the first find (SetSymbol.svelte): 24×24 line paths like
   icons.ts, or for a trading card set the letters printed on its card. test/model.js fails when a set has neither. */
import {ICON_PATHS} from '../icons.ts';

export const SET_SYMBOL_PATHS: Record<string, string> = {
  trophies: ICON_PATHS.trophy,
  /** a flamingo on one leg */
  flamingos:
    'M19.5 8 17 5.5A2.7 2.7 0 1 0 12.6 8c1.1 1.4 2.2 2.4 2.2 4.4a4.6 4.6 0 0 1-4.8 4.4c-3.4 0-6-1.8-7-5 3 .6 4.3-1.3 7.3-1.3M10.5 16.8V22M10.5 19.5l3-2',
  /** a wink in a scanner's frame */
  waink: 'M3.5 8V3.5H8M16 3.5h4.5V8M20.5 16v4.5H16M8 20.5H3.5V16M8.5 9v1.5M13.5 10q1.25-1.5 2.5 0M8 14q4 3.5 8 0',
  /** a diving mask and snorkel */
  underwater:
    'M3 7h13.5v5a3 3 0 0 1-3 3h-1a2.75 2.75 0 0 0-5.5 0H6a3 3 0 0 1-3-3ZM20.5 3.5V15a4.5 4.5 0 0 1-4.5 4.5h-2',
  /** a lotus */
  meditations:
    'M12 4.5c3 3.5 3 8 0 12.5-3-4.5-3-9 0-12.5ZM12 17c-.8-4-3.8-6.5-9-6.5C3.5 15 7 17.5 12 17Zm0 0c.8-4 3.8-6.5 9-6.5-.5 4.5-4 7-9 6.5ZM7 20.5h10',
  magazines: ICON_PATHS.book,
  /** a treasure chest */
  kenton: 'M3.5 11V9.5A4.5 4.5 0 0 1 8 5h8a4.5 4.5 0 0 1 4.5 4.5V11M3.5 11h17v8.5h-17ZM10 11v3.5h4V11',
  /** two fanned cards */
  cards: 'M10 7h10.5v14H10ZM10 18.8l-2.5.7L3.5 5.5 13 3l1.1 4M15.25 11l2 3-2 3-2-3Z',
  /** a paint roller */
  murals: 'M4 3.5h13v5H4ZM17 6h3.5v6H12v3M10.5 15h3v6h-3Z',
  /** two notes */
  playlists: 'M9 18V6l11-2.5V16M9 18a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0ZM20 16a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0Z',
  /** a ramp and the jump off it */
  stunts: 'M3 20.5h13V12c-2.5 4.5-7 7.5-13 8.5ZM15.5 7.5c1-2.5 2.8-3.5 5.5-3.5M18.5 2 21 4l-2 2.5',
};

export const CARD_SET_LETTERS: Record<string, string> = {
  'cards-vice-city-flamingos': 'FL',
  'cards-vice-city-narcos': 'NA',
  'cards-vice-city-manatees': 'MA',
  'cards-vice-city-club-de-futbol': 'FC',
  'cards-liberty-city-swingers': 'SW',
  'cards-liberty-city-penetrators': 'PE',
  'cards-liberty-city-wrath': 'WR',
  'cards-los-santos-corkers': 'CO',
  'cards-los-santos-panic': 'PA',
  'cards-los-santos-pounders': 'PO',
  'cards-backyard-wrestling': 'BW',
  'cards-americas-next-top-hooker': 'TH',
  'cards-delights-dancers': 'DD',
  'cards-jack-of-hearts-dancers': 'JH',
  'cards-nine1nine-dancers': '919',
  'cards-the-legends-of-ratface': 'RF',
  'cards-right-wing-americas-hero': 'RW',
  'cards-ed-comics-universe': 'ED',
};
