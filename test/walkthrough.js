// Run with Playwright. A step's walkthrough: a still plays the video from its own moment, a story mission's later
// stills wait for a tap and stay shown, and other steps show theirs at once. YouTube itself is blocked (launch).
import assert from 'node:assert/strict';
import open, {launch, newPhonePage, waitForStillness} from './support/app.js';

const browser = await launch({webgl: false});
try {
  const page = await newPhonePage(browser);
  await open(page);
  const showStep = async (stepId) => {
    await page.evaluate(
      (id) => T.navigator.resetTo({screen: 'tab', tab: 'route'}, {screen: 'step', stepId: id}),
      stepId,
    );
    await waitForStillness(page);
    // the directions are the way to play a step: the video waits folded, and nothing on the step opens another page
    assert.equal(await page.locator('.walkthrough .still').count(), 0, `${stepId}: the video waits folded`);
    assert.equal(await page.locator('a[href^="http"]').count(), 0, `${stepId} has no outside links`);
    await page.locator('.walkthrough .stuck').click();
    await waitForStillness(page);
  };

  await showStep('wtvc');
  assert.equal(
    await page.locator('.walkthrough .later:not([inert])').count(),
    0,
    'a story mission covers its later stills',
  );
  await page.locator('.walkthrough .cover').click();
  await page.locator('.walkthrough .later:not([inert]) .still').first().click();
  const player = page.locator('.walkthrough iframe');
  assert.match(await player.getAttribute('src'), /\/embed\/kAcSTf-Tcg8\?.*start=230$/, 'a still plays from its moment');
  await page.locator('.walkthrough .later .still').last().click();
  await page.waitForFunction(() => /start=345$/.test(document.querySelector('.walkthrough iframe:last-of-type').src));

  await showStep('go-brooks');
  assert.equal(await page.locator('.walkthrough .later .still').count(), 2, 'a robbery shows its stills at once');
  await showStep('wtvc');
  assert.equal(await page.locator('.walkthrough .later .still').count(), 2, 'uncovered stills stay shown');

  // a step of several missions: each video's scenes have their own foil, and the keyboard clears it too
  await showStep('prep-missions');
  assert.equal(await page.locator('.walkthrough .cover').count(), 4);
  await page.locator('.walkthrough .cover').first().focus();
  await page.keyboard.press('Enter');
  await page.locator('.walkthrough .later:not([inert])').waitFor();
  assert.equal(await page.locator('.walkthrough .cover').count(), 3, 'one rub uncovers one video');
  assert.match(await page.evaluate(() => document.activeElement.className), /still/, 'the focus moves to the stills');
  await page.evaluate(() => (T.progressDocument.value.revealed['prep-missions:stills'] = true));
  await page.locator('.walkthrough .cover').first().waitFor({state: 'detached'});

  // no connection: a still that can't load leaves its printed plate, which still plays
  await page.route('https://i.ytimg.com/**', (route) => route.abort());
  await showStep('lab-fees');
  await page.locator('.walkthrough').scrollIntoViewIfNeeded();
  await page.locator('.walkthrough .screen img').waitFor({state: 'detached'});
  await page.locator('.walkthrough .screen .still').click();
  await page.locator('.walkthrough .screen iframe').waitFor();
  assert.deepEqual(page.errors, []);
  console.log('Passed walkthrough: stills cover, uncover and play from their moment');
} finally {
  await browser.close();
}
