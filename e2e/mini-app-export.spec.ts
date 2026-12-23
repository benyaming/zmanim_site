import { expect, test } from '@playwright/test';

const LAST_SEEN_KEY = 'zmanim:last-seen-version:v1';

// The launch fragment alone puts the app in Mini App mode; the bot is not
// needed, because a relay that cannot be made is the case under test.
const LAUNCH_HASH = '#tgWebAppData=user%3D1&tgWebAppPlatform=android&tgWebAppVersion=8.0';

test('a PDF export in the Mini App counts its pages and keeps a failed delivery on screen', async ({ page }) => {
  // Thirteen rasterized pages: ~10 s on a laptop, several times that on a CI runner.
  test.setTimeout(150_000);
  await page.addInitScript((key) => window.localStorage.setItem(key, '99.0'), LAST_SEEN_KEY);
  await page.route('https://telegram.org/**', (route) => route.abort());
  await page.route('**/miniapp/**', (route) => route.abort());
  await page.goto(`/${LAUNCH_HASH}`);

  await page.getByRole('button', { name: 'Tools', exact: true }).click();
  await page.getByRole('button', { name: /Export calendar/ }).click();
  const endYear = page.getByLabel('To · Year');
  await endYear.fill(String(Number(await endYear.inputValue()) + 1));

  await page.getByRole('button', { name: 'Download PDF' }).click();
  await expect(page.getByRole('button', { name: /^Preparing… \d+\/13$/ })).toBeVisible();

  const error = page.getByText(/didn’t reach the bot chat/);
  // By role: the toast has to reach assistive technology from behind the open dialog.
  const toast = page.getByRole('status').getByText(/trying a regular download/);
  await expect(toast).toBeVisible({ timeout: 90_000 });
  await expect(error).toBeVisible();
  // Still there once the toast has hidden itself.
  await expect(toast).toBeHidden({ timeout: 10_000 });
  await expect(error).toBeVisible();
  // Exact: a page count left on the button would still match by substring.
  await expect(page.getByRole('button', { name: 'Download PDF', exact: true })).toBeEnabled();
});
