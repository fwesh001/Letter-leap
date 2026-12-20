import assert from 'node:assert/strict';
import test from 'node:test';
import type { TestContext } from 'node:test';
import { chromium } from 'playwright';
import type { Page, Route } from 'playwright';
import { createServer } from 'vite';

const api = 'https://letter-leap.invalid';
const password = 'browser-test-only';

function mockSupabase() {
  const floors = new Map<string, number>();
  return async (route: Route) => {
    const request = route.request();
    const url = new URL(request.url());
    const body = request.postDataJSON();
    const owner = request.headers().authorization?.replace('Bearer ', '');
    switch (url.pathname) {
      case '/auth/v1/signup':
        return route.fulfill({ json: { id: 'new', email: body.email } });
      case '/auth/v1/token': {
        const id = body.email.split('@')[0];
        return route.fulfill({ json: {
          access_token: id, refresh_token: 'test', expires_in: 3600, user: { id, email: body.email },
        } });
      }
      case '/auth/v1/logout':
        return route.fulfill({ status: 204 });
      case '/rest/v1/letter_leap_bests': {
        if (url.searchParams.get('user_id') !== 'eq.' + owner) return route.fulfill({ status: 403 });
        const value = floors.get(owner);
        return route.fulfill({ json: value ? [{ metric: 'survival.floor', value }] : [] });
      }
      case '/rest/v1/rpc/letter_leap_record_best':
        if (body.expected_user !== owner || body.best_metric !== 'survival.floor') return route.fulfill({ status: 403 });
        floors.set(owner, Math.max(floors.get(owner) ?? 0, body.best_value));
        return route.fulfill({ json: floors.get(owner) });
      default:
        return route.fulfill({ status: 404 });
    }
  };
}

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });

async function signIn(page: Page, player: string) {
  await page.getByLabel('Email').fill(player + '@example.test');
  await page.getByLabel('Password').fill(password);
  await button(page, 'Sign in').click();
  await page.getByText('Personal bests synced.').waitFor();
}

async function checkFloor(page: Page, floor: string) {
  await page.locator('.mode-card[data-mode="survival"]').click();
  await page.getByText('Deepest floor: ' + floor, { exact: true }).waitFor();
  await button(page, 'Start Survival').waitFor();
}

async function setup(t: TestContext) {
  const server = await createServer({
    envDir: false,
    server: { host: '127.0.0.1', port: 0, hmr: false },
    define: {
      'import.meta.env.VITE_SUPABASE_URL': JSON.stringify(api),
      'import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY': JSON.stringify('sb_publishable_test'),
    },
  });
  t.after(() => server.close());
  await server.listen();
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  t.after(() => browser.close());
  const handler = mockSupabase();
  return async (path = '') => {
    const page = await browser.newPage({ viewport: { width: 360, height: 800 } });
    page.setDefaultTimeout(15_000);
    await page.route(api + '/**', handler);
    await page.goto(server.resolvedUrls!.local[0] + path);
    return page;
  };
}

test('confirmation redirects show the next step and clear auth parameters', async t => {
  const open = await setup(t);
  const expired = await open('?from=game#error=access_denied&error_code=otp_expired');
  await expired.getByRole('alert').filter({ hasText: 'expired' }).waitFor();
  assert.equal(new URL(expired.url()).hash, '');
  assert.equal(new URL(expired.url()).search, '?from=game');
  const otherDevice = await open('?code=test-code&sb_flow_id=example');
  await otherDevice.getByText(/sign in here to continue/i).waitFor();
  assert.equal(new URL(otherDevice.url()).search, '');
});

test('a completed run syncs to another browser and stays private when switching players', { timeout: 60_000 }, async t => {
  const open = await setup(t);
  const [first, second] = await Promise.all([open(), open()]);
  for (const page of [first, second]) await page.locator('.account-panel summary').click();

  await button(first, 'New player? Create an account').click();
  await first.getByLabel('Email').fill('alice@example.test');
  await first.getByLabel('Password').fill(password);
  await button(first, 'Create account').click();
  await first.getByText(/check your email/i).waitFor();
  await button(first, 'Sign in').waitFor();
  assert.equal(await first.getByLabel('Password').inputValue(), '');
  await signIn(first, 'alice');
  await signIn(second, 'alice');

  await checkFloor(first, 'None yet');
  // A bad acknowledgement must leave the local record available for retry.
  await first.route(api + '/rest/v1/rpc/letter_leap_record_best', route => route.fulfill({ json: 0 }), { times: 1 });
  await button(first, 'Start Survival').click();
  const word = first.getByLabel('Survival word', { exact: true });
  for (let i = 0; i < 3; i++) {
    await word.fill('x');
    await word.press('Enter');
  }
  await first.getByText('Run over. You reached floor 3.').waitFor();
  await button(first, '← All modes').click();
  await first.locator('.personal-bests').getByText('Floor 3').waitFor();
  await first.locator('.account-panel summary').click();
  await button(first, 'Retry sync').click();
  await first.getByText('Personal bests synced.').waitFor();

  await button(second, 'Refresh scores').click();
  await second.locator('.personal-bests').getByText('Floor 3').waitFor();
  assert.ok(await second.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await checkFloor(second, '3');
  await button(second, 'Start Survival').click();
  await second.getByLabel('Survival word', { exact: true }).fill('unfinished');
  await button(second, '← All modes').click();
  await second.locator('.account-panel summary').click();
  await button(second, 'Sign out').click();
  await checkFloor(second, 'None yet');
  await button(second, '← All modes').click();
  await second.locator('.account-panel summary').click();
  await signIn(second, 'bob');
  await checkFloor(second, 'None yet');
});
