import { readFileSync } from 'node:fs';
import { expect, type Page, test } from '@playwright/test';

const LOG = process.env.LOG_FILE ?? '../backend/target/dev.log';

async function mailedToken(email: string): Promise<string> {
  let token = '';
  await expect(async () => {
    const log = readFileSync(LOG, 'utf8');
    const mail = log.slice(log.lastIndexOf(`DEV MAIL to ${email}`));
    token = /#token=([\w-]+)/.exec(mail)?.[1] ?? '';
    expect(log).toContain(`DEV MAIL to ${email}`);
    expect(token).not.toBe('');
  }).toPass();
  return token;
}

async function noSidewaysScroll(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
}

test('sign up, practise, run a viva on a small phone', async ({ page }) => {
  const email = `e2e-${Date.now()}@example.com`;
  const password = 'correct horse battery';

  await page.goto('/signup');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByLabel('Date of birth').fill('1998-03-04');
  await page.getByRole('button', { name: 'Sign up' }).click();
  await expect(page.getByRole('heading', { name: 'Check your email' })).toBeVisible();

  await page.goto(`/verify-email#token=${await mailedToken(email)}`);
  await page.getByRole('button', { name: 'Confirm my email' }).click();
  await expect(page.getByRole('heading', { name: 'Email confirmed' })).toBeVisible();

  await page.goto('/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page.getByRole('heading', { name: 'Ready for your viva?' })).toBeVisible();
  await noSidewaysScroll(page);

  await page.getByRole('link', { name: 'DBMS topics' }).click();
  await page.getByRole('button', { name: 'Practise Normalization' }).click();
  await expect(page.getByText('1 / 5', { exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Model answer' })).toHaveCount(0);

  // A typed answer survives a refresh.
  await page.getByLabel('Your answer').fill('It removes redundancy');
  await page.reload();
  await expect(page.getByLabel('Your answer')).toHaveValue('It removes redundancy');

  for (let n = 1; n <= 5; n++) {
    await expect(page.getByText(`${n} / 5`, { exact: true })).toBeVisible();
    await page.getByRole('button', { name: /Submit|Show answer/ }).click();
    await expect(page.getByRole('heading', { name: 'Model answer' })).toBeVisible();
    await noSidewaysScroll(page);
    await page.getByRole('button', { name: n === 1 ? 'No' : 'Yes', exact: true }).click();
  }
  await expect(page.getByRole('heading', { name: 'Well done for practising' })).toBeVisible();

  await page.getByRole('link', { name: 'Home', exact: true }).click();
  // A quick try ends after exactly two questions.
  await page.getByRole('button', { name: 'Quick try of DBMS' }).click();
  await page.getByRole('radio', { name: /Type/ }).check();
  await page.getByRole('button', { name: 'Join' }).click();
  await expect(page.getByText('1 / 2')).toBeVisible();
  await page.getByRole('button', { name: 'End call' }).click();
  await expect(page.getByRole('heading', { name: 'Call ended' })).toBeVisible();
  await page.getByRole('link', { name: 'Home', exact: true }).click();

  // A timed viva: pick a level and a time first.
  await page.getByRole('link', { name: 'Start DBMS viva' }).click();
  await page.getByRole('radio', { name: /Warm-up/ }).check();
  await page.getByRole('radio', { name: /Quick/ }).check();
  await noSidewaysScroll(page);
  await page.getByRole('button', { name: "let's go" }).click();
  await page.getByRole('radio', { name: /Type/ }).check();
  await noSidewaysScroll(page);
  await page.getByRole('button', { name: 'Join' }).click();
  await expect(page.getByText(/^4:\d\d$/)).toBeVisible();
  await expect(page.getByText('Warm-up', { exact: true })).toBeVisible();
  await noSidewaysScroll(page);

  // Answer a few, then hang up. With AI it flows by itself; without, the student marks each one.
  const done = page.getByRole('heading', { name: 'Well done for practising' });
  const skip = page.getByRole('button', { name: "I don't know" });
  const mark = page.getByRole('button', { name: 'Yes', exact: true });
  let answered = 0;
  for (let step = 0; step < 100 && answered < 4; step++) {
    await expect(skip.and(page.locator(':enabled')).or(mark).or(done)).toBeVisible({ timeout: 30_000 });
    if (await done.isVisible()) break;
    if (await mark.isVisible()) {
      await mark.click();
      await expect(mark).toHaveCount(0);
    } else {
      const asked = await page.locator('.asked').innerText();
      await skip.click();
      await expect(page.locator('.asked', { hasText: asked })).toHaveCount(0, { timeout: 30_000 });
      answered++;
    }
  }
  if (await mark.isVisible()) await mark.click();
  await page.getByRole('button', { name: 'End call' }).click();
  await expect(done).toBeVisible();
  await page.getByRole('button', { name: 'Save for later' }).first().click();
  await expect(page.getByRole('button', { name: 'Saved' }).first()).toBeVisible();
  await noSidewaysScroll(page);

  // The saved and missed questions are on the pile, and a question can be taken off.
  await page.getByRole('link', { name: 'Revise', exact: true }).click();
  await expect(page.getByRole('link', { name: 'Viva on my pile' })).toBeVisible();
  const piled = await page.getByRole('button', { name: /^Remove/ }).count();
  await page.getByRole('button', { name: /^Remove/ }).first().click();
  await expect(page.getByRole('button', { name: /^Remove/ })).toHaveCount(piled - 1);
  await noSidewaysScroll(page);

  await page.getByRole('link', { name: 'History' }).click();
  await expect(page.getByRole('listitem')).toHaveCount(Math.min(20, 5 + answered));
  await noSidewaysScroll(page);

  await page.getByRole('link', { name: 'Settings' }).click();
  // The theme changes at once and survives a refresh.
  const background = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  const light = await background();
  await page.getByRole('radio', { name: 'Dark' }).check();
  expect(await background()).not.toBe(light);
  await page.reload();
  await expect(page.getByRole('radio', { name: 'Dark' })).toBeChecked();
  const darkGrey = await background();
  expect(darkGrey).not.toBe(light);
  await page.getByRole('radio', { name: 'Green' }).check();
  expect(await background()).not.toBe(darkGrey);
  await page.reload();
  await expect(page.getByRole('radio', { name: 'Green' })).toBeChecked();
  expect(await background()).not.toBe(darkGrey);
  await noSidewaysScroll(page);

  await expect(page.getByRole('button', { name: 'Delete my account' })).toBeDisabled();
  await page.getByLabel('Your password').fill(password);
  await page.getByLabel('I understand').check();
  await page.getByRole('button', { name: 'Delete my account' }).click();
  await expect(page.getByRole('heading', { name: 'Log in' })).toBeVisible();
});
