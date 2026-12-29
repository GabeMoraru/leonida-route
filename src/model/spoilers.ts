/* Which spoilers the player has scratched off, by key (progress.revealed). A list of spoilers has one key per line,
   `<list key>:<line>`. Phones and backups from before that hold the bare list key ("endings", "chapter:3"): it still
   means every line of that list is scratched. Pure. */
type Revealed = Record<string, true>;
const LIST_KEY_OF_LINE = /^(endings|chapter:\d+):/;

export const lineSpoilerKey = (listKey: string, line: string) => `${listKey}:${line}`;

export function isScratched(revealed: Revealed, spoilerKey: string) {
  const listKey = LIST_KEY_OF_LINE.exec(spoilerKey)?.[1];
  return !!revealed[spoilerKey] || (!!listKey && !!revealed[listKey]);
}
/** the saved keys that uncover anything in this list: none once it is covered again */
export const scratchedKeysOf = (revealed: Revealed, listKey: string) =>
  Object.keys(revealed).filter((key) => key === listKey || key.startsWith(listKey + ':'));
