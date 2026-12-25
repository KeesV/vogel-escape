import { expect, test, type Page } from '@playwright/test';
import type Phaser from 'phaser';
import type { HouseScene } from '../src/game/HouseScene';

declare global {
  interface Window {
    vogelEscape: Phaser.Game;
    gpuBytes(): number;
  }
}

const energy = (page: Page) => page.locator('#energy');

async function startGame(page: Page): Promise<void> {
  await page.goto('/?debug&seed=7');
  await page.getByLabel('Hoe heet jouw vogel?').fill('Pip');
  await page.getByRole('button', { name: 'Start' }).click();
  await expect(page.locator('#hud')).toBeVisible();
  await expect.poll(() => birdPosition(page)).not.toBeNull();
}

function birdPosition(page: Page): Promise<{ x: number; y: number } | null> {
  return page.evaluate(() => {
    const scene = window.vogelEscape.scene.getScene<HouseScene>('house');
    return scene.bird?.active ? { x: scene.bird.x, y: scene.bird.y } : null;
  });
}

/** Puts the bird above the ledge of a door with plenty of seeds. */
async function sitAtDoor(page: Page, doorId: string): Promise<void> {
  await page.evaluate((id) => {
    const { bird, run } = window.vogelEscape.scene.getScene<HouseScene>('house');
    const { ledge } = run.house.doors.find((d) => d.id === id)!;
    run.wallet = 50;
    bird.body!.reset(ledge.x + ledge.w / 2, ledge.y - 40);
  }, doorId);
  await expect(page.locator('#hint')).toHaveClass(/show/);
}

const doorIsOpen = (page: Page, doorId: string) =>
  page.evaluate((id) => {
    const { run } = window.vogelEscape.scene.getScene<HouseScene>('house');
    return run.isDoorOpen(run.house.doors.find((d) => d.id === id)!);
  }, doorId);

test('the bird flies with the arrow keys and gets tired', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await startGame(page);

  const start = (await birdPosition(page))!;
  await page.keyboard.down('ArrowRight');
  await expect.poll(async () => (await birdPosition(page))!.x).toBeGreaterThan(start.x + 80);
  await page.keyboard.up('ArrowRight');
  await expect
    .poll(async () => Number(await energy(page).getAttribute('aria-valuenow')))
    .toBeLessThan(100);
  expect(errors).toEqual([]);
});

test('holding E pays for a door and opens it', async ({ page }) => {
  await startGame(page);
  await sitAtDoor(page, 'door-1');
  await page.keyboard.down('e');
  await expect.poll(() => doorIsOpen(page, 'door-1')).toBe(true);
  await page.keyboard.up('e');
});

test('escaping through the big door keeps the seeds that are left', async ({ page }) => {
  await startGame(page);
  await sitAtDoor(page, 'exit');
  await page.keyboard.down('e');
  await expect.poll(() => doorIsOpen(page, 'exit')).toBe(true);
  await page.keyboard.up('e');

  const left = await page.evaluate(() => {
    const { run, bird } = window.vogelEscape.scene.getScene<HouseScene>('house');
    const { opening } = run.house.doors.find((d) => d.to === null)!;
    bird.body!.reset(opening.x + opening.w / 2, opening.y + 60);
    return run.wallet;
  });
  await expect(page.getByRole('heading', { name: 'Pip is ontsnapt!' })).toBeVisible();

  await page.reload();
  await expect(page.getByText(`${left} zaadjes in de spaarpot`)).toBeVisible();
});

test('without lives the same house starts again with only the savings', async ({ page }) => {
  await startGame(page);
  await page.evaluate(() => {
    const { run, vitals } = window.vogelEscape.scene.getScene<HouseScene>('house');
    run.wallet = 30;
    vitals.lives = 1;
    vitals.hit();
  });
  await expect(page.getByRole('heading', { name: 'O nee!' })).toBeVisible();
  await page.getByRole('button', { name: 'Probeer dit huis opnieuw' }).click();
  await expect(page.locator('#lives')).toHaveAttribute('aria-label', '3 levens');
  await expect(page.locator('#seeds b')).toHaveText('5');
  const seed = await page.evaluate(
    () => window.vogelEscape.scene.getScene<HouseScene>('house').run.house.seed,
  );
  expect(seed).toBe(7);
});

test('pausing stops time', async ({ page }) => {
  await startGame(page);
  await page.getByRole('button', { name: 'Pauze' }).click();
  await expect(page.getByRole('heading', { name: 'Pauze' })).toBeVisible();
  const before = await birdPosition(page);
  await page.waitForTimeout(400);
  expect(await birdPosition(page)).toEqual(before);
  await page.getByRole('button', { name: 'Verder spelen' }).click();
  await expect.poll(async () => (await birdPosition(page))!.y).not.toBe(before!.y);
});

test.describe('on a large iPad', () => {
  test.use({ viewport: { width: 1366, height: 1024 }, deviceScaleFactor: 2, hasTouch: true });

  test('stays within the memory Safari allows, also at a closed hatch', async ({ page }) => {
    await page.addInitScript(trackGpuMemory);
    await startGame(page);
    const hatch = await page.evaluate(() => {
      const { run, bird } = window.vogelEscape.scene.getScene<HouseScene>('house');
      const { opening } = run.house.doors.find((d) => d.direction === 'down')!;
      bird.body!.reset(opening.x + opening.w / 2, opening.y - 100);
      return opening;
    });
    await page.keyboard.down('ArrowDown');
    await expect.poll(async () => (await birdPosition(page))!.y).toBeGreaterThan(hatch.y - 40);
    await page.waitForTimeout(500);
    expect((await birdPosition(page))!.y).toBeLessThan(hatch.y);
    expect(await page.evaluate(() => window.gpuBytes() / 1e6)).toBeLessThan(200);
  });
});

/** Adds up everything WebGL is asked to store; too much and Safari reloads the page. */
function trackGpuMemory(): void {
  const sizes = new Map<unknown, number>();
  const gl = WebGLRenderingContext.prototype;
  const { texImage2D, renderbufferStorage, deleteTexture, deleteRenderbuffer } = gl;
  gl.texImage2D = function (this: WebGLRenderingContext, ...args: unknown[]) {
    const source = args[5] as { width: number; height: number } | undefined;
    const [width, height] =
      args.length > 6 ? [args[3] as number, args[4] as number] : [source!.width, source!.height];
    sizes.set(this.getParameter(this.TEXTURE_BINDING_2D), width * height * 4);
    return Reflect.apply(texImage2D, this, args);
  } as typeof texImage2D;
  gl.renderbufferStorage = function (target, format, width, height) {
    sizes.set(this.getParameter(this.RENDERBUFFER_BINDING), width * height * 4);
    renderbufferStorage.call(this, target, format, width, height);
  };
  gl.deleteTexture = function (texture) {
    sizes.delete(texture);
    deleteTexture.call(this, texture);
  };
  gl.deleteRenderbuffer = function (buffer) {
    sizes.delete(buffer);
    deleteRenderbuffer.call(this, buffer);
  };
  window.gpuBytes = () => [...sizes.values()].reduce((sum, size) => sum + size, 0);
}
