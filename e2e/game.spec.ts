import { expect, test, type Page } from '@playwright/test';
import type Phaser from 'phaser';
import { LAST_LEVEL } from '../src/core/balance';
import type { HouseScene } from '../src/game/HouseScene';

declare global {
  interface Window {
    vogelEscape: Phaser.Game;
    gpuBytes(): number;
  }
}

const energy = (page: Page) => page.locator('#energy');

/** Starts a new game in a fixed house and skips the film. */
async function startGame(page: Page, level = 1, seed = 7): Promise<void> {
  await page.goto(`/?debug&seed=${seed}&level=${level}`);
  await page.getByLabel('Hoe heet jouw vogel?').fill('Pip');
  await page.getByRole('button', { name: 'Start' }).click();
  await page.getByRole('button', { name: 'Overslaan' }).click();
  await expect(page.locator('#hud')).toBeVisible();
  await expect.poll(() => birdPosition(page)).not.toBeNull();
}

function birdPosition(page: Page): Promise<{ x: number; y: number } | null> {
  return page.evaluate(() => {
    const scene = window.vogelEscape.scene.getScene<HouseScene>('house');
    return scene.bird?.active ? { x: scene.bird.x, y: scene.bird.y } : null;
  });
}

const birdPose = (page: Page) =>
  page.evaluate(() => window.vogelEscape.scene.getScene<HouseScene>('house').bird.texture.key);

/** Puts the bird above the ledge of a door with plenty of seeds. */
async function sitAtDoor(page: Page, doorId: string): Promise<void> {
  await page.evaluate((id) => {
    const { bird, run } = window.vogelEscape.scene.getScene<HouseScene>('house');
    const { ledge } = run.house.doors.find((d) => d.id === id)!;
    run.wallet = 50;
    bird.body!.reset(ledge.x + ledge.w / 2, ledge.y - 40);
  }, doorId);
  await passTime(page, 1);
  await expect(page.locator('#hint')).toHaveClass(/show/);
}

/**
 * Lets the house run ahead without drawing it. Computers without a graphics card, like those of
 * GitHub, only draw a few frames per second, so waiting for the clock takes too long there.
 */
const passTime = (page: Page, seconds: number) =>
  page.evaluate((duration) => {
    const { sys, time } = window.vogelEscape.scene.getScene<HouseScene>('house');
    const step = 1000 / 60;
    for (let t = 0; t < duration * 1000; t += step) sys.step(time.now + step, step);
  }, seconds);

const doorIsOpen = (page: Page, doorId: string) =>
  page.evaluate((id) => {
    const { run } = window.vogelEscape.scene.getScene<HouseScene>('house');
    return run.isDoorOpen(run.house.doors.find((d) => d.id === id)!);
  }, doorId);

/** Opens the big door, flies out and returns the number of seeds that are left. */
async function escape(page: Page): Promise<number> {
  await sitAtDoor(page, 'exit');
  await page.keyboard.down('e');
  await passTime(page, 6);
  expect(await doorIsOpen(page, 'exit')).toBe(true);
  await page.keyboard.up('e');
  return page.evaluate(() => {
    const { run, bird } = window.vogelEscape.scene.getScene<HouseScene>('house');
    const { opening } = run.house.doors.find((d) => d.to === null)!;
    bird.body!.reset(opening.x + opening.w / 2, opening.y + 60);
    return run.wallet;
  });
}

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
  await passTime(page, 3);
  expect(await doorIsOpen(page, 'door-1')).toBe(true);
  await page.keyboard.up('e');
});

test('escaping leads to the shop and the next house, also after closing the page', async ({
  page,
}) => {
  await startGame(page);
  await expect(page.locator('#level')).toHaveText('Huis 1');
  const left = await escape(page);
  await expect(page.getByRole('heading', { name: 'Pip is ontsnapt!' })).toBeVisible();

  await page.reload();
  await expect(page.getByText(`in de shop en heeft ${left} zaadjes in de spaarpot`)).toBeVisible();
  await page.getByRole('button', { name: 'Speel verder als Pip' }).click();
  await page.getByRole('button', { name: 'Vlieg naar huis 2' }).click();
  await page.getByRole('button', { name: 'Overslaan' }).click();
  await expect(page.locator('#level')).toHaveText('Huis 2');
  await expect(page.locator('#seeds b')).toHaveText(String(left));
});

test('the last house can be played again', async ({ page }) => {
  await startGame(page, LAST_LEVEL);
  await escape(page);
  await expect(page.getByRole('heading', { name: 'Alle huizen gehaald!' })).toBeVisible();
  await page.getByRole('button', { name: 'Naar de shop' }).click();
  await page.getByRole('button', { name: `Vlieg naar huis ${LAST_LEVEL}` }).click();
  // Without the film, because that was already shown.
  await expect(page.locator('#hud')).toBeVisible();
  await expect(page.locator('#level')).toHaveText(`Huis ${LAST_LEVEL}`);
});

test('the film plays once and then the house starts', async ({ page }) => {
  await page.goto('/?debug&seed=7');
  await page.getByLabel('Hoe heet jouw vogel?').fill('Pip');
  await page.getByRole('button', { name: 'Start' }).click();
  const video = page.locator('#film video');
  await expect
    .poll(() => video.evaluate((v: HTMLVideoElement) => v.currentTime))
    .toBeGreaterThan(1);
  await expect(page.locator('#hud')).toBeHidden();
  await expect(page.locator('#hud')).toBeVisible();
  await expect(page.locator('#film')).toBeHidden();

  await page.reload();
  await page.getByRole('button', { name: 'Speel verder als Pip' }).click();
  await expect(page.locator('#hud')).toBeVisible();
});

test('the game starts without the film when that does not load', async ({ page }) => {
  await page.route('**/film/*.mp4', (route) => route.abort());
  await page.goto('/?debug&seed=7');
  await page.getByLabel('Hoe heet jouw vogel?').fill('Pip');
  await page.getByRole('button', { name: 'Start' }).click();
  await expect(page.locator('#hud')).toBeVisible();
});

test('clothes from the shop are paid, worn and kept', async ({ page }) => {
  await page.goto('/?debug&seed=7&level=2&shop&savings=37');
  await page.getByLabel('Hoe heet jouw vogel?').fill('Pip');
  await page.getByRole('button', { name: 'Start' }).click();
  const purse = page.locator('#shop-purse b');

  await page.getByRole('button', { name: 'Superheldenpak' }).click();
  await expect(purse).toHaveText('37');
  await page.getByRole('button', { name: 'Koop voor 27 zaadjes' }).click();
  await expect(purse).toHaveText('10');
  await page.getByRole('button', { name: 'Sportschoentjes' }).click();
  await expect(page.getByRole('button', { name: 'Nog 10 zaadjes sparen' })).toBeDisabled();

  await page.reload();
  await page.getByRole('button', { name: 'Speel verder als Pip' }).click();
  await expect(purse).toHaveText('10');
  await expect(page.getByRole('button', { name: 'Superheldenpak Aan' })).toBeVisible();
  await page.getByRole('button', { name: 'Vlieg naar huis 2' }).click();
  await page.getByRole('button', { name: 'Overslaan' }).click();

  // With the suit on, one turbo from the floor crosses the whole room.
  await expect.poll(() => birdPosition(page)).not.toBeNull();
  const room = await page.evaluate(() => {
    const { bird, run } = window.vogelEscape.scene.getScene<HouseScene>('house');
    const { rect } = run.house.rooms[0]!;
    bird.body!.reset(rect.x + 60, rect.y + rect.h - 30);
    return rect;
  });
  await expect.poll(() => birdPose(page)).toBe('bird-sit');
  await page.keyboard.press('Space');
  await expect
    .poll(async () => (await birdPosition(page))!.x)
    .toBeGreaterThan(room.x + room.w - 60);
  expect((await birdPosition(page))!.x).toBeLessThan(room.x + room.w);
});

test('two pecks beat the cat, and then it is harmless', async ({ page }) => {
  await startGame(page);
  /** Hangs the bird right in front of the cat, which then goes on by itself. */
  const peck = () =>
    page.evaluate(() => {
      const { bird, cats } = window.vogelEscape.scene.getScene<HouseScene>('house');
      const { x, hitBox } = cats[0]!;
      bird.body!.reset(x - 70, hitBox.y + 40);
      bird.setFlipX(false);
      window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyF' }));
      window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyF' }));
    });
  const lives = () =>
    page.evaluate(() => {
      const { cats, vitals } = window.vogelEscape.scene.getScene<HouseScene>('house');
      return { cat: cats[0]!.lives, harmless: cats[0]!.harmless, bird: vitals.lives };
    });

  await peck();
  await expect.poll(lives).toEqual({ cat: 1, harmless: true, bird: 3 });
  // High up, where the cat cannot reach it when it is no longer dizzy.
  await page.evaluate(() => {
    const { bird, cats } = window.vogelEscape.scene.getScene<HouseScene>('house');
    bird.body!.reset(cats[0]!.x, cats[0]!.hitBox.y - 280);
  });
  await passTime(page, 1.6);
  expect((await lives()).harmless).toBe(false);
  await peck();
  await expect.poll(lives).toEqual({ cat: 0, harmless: true, bird: 3 });
  await expect(page.getByText('de kat is verslagen! Je krijgt 2 zaadjes')).toBeVisible();

  await page.evaluate(() => {
    const { bird, cats } = window.vogelEscape.scene.getScene<HouseScene>('house');
    bird.body!.reset(cats[0]!.x, cats[0]!.hitBox.y + 40);
  });
  await passTime(page, 1);
  expect((await lives()).bird).toBe(3);
});

test('only the sparrow fits through a gap, and birds can be bought and swapped', async ({
  page,
}) => {
  // This house has a gap in the wall of the first room.
  await page.goto('/?debug&seed=1&level=9&shop&savings=60');
  await page.getByLabel('Hoe heet jouw vogel?').fill('Pip');
  await page.getByRole('button', { name: 'Start' }).click();
  await page.getByRole('button', { name: 'Eend' }).click();
  await page.getByRole('button', { name: 'Koop voor 40 zaadjes' }).click();
  await expect(page.locator('#shop-purse b')).toHaveText('20');
  await page.getByRole('button', { name: 'Vlieg naar huis 9' }).click();
  await page.getByRole('button', { name: 'Overslaan' }).click();
  await expect.poll(() => birdPosition(page)).not.toBeNull();

  /** Flies from the first room into the gap and returns whether the bird came out behind it. */
  const flyIntoGap = async () => {
    const wall = await page.evaluate(() => {
      const { bird, run } = window.vogelEscape.scene.getScene<HouseScene>('house');
      const { between, opening } = run.house.gaps.find((g) => g.between.includes(0))!;
      const isRight = between[0] === 0;
      bird.body!.reset(opening.x + (isRight ? -50 : 78), opening.y + 12);
      return { isRight, x: opening.x };
    });
    const key = wall.isRight ? 'ArrowRight' : 'ArrowLeft';
    await page.keyboard.down(key);
    await passTime(page, 0.7);
    await page.keyboard.up(key);
    const { x } = (await birdPosition(page))!;
    return wall.isRight ? x > wall.x + 28 : x < wall.x;
  };
  expect(await flyIntoGap()).toBe(false);
  await expect(page.getByText('Alleen een mus past erdoor')).toBeVisible();

  // After losing all lives the player may take another bird, but buys nothing.
  await page.evaluate(() => {
    const { vitals } = window.vogelEscape.scene.getScene<HouseScene>('house');
    vitals.lives = 1;
    vitals.protection = 0;
    vitals.hit();
  });
  await page.getByRole('button', { name: 'Eerst omkleden' }).click();
  await expect(page.getByRole('button', { name: 'Adelaar' })).toBeHidden();
  await page.getByRole('button', { name: 'Mus' }).click();
  await page.getByRole('button', { name: 'Neem mee' }).click();
  await page.getByRole('button', { name: 'Terug naar huis 9' }).click();
  await expect(page.locator('#hud')).toBeVisible();
  await expect.poll(() => birdPosition(page)).not.toBeNull();
  expect(await flyIntoGap()).toBe(true);
});

test('flames burn the bird, but not with oven mitts', async ({ page }) => {
  /** Keeps the bird above the stove for more than one round of the fire. */
  const hangAboveStove = () =>
    page.evaluate(() => {
      const { bird, fires, vitals, run, sys, time } =
        window.vogelEscape.scene.getScene<HouseScene>('house');
      const { room } = fires[0]!;
      const stove = room.furniture.find((f) => f.kind === 'stove')!;
      const step = 1000 / 60;
      for (let t = 0; t < 8000 && vitals.lives === 3; t += step) {
        bird.body!.reset(stove.x + 75, stove.y - 40);
        sys.step(time.now + step, step);
      }
      return { lives: vitals.lives, level: run.house.level };
    });

  await startGame(page, 6);
  expect(await hangAboveStove()).toEqual({ lives: 2, level: 6 });

  await page.evaluate(() => localStorage.clear());
  await page.goto('/?debug&seed=7&level=6&shop&savings=30');
  await page.getByLabel('Hoe heet jouw vogel?').fill('Pip');
  await page.getByRole('button', { name: 'Start' }).click();
  await page.getByRole('button', { name: 'Ovenwantjes' }).click();
  await page.getByRole('button', { name: 'Koop voor 22 zaadjes' }).click();
  await page.getByRole('button', { name: 'Vlieg naar huis 6' }).click();
  await page.getByRole('button', { name: 'Overslaan' }).click();
  await expect.poll(() => birdPosition(page)).not.toBeNull();
  expect(await hangAboveStove()).toEqual({ lives: 3, level: 6 });
});

test('closing the page halfway through a house loses nothing', async ({ page }) => {
  await startGame(page, 3);
  await sitAtDoor(page, 'door-1');
  await page.keyboard.down('e');
  await passTime(page, 3);
  await page.keyboard.up('e');
  const progress = () =>
    page.evaluate(() => {
      const { run, vitals, bird, pickups } = window.vogelEscape.scene.getScene<HouseScene>('house');
      const { x } = bird;
      return { ...run.progress, lives: vitals.lives, seeds: pickups.length, x: Math.round(x) };
    });
  await page.evaluate(() => {
    const { run, vitals, bird } = window.vogelEscape.scene.getScene<HouseScene>('house');
    vitals.hit();
    // Take a seed along from the room behind the door.
    const seed = run.house.rooms.find((room) => room.id !== 0 && room.seeds.length > 0)!.seeds[0]!;
    run.visit(run.house.rooms.find((room) => room.seeds.includes(seed))!.id);
    bird.body!.reset(seed.x, seed.y - 25);
  });
  await passTime(page, 1.2);
  const before = await progress();
  expect(before.lives).toBe(2);
  expect(before.collected.length).toBeGreaterThan(0);

  await page.reload();
  await expect(page.getByText('Pip is midden in huis 3')).toBeVisible();
  await page.getByRole('button', { name: 'Speel verder als Pip' }).click();
  await expect.poll(() => birdPosition(page)).not.toBeNull();
  expect(await progress()).toEqual(before);
  expect(await doorIsOpen(page, 'door-1')).toBe(true);

  // Losing all lives still means starting this house again.
  await page.evaluate(() => {
    const { vitals } = window.vogelEscape.scene.getScene<HouseScene>('house');
    vitals.lives = 0;
  });
  await expect(page.getByRole('heading', { name: 'O nee!' })).toBeVisible();
  await page.reload();
  await page.getByRole('button', { name: 'Speel verder als Pip' }).click();
  await expect.poll(() => birdPosition(page)).not.toBeNull();
  expect(await progress()).toMatchObject({ lives: 3, wallet: 5, collected: [], deposits: {} });
});

test('a speaker costs a life, until it is broken with the hammer from the shop', async ({
  page,
}) => {
  /** Keeps the bird next to the speaker, long enough for a few waves. */
  const listen = () =>
    page.evaluate(() => {
      const { bird, speakers, vitals, sys, time } =
        window.vogelEscape.scene.getScene<HouseScene>('house');
      const { area } = speakers[0]!;
      const step = 1000 / 60;
      for (let t = 0; t < 14_000 && vitals.lives === 3; t += step) {
        bird.body!.reset(area.x + area.w / 2, area.y - 90);
        sys.step(time.now + step, step);
      }
      return vitals.lives;
    });
  const hammer = async () => {
    for (let i = 0; i < 3; i++) {
      await page.evaluate(() => {
        const { bird, speakers } = window.vogelEscape.scene.getScene<HouseScene>('house');
        const { area } = speakers[0]!;
        bird.body!.reset(area.x - 40, area.y + 40);
        bird.setFlipX(false);
        window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyF' }));
        window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyF' }));
      });
      await passTime(page, 0.5);
    }
    return page.evaluate(
      () => window.vogelEscape.scene.getScene<HouseScene>('house').speakers[0]!.isBroken,
    );
  };

  await startGame(page, 13);
  expect(await listen()).toBe(2);
  expect(await hammer()).toBe(false);
  await expect(page.getByText('Met een hamertje uit de shop')).toBeVisible();

  await page.evaluate(() => localStorage.clear());
  await page.goto('/?debug&seed=7&level=13&shop&savings=10');
  await page.getByLabel('Hoe heet jouw vogel?').fill('Pip');
  await page.getByRole('button', { name: 'Start' }).click();
  // Ten seeds are not enough, but the bank helps.
  await page.getByRole('button', { name: 'Hamertje' }).click();
  await expect(page.getByRole('button', { name: 'Nog 10 zaadjes sparen' })).toBeDisabled();
  await page.getByRole('button', { name: 'Lenen', exact: true }).click();
  await expect(page.locator('#bank-text')).toContainText('Je moet nog 12 zaadjes terugbetalen');
  await page.getByRole('button', { name: 'Koop voor 20 zaadjes' }).click();
  await page.getByRole('button', { name: '2 zaadjes afbetalen' }).click();
  await expect(page.locator('#bank-text')).toContainText('Je moet nog 10 zaadjes terugbetalen');
  await expect(page.locator('#shop-purse b')).toHaveText('0');
  await page.getByRole('button', { name: 'Vlieg naar huis 13' }).click();
  await page.getByRole('button', { name: 'Overslaan' }).click();
  await expect.poll(() => birdPosition(page)).not.toBeNull();
  expect(await hammer()).toBe(true);
  expect(await listen()).toBe(3);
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

test('players switch halfway and each go on with their own game', async ({ page }) => {
  await startGame(page, 3);
  await page.evaluate(() => {
    const { run, bird } = window.vogelEscape.scene.getScene<HouseScene>('house');
    run.wallet = 33;
    const { x, y, w, h } = run.house.rooms[0]!.rect;
    bird.body!.reset(x + w / 2, y + h / 2);
  });
  await page.getByRole('button', { name: 'Pauze' }).click();
  await page.getByRole('button', { name: 'Andere speler' }).click();
  await expect(
    page.getByRole('button', { name: /^Pip 33 zaadjes 2\/\d+ huizen voltooid/ }),
  ).toBeVisible();

  // Going back leads to the same pause, and the pause keys do nothing behind this screen.
  await page.keyboard.press('Escape');
  await expect(page.locator('#players')).toBeVisible();
  await page.getByRole('button', { name: 'Terug' }).click();
  await page.getByRole('button', { name: 'Verder spelen' }).click();
  await page.getByRole('button', { name: 'Pauze' }).click();
  const left = await page.evaluate(
    () => window.vogelEscape.scene.getScene<HouseScene>('house').run.progress,
  );

  await page.getByRole('button', { name: 'Andere speler' }).click();
  await page.getByRole('button', { name: 'Nieuw spel' }).click();
  await page.getByLabel('Hoe heet jouw vogel?').fill('pip');
  await page.getByRole('button', { name: 'Start' }).click();
  await expect(page.getByRole('heading', { name: 'Nieuw spel' })).toBeVisible();
  await page.getByLabel('Hoe heet jouw vogel?').fill('Tweety');
  await page.getByRole('button', { name: 'Start' }).click();
  await page.getByRole('button', { name: 'Overslaan' }).click();
  await expect(page.locator('#hud')).toBeVisible();
  await expect.poll(() => birdPosition(page)).not.toBeNull();
  await expect(page.locator('#seeds b')).toHaveText('5');

  await page.getByRole('button', { name: 'Pauze' }).click();
  await page.getByRole('button', { name: 'Andere speler' }).click();
  await page.getByRole('button', { name: `Pip ${left.wallet} zaadjes` }).click();
  await expect(page.getByText('Welkom terug!')).toBeVisible();
  await expect.poll(() => birdPosition(page)).not.toBeNull();
  const back = await page.evaluate(
    () => window.vogelEscape.scene.getScene<HouseScene>('house').run.progress,
  );
  expect(back).toEqual(left);
});

test('a removed game stays away, also when it was being played', async ({ page }) => {
  await page.goto('/?debug&seed=7&level=2&shop&savings=12');
  const add = async (name: string) => {
    await page.getByLabel('Hoe heet jouw vogel?').fill(name);
    await page.getByRole('button', { name: 'Start' }).click();
    await expect(page.locator('#shop')).toBeVisible();
  };
  await add('Pip');
  await page.getByRole('button', { name: 'Hoedje' }).click();
  await page.getByRole('button', { name: 'Koop voor 5 zaadjes' }).click();
  await page.getByRole('button', { name: 'Andere speler' }).click();
  await page.getByRole('button', { name: 'Nieuw spel' }).click();
  await add('Tweety');
  await page.getByRole('button', { name: 'Vlieg naar huis 2' }).click();
  await page.getByRole('button', { name: 'Overslaan' }).click();
  await expect.poll(() => birdPosition(page)).not.toBeNull();

  await page.getByRole('button', { name: 'Pauze' }).click();
  await page.getByRole('button', { name: 'Andere speler' }).click();
  await page.getByRole('button', { name: 'Tweety verwijderen' }).click();
  await page.getByRole('button', { name: 'Nee, bewaren' }).click();
  await page.getByRole('button', { name: 'Tweety verwijderen' }).click();
  await page.getByRole('button', { name: 'Ja, verwijderen' }).click();
  await expect(page.locator('#players-list li')).toHaveCount(1);
  await page.waitForTimeout(1200);
  await page.getByRole('button', { name: 'Terug' }).click();
  await page.getByRole('button', { name: 'Speel verder als Pip' }).click();
  await expect(page.locator('#shop-purse b')).toHaveText('7');
  await expect(page.getByRole('button', { name: 'Hoedje Aan' })).toBeVisible();

  await page.reload();
  await page.getByRole('button', { name: 'Andere speler' }).click();
  await expect(page.locator('#players-list li')).toHaveCount(1);
  await page.getByRole('button', { name: 'Pip verwijderen' }).click();
  await page.getByRole('button', { name: 'Ja, verwijderen' }).click();
  await expect(page.getByLabel('Hoe heet jouw vogel?')).toBeVisible();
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

test('two thumbs never zoom the page', async ({ page }) => {
  await startGame(page);
  // Safari does not apply `touch-action` of the page inside parts that scroll themselves.
  const zoomable = await page.evaluate(() =>
    [...document.querySelectorAll('body, body *')]
      .filter((element) => {
        const { overflowY, touchAction } = getComputedStyle(element);
        const scrolls = overflowY === 'auto' || overflowY === 'scroll';
        return scrolls && !['none', 'pan-y'].includes(touchAction);
      })
      .map((element) => element.id || element.tagName),
  );
  expect(zoomable).toEqual([]);

  const isBlocked = await page.evaluate(() => {
    const pinch = new Event('gesturestart', { bubbles: true, cancelable: true });
    document.querySelector('#panel')!.dispatchEvent(pinch);
    return pinch.defaultPrevented;
  });
  expect(isBlocked).toBe(true);
});

test.describe('on a large iPad', () => {
  test.use({ viewport: { width: 1366, height: 1024 }, deviceScaleFactor: 2, hasTouch: true });

  test('stays within the memory Safari allows, also in the largest house', async ({ page }) => {
    await page.addInitScript(trackGpuMemory);
    await startGame(page, LAST_LEVEL);
    await page.waitForTimeout(500);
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
