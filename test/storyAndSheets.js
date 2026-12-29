// Run with Playwright. The Story tab and the sheets keep their promises: one scratch uncovers one line (a phone that saved
// the old key of a whole list keeps it all uncovered) and "Cover again" hides the list; the planner's Story › Money link
// opens Money; a balance that doesn't read as money keeps its text and its error together; Search draws its matches a
// page at a time, shows some above the keyboard on the smallest iPhone, and counts them on the button closing Filter.
import assert from 'node:assert/strict';
import open, {IPHONES, launch, newPhonePage, waitForStillness} from './support/app.js';
import {showScene} from './support/scenes.js';

const browser = await launch({webgl: false});
try {
  const page = await newPhonePage(browser, {phone: IPHONES.se});
  await open(page);

  const outcomes = () =>
    page.evaluate(() => ({
      covered: document.querySelectorAll('.spoilers .foilWrap').length,
      shown: document.querySelectorAll('.spoilers .revealed').length,
    }));
  await page.evaluate(showScene, 'storyEnding');
  await waitForStillness(page);
  const {covered: lines, shown} = await outcomes();
  assert.equal(shown, 0);
  assert(lines > 1);
  await page.locator('.spoilers .foilWrap').first().press('Enter');
  await page.locator('.spoilers .revealed').waitFor();
  assert.deepEqual(await outcomes(), {covered: lines - 1, shown: 1}, 'a scratch uncovers one ending');
  await page.locator('[data-cover=endings]').tap();
  await page.locator('[data-cover=endings]').waitFor({state: 'detached'});
  assert.deepEqual(await outcomes(), {covered: lines, shown: 0});
  await page.evaluate(() => {
    T.progressDocument.value = T.normalizeProgress({storyStepId: 'wtvc', revealed: {endings: true}});
  });
  assert.deepEqual(await outcomes(), {covered: 0, shown: lines}, 'an old save still shows every ending');
  await page.locator('[data-cover=endings]').tap();
  await page.locator('.spoilers .foilWrap').first().waitFor();
  assert.deepEqual(await outcomes(), {covered: lines, shown: 0}, 'and can be covered again');
  console.log('Passed one scratch, one spoiler');

  // in Chapter 4, where a fee is open and the balances aren't known
  await page.evaluate(showScene, 'planner');
  await page.evaluate(() => {
    T.sheets.open.length = 0;
    T.progressDocument.value.storyStepId = 'sunset';
    void T.openPlanner();
  });
  await page.locator('#plannerOpenMoney').tap();
  await page.locator('#storySection-money[aria-checked=true]').waitFor();
  const savings = page.locator('#money-savings');
  await savings.waitFor();
  await waitForStillness(page);
  await savings.fill('75k');
  await savings.fill('75k?');
  await savings.blur();
  assert.equal(await savings.inputValue(), '75k?', 'what was typed stays beside its error');
  await page.locator('#money-savings-error').waitFor();
  await page.evaluate(() => T.setBalance('savings', 90000));
  await page.locator('#money-savings-error').waitFor({state: 'detached'});
  assert.equal(await savings.inputValue(), '$90,000');
  console.log('Passed Story › Money and its fields');

  await page.evaluate(showScene, 'search');
  await waitForStillness(page);
  // iOS lays its keyboard over the page: the kit lifts the sheet by its height
  await page.evaluate(() => document.documentElement.style.setProperty('--keyboard-inset', '260px'));
  await page.locator('#searchQuery').fill('a');
  await waitForStillness(page);
  const list = await page.evaluate(() => ({
    rows: document.querySelectorAll('[data-sheet=Search] .stepRow').length,
    aboveKeyboard: [...document.querySelectorAll('[data-sheet=Search] .stepRow')].filter(
      (row) => row.getBoundingClientRect().bottom <= innerHeight - 260,
    ).length,
  }));
  assert.equal(list.rows, 40);
  assert(list.aboveKeyboard >= 1, 'a result shows above the keyboard');
  await page.locator('#showMoreResults').tap();
  await waitForStillness(page);
  assert.equal(await page.locator('[data-sheet=Search] .stepRow').count(), 80);
  await page.evaluate(() => document.documentElement.style.setProperty('--keyboard-inset', '0px'));
  await page.locator('#searchQuery').fill('');
  await page.locator('#toggleFilters').tap();
  await page.locator('#filterOnlyMissables').tap();
  const missables = await page.evaluate(() => T.STEPS.filter((step) => step.miss).length);
  await page.locator('#showResults', {hasText: `Show ${missables} steps`}).tap();
  await page.locator('#filterPanel').waitFor({state: 'detached'});
  await page.locator('[role=status]', {hasText: `${missables} of `}).waitFor();
  console.log('Passed Search');
  assert.deepEqual(page.errors, []);
} finally {
  await browser.close();
}
