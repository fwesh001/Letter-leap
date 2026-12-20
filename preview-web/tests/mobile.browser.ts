import assert from 'node:assert/strict';
import test from 'node:test';
import { chromium } from 'playwright';
import type { Locator } from 'playwright';
import { createServer } from 'vite';

async function checkRow(controls: Locator, width: number) {
  const boxes = await controls.evaluateAll(items => items.map(item => item.getBoundingClientRect().toJSON()));
  assert.equal(boxes.length, 2, String(controls));
  for (const box of boxes) {
    assert.ok(box.width >= 44 && box.height >= 44, `Small touch target in ${controls}`);
    assert.ok(box.left >= 0 && box.right <= width, `Clipped control in ${controls}`);
  }
  const [left, right] = boxes;
  assert.ok(left.right <= right.left && Math.abs(left.y - right.y) <= 4, `Controls wrap or overlap in ${controls}`);
}

test('mobile gameplay', async t => {
  const server = await createServer({ envDir: false, server: { host: '127.0.0.1', port: 0, hmr: false } });
  t.after(() => server.close());
  await server.listen();
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  t.after(() => browser.close());

  for (const [width, height] of [[320, 568], [390, 844]]) {
    await t.test(`${width}px wide`, async t => {
      const page = await browser.newPage({ viewport: { width, height }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
      t.after(() => page.close());
      const button = (name: string) => page.getByRole('button', { name, exact: true });
      const fits = async (screen: string) => {
        const contentWidth = await page.evaluate(() => document.documentElement.scrollWidth);
        assert.equal(contentWidth, width, `${screen} spans ${contentWidth}px on a ${width}px screen`);
      };
      await page.goto(server.resolvedUrls!.local[0]);
      await page.locator('.mode-card').first().waitFor();
      await fits('Home');
      const lastMode = await page.locator('.mode-card').last().boundingBox();
      assert.ok(lastMode && lastMode.y + lastMode.height <= height, 'Mode selection requires scrolling');
      for (const mode of ['Classic', 'Survival', 'Multiplayer']) {
        const id = mode.toLowerCase();
        await page.locator(`.mode-card[data-mode="${id}"]`).tap();
        const start = button(mode === 'Multiplayer' ? 'Connect to Multiplayer' : 'Start ' + mode);
        await start.waitFor();
        await fits(mode + ' setup');
        if (mode !== 'Multiplayer') {
          if (mode === 'Classic') {
            await page.getByText('Hard', { exact: true }).tap();
            await page.getByText('30s', { exact: true }).waitFor();
          }
          await start.tap();
          const focused = page.locator(`#${id}-word:focus`);
          await focused.waitFor();
          await fits(mode + ' in play');
          await checkRow(page.locator('.word-entry:visible :is(input, button)'), width);
          // Simulate a keyboard that reduces the layout viewport.
          await page.setViewportSize({ width, height: 280 });
          const entry = await page.locator('.word-entry:visible').boundingBox();
          assert.ok(entry && entry.y >= 0 && entry.y + entry.height <= 280, 'Word entry outside short viewport');
          await page.setViewportSize({ width, height });
          if (mode === 'Survival') {
            const tools = page.locator('.survival-tools button');
            await checkRow(tools, width);
            await focused.fill('x');
            await button('Play').tap();
            await page.getByText(/One heart lost/).waitFor();
            await tools.first().tap();
            await focused.waitFor();
          }
        }
        await button('← All modes').tap();
      }
    });
  }
});
