# 🐦 Vogel Escape

Een spel van **Lucas** (idee en gameplay) en **Kees** (techniek). Je bent een mus die iets lekkers rook,
naar binnen vloog en nu vastzit. Verzamel zaadjes, koop kamers en ontsnap door de grote deur!

Dit is **versie 6**: een reis langs twintig huizen die steeds groter en moeilijker worden, met voor elk
huis een filmpje en na elk huis een shop vol kleren en vogels, met een bank. Het hele plan staat in
[GAME_DESIGN.md](GAME_DESIGN.md), en wat we wanneer bouwen in [ROADMAP.md](ROADMAP.md).

## Spelen

```sh
npm install
npm run dev
```

| Toets                                      | Wat het doet                                          |
| ------------------------------------------ | ----------------------------------------------------- |
| Pijltjes of WASD                           | vliegen; ⬇ als je op een plank zit: erdoorheen zakken |
| Spatie                                     | turbo-flap (kost extra energie)                       |
| Spatie, zittend met het superheldenpak aan | megaturbo: de hele kamer door                         |
| F                                          | pikken naar de kat, of een speaker kapot slaan        |
| E of Enter, vasthouden                     | zaadjes in het bakje leggen                           |
| P of Escape                                | pauze                                                 |

Op een tablet of telefoon verschijnen een joystick en knoppen.

## Ontwikkelen

```sh
npm test            # spelregels (Vitest)
npm run test:e2e    # het echte spel in een browser (Playwright)
npm run lint
npm run build
```

De eerste keer heeft `test:e2e` een browser nodig: `npx playwright install chromium`.

- `src/core`: alle spelregels, zonder Phaser. De getallen om mee te spelen staan in `balance.ts`.
  Prijzen en krachten staan in `clothes.ts` (kleren) en `birds.ts` (vogels).
- `src/game`: Phaser-laag voor tekenen, besturing, botsingen en geluid. De tekeningen van de kleren staan in
  `birdArt.ts`; ze worden op vaste plekken in `public/assets/bird/*.svg` gezet.
- `src/ui`: levens, energie en menu's in gewone HTML.

Met `?debug&seed=7&level=3` in het adres krijg je bij een nieuw spel altijd dezelfde huizen en begin je bij
huis 3. Met `&shop&savings=60` erbij begin je in de shop, met 60 zaadjes.

De filmpjes zijn in Blender gemaakt met [film/build_film.py](film/build_film.py).

## Online zetten

De workflow test en bouwt bij elke push, en zet `main` op GitHub Pages. Zet daarvoor in de repository
onder **Settings → Pages** de bron op **GitHub Actions**.

## Plaatjes en geluid

Zie [CREDITS.md](CREDITS.md).
