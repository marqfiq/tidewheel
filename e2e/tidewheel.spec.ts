import { expect, test, type Browser, type Page } from '@playwright/test';

const FIREBASE = process.env.E2E_FIREBASE === '1';

/** Two independent players. The local sandbox shares one browser context (one localStorage)
 * with a session per tab; Firebase Auth keeps one user per context, so it needs two contexts. */
async function twoPages(browser: Browser): Promise<[Page, Page, () => Promise<void>]> {
  const a = await browser.newContext();
  const b = FIREBASE ? await browser.newContext() : a;
  return [await a.newPage(), await b.newPage(), async () => { await a.close(); if (b !== a) await b.close(); }];
}

async function guest(page: Page, name: string) {
  page.on('console', (m) => { if (m.type() === 'error') console.log(`[${name}] ${m.text().slice(0, 400)}`); });
  await page.goto('/');
  // Tabs share localStorage: make sure this tab starts signed out.
  if (await page.getByLabel('Sign out').count()) {
    await page.getByLabel('Sign out').click();
  }
  await page.getByLabel('Display name').fill(name);
  await page.getByRole('button', { name: 'Set sail as a guest' }).click();
  await page.waitForURL('**/home');
  await expect(page.getByTestId('nav-profile')).toContainText(name);
}

/** Guests get the walkthrough when their game starts: close it to play on. */
async function skipTour(page: Page) {
  await page.getByTestId('tour-skip').click();
  await expect(page.getByTestId('walkthrough')).toHaveCount(0);
}

async function clickLegalIsland(page: Page) {
  const id = await page.locator('path.legal-glow').first().evaluate((el) => el.parentElement!.getAttribute('data-island'));
  await page.locator(`[data-island="${id}"] path`).first().click({ force: true });
}

test('landing page renders the board and the auth panel', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: /Tidewheel/ })).toBeVisible();
  await expect(page.getByTestId('auth-panel')).toBeVisible();
  await expect(page.locator('[data-island]').first()).toBeAttached();
});

test('two players share a live ranked table, chat, befriend and finish', async ({ browser }) => {
  const [host, guestPage, close] = await twoPages(browser);
  await guest(host, 'Ada Host');
  await host.getByTestId('create-table').click();
  await host.getByLabel('Table name').fill('E2E Table');
  await host.locator('select').first().selectOption('2');
  await host.getByTestId('confirm-create').click();
  await host.waitForURL('**/room/*');
  const code = (await host.getByTestId('room-code').innerText()).trim();

  await guest(guestPage, 'Bram Guest');
  await guestPage.goto(`/room/${code}`);
  await expect(guestPage.getByTestId('seats')).toContainText('Bram Guest');
  await expect(host.getByTestId('seats')).toContainText('Bram Guest');

  // Chat syncs between tabs.
  await guestPage.getByLabel('Chat message').fill('Ahoy from Bram!');
  await guestPage.getByLabel('Send').click();
  await expect(host.getByTestId('chat-log')).toContainText('Ahoy from Bram!');

  // Friend request from the guest's profile view of the host.
  const hostUid = (await host.getByTestId('nav-profile').getAttribute('href'))!.split('/u/')[1];
  await guestPage.goto(`/u/${hostUid}`);
  await guestPage.getByTestId('add-friend').click();
  await host.goto('/friends');
  await host.getByTestId('incoming-requests').getByLabel('Accept').click();
  await expect(host.getByTestId('friends-list')).toContainText('Bram Guest');

  // Ready up and start.
  await guestPage.goto(`/room/${code}`);
  await guestPage.getByTestId('ready-toggle').click();
  await host.goto(`/room/${code}`);
  await host.getByTestId('start-game').click();
  await host.waitForURL('**/game/*');
  await guestPage.waitForURL('**/game/*');

  // Both choose patrons; the game moves to placement.
  await skipTour(host);
  await skipTour(guestPage);
  await host.locator('[data-patron]').first().click();
  await guestPage.locator('[data-patron]').first().click();
  await expect(host.getByTestId('turn-indicator')).not.toContainText('everyone');

  // Snake placement across both tabs.
  for (let i = 0; i < 4; i++) {
    for (const p of [host, guestPage]) {
      if (await p.getByTestId('placement-panel').count()) {
        await clickLegalIsland(p);
        await p.waitForTimeout(300);
      }
    }
  }
  const pages = [host, guestPage];
  await expect.poll(async () => (await host.getByTestId('lamp-panel').count()) + (await guestPage.getByTestId('lamp-panel').count())).toBe(1);

  // One full turn by whoever is first, seen live by the other.
  const active = (await host.getByTestId('lamp-panel').count()) ? host : guestPage;
  const other = pages.find((p) => p !== active)!;
  await active.getByTestId('swing-1').click();
  await expect(active.getByTestId('action-panel')).toBeVisible();
  await active.getByTestId('act-forage').click();
  await active.getByTestId('forage-coins').click();
  await active.getByTestId('end-turn').click();
  await expect(other.getByTestId('lamp-panel')).toBeVisible();

  // The other player resigns; the autopilot plays out their seat; then the first resigns too.
  await other.getByLabel('Resign').click();
  await other.getByRole('button', { name: 'Resign' }).last().click();
  await active.getByLabel('Resign').click();
  await active.getByRole('button', { name: 'Resign' }).last().click();
  await expect(host.getByTestId('final-scores')).toBeVisible();
  await expect(guestPage.getByTestId('final-scores')).toBeVisible();

  // Ranked: both ratings moved, and the leaderboard lists them.
  await host.goto('/leaderboard');
  await expect(host.getByTestId('leaderboard')).toContainText('Ada Host');
  await expect(host.getByTestId('leaderboard')).toContainText('Bram Guest');
  await close();
});

test('solo game against bots reaches the final reckoning', async ({ page }) => {
  await guest(page, 'Solo Sailor');
  await page.getByTestId('quick-bots').click();
  await page.waitForURL('**/room/*');
  await page.getByTestId('start-game').click();
  await page.waitForURL('**/game/*');
  await skipTour(page);
  await page.locator('[data-patron]').first().click();
  let sawLastLight = false;
  for (let step = 0; step < 300; step++) {
    if (await page.getByTestId('final-scores').count()) break;
    if (!sawLastLight && (await page.getByTestId('last-light').count())) sawLastLight = true;
    if (await page.getByTestId('placement-panel').count()) await clickLegalIsland(page);
    else if (await page.getByTestId('lamp-panel').count()) await page.getByTestId('swing-2').click();
    else if (await page.getByTestId('action-panel').count()) await page.getByTestId('end-turn').click();
    await page.waitForTimeout(80);
  }
  await expect(page.getByTestId('final-scores')).toBeVisible();
  await expect(page.getByTestId('final-scores')).toContainText('Solo Sailor');
  expect(sawLastLight).toBe(true);
});

test('walkthrough opens for a new guest, steps through the board and can be replayed', async ({ page }) => {
  await guest(page, 'New Sailor');
  await page.getByTestId('quick-bots').click();
  await page.waitForURL('**/room/*');
  await page.getByTestId('start-game').click();
  await page.waitForURL('**/game/*');

  const tour = page.getByTestId('walkthrough');
  await expect(tour).toContainText('The goal of the game is to win');
  let steps = 0;
  while (await page.getByRole('button', { name: 'Next' }).count()) {
    await page.getByTestId('tour-next').click();
    steps += 1;
  }
  expect(steps).toBeGreaterThan(8);
  await expect(tour).toContainText('Ready to sail');
  await page.getByRole('button', { name: 'Start playing' }).click();
  await expect(tour).toHaveCount(0);

  // Finished once: a reload does not reopen it, but the first-round button does.
  await page.reload();
  await expect(page.getByTestId('view-walkthrough')).toBeVisible();
  // The turn guide and the quick reference explain the game without the tour.
  await expect(page.getByTestId('turn-guide')).toContainText('Next:');
  await page.getByTestId('open-help').click();
  await expect(page.getByTestId('quick-reference')).toContainText('The board is a clock');
  await page.getByRole('button', { name: 'Words' }).click();
  await expect(page.getByTestId('quick-reference')).toContainText('Reckoning');
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('quick-reference')).toHaveCount(0);
  await expect(tour).toHaveCount(0);
  await page.getByTestId('view-walkthrough').click();
  await expect(tour).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(tour).toHaveCount(0);
});
