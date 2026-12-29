// Run with Playwright. The Map tab: the first visit opens the key to the pins once, the next three stops carry their
// numbers, a stop's card leads to the pins it covers, and a keyboard moves the map and closes the ticket.
import assert from 'node:assert/strict';
import open, {launch, newPhonePage, waitForStillness} from './support/app.js';
import {showScene} from './support/scenes.js';

const browser = await launch({webgl: false});
try {
  const page = await newPhonePage(browser);
  await open(page);
  const camera = () => page.evaluate(() => ({...T.mapMemory.camera}));
  /** presses a key and returns the camera once the map has come to rest somewhere else */
  const cameraAfter = async (key) => {
    const before = await camera();
    await page.keyboard.press(key);
    await page.waitForFunction((was) => JSON.stringify(T.mapMemory.camera) !== was, JSON.stringify(before));
    return camera();
  };

  await page.evaluate(showScene, 'mapKey');
  await waitForStillness(page);
  assert.deepEqual(await page.locator('.pin.stop .count').allTextContents(), ['1', '2', '3']);
  const stopLeft = async (n) => (await page.locator('.pin.stop .mark').nth(n).boundingBox()).x;
  assert.ok((await stopLeft(1)) - (await stopLeft(0)) > 20, 'stops on one spot print side by side');
  await page.keyboard.press('Escape');
  await page.locator('#mapKey').waitFor({state: 'detached'});
  console.log('Passed the key and the numbered stops');

  const start = await camera();
  const panned = await cameraAfter('ArrowRight');
  assert.ok(panned.x < start.x && panned.scale === start.scale, 'the right arrow shows what lies to the right');
  assert.ok((await cameraAfter('+')).scale > start.scale);
  assert.ok(Math.abs((await cameraAfter('-')).scale / start.scale - 1) < 0.01);
  console.log('Passed the keyboard');

  // the next visit, close in on Up next: the key stays away, and its card leads to the pins it covers
  await page.evaluate(() => {
    T.navigator.resetTo({screen: 'tab', tab: 'route'});
    T.mapMemory.camera = T.cameraFor([T.pointOf(T.STEP_BY_ID.get('wtvc'))], innerWidth, innerHeight, 5);
    T.navigator.resetTo({screen: 'tab', tab: 'map'});
  });
  await page.locator('.pin.current').waitFor();
  await waitForStillness(page);
  assert.equal(await page.locator('#mapKey').count(), 0, 'the key shows by itself once');
  await page.locator('.pin.current').click();
  const covered = parseInt(await page.locator('#mapShowCovered').innerText());
  await page.locator('#mapShowCovered').click();
  await page.locator('#mapClusterList .row').first().waitFor();
  assert.equal(await page.locator('#mapClusterList .row').count(), covered);
  await page.locator('#mapClusterList .row').first().click();
  await page.locator('#mapStepCard').waitFor();
  await page.keyboard.press('Escape');
  await page.locator('#mapStepCard').waitFor({state: 'detached'});
  console.log('Passed the pins under a stop');

  // a step's map lists every place its Where names, in that order, and each one opens its own street view
  await page.evaluate(() => T.navigator.resetTo({screen: 'step', stepId: 'girls-trip'}));
  const chips = page.locator('.stepMap .spotChip');
  await chips.first().waitFor();
  const chipTexts = (await chips.allInnerTexts()).map((text) => text.replace(/\s+/g, ' ').trim());
  assert.deepEqual(chipTexts, [
    '1 Starlet Motel',
    '2 Delights Cabaret',
    "3 Dunk's trailer",
    '4 Boatyard',
    '5 Car wash',
    "6 Dunk's trailer",
  ]);
  assert.equal(await page.locator('.stepTicket .ticketStub li').count(), chipTexts.length);
  await chips.nth(3).click();
  await page.locator('.stepMap .spotChip[aria-pressed=true]', {hasText: 'Boatyard'}).waitFor();
  await page.locator('.streetView .spot.focus', {hasText: '4'}).waitFor();
  console.log("Passed a step's places");
  assert.deepEqual(page.errors, []);
} finally {
  await browser.close();
}
