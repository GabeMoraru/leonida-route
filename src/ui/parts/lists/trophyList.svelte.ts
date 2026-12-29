/* How the trophy list was left when one of its steps was opened: going back shows it as it was, so the saved scroll
   position and focus land on the row they came from. Any other visit forgets it (TrophiesScreen.svelte). */
import type {Trophy} from '../../../model/types.ts';

interface TrophyList {
  /** a step of the list was opened from it: the next visit is the way back */
  waiting: boolean;
  query: string;
  /** the trophies in the order the list opened with */
  inOrder: Trophy[] | null;
  unfolded: Record<string, true>;
  allStepsShown: Record<string, true>;
}
const untouched = (): TrophyList => ({waiting: false, query: '', inOrder: null, unfolded: {}, allStepsShown: {}});

export const trophyList = $state(untouched());
export const forgetTrophyList = () => void Object.assign(trophyList, untouched());
