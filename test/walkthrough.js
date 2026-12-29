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
  };

  await showStep('wtvc');
  assert.equal(await page.locator('.walkthrough .later').count(), 0, 'a story mission covers its later stills');
  await page.locator('.walkthrough .cover').click();
  await page.locator('.walkthrough .later .still').first().click();
  const player = page.locator('.walkthrough iframe');
  assert.match(await player.getAttribute('src'), /\/embed\/kAcSTf-Tcg8\?.*start=230$/, 'a still plays from its moment');
  await page.locator('.walkthrough .later .still').last().click();
  await page.waitForFunction(() => /start=345$/.test(document.querySelector('.walkthrough iframe:last-of-type').src));

  await showStep('go-brooks');
  assert.equal(await page.locator('.walkthrough .later .still').count(), 2, 'a robbery shows its stills at once');
  await showStep('wtvc');
  assert.equal(await page.locator('.walkthrough .later .still').count(), 2, 'uncovered stills stay shown');
  assert.deepEqual(page.errors, []);
  console.log('Passed walkthrough: stills cover, uncover and play from their moment');
} finally {
  await browser.close();
}
