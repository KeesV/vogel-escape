# 🐦 Vogel Escape — Game Design Document

Bedacht door **Lucas** (gameplay & idee) en **Kees** (techniek), samen met **de Bedenker** (AI).

---

## 1. Het verhaal

- Elk level begint met een **filmpje**: de vogel vliegt vrolijk rond, ziet door een open raam **iets lekkers** (koekje, appeltaart, zonnebloempitten, kaas of pannenkoek; in elk spel in een andere volgorde), vliegt naar binnen en — **BAM!** — het raam valt dicht (iemand vindt het te koud, of het valt gewoon dicht).
- De vogel moet uit het huis **ontsnappen**.
- Na het ontsnappen vliegt hij in een filmpje naar het volgende huis (= volgende level).
- Er zijn **30 levels**.
- **Einde:** na level 30 laat het eindfilmpje zien dat de vogel het nóg steeds niet geleerd heeft en wéér ergens naar binnen vliegt. 😂 (Ruimte voor een deel 2.)

## 2. Naam

- De game heet **Vogel Escape**.
- Bij het begin van een nieuw spel **typt de speler zelf de naam van de vogel** in. Die naam wordt in het spel gebruikt (bijv. "*Pip is moe!*").

### Meer spelers op één apparaat

- Iedere speler heeft een eigen spel met eigen huizen, zaadjes, kleren, vogels en lening. De **naam van de vogel** is de naam van het spel, dus elke naam kan maar één keer. Hoofdletters maken geen verschil.
- De knop **Andere speler** staat op het beginscherm, bij pauze, in de shop, na doodgaan en na ontsnappen.
- Op het spelersscherm zie je per speler de vogel, de zaadjes en hoeveel huizen voltooid zijn (bijvoorbeeld 12/20). Tik op een speler en je gaat verder waar die was, ook midden in een huis.
- Je kunt er een **nieuw spel** beginnen en een spel **verwijderen**. Verwijderen vraagt eerst of je het zeker weet.

## 3. Beeld & besturing

- **Zijaanzicht** (2D, van opzij).
- Het huis is één grote wereld, als een **poppenhuis**: kamers naast en boven elkaar, de camera vliegt mee met de vogel.
- Kamers die nog niet gekocht zijn, zijn **donker**.
- **Besturing:** vrij vliegen (pijltjes / joystick op touchscreen) + een **turbo-flap**-knop om snel weg te schieten. Turbo-flap kost extra energie.

## 4. Energie & levens

- De vogel heeft een **energiebalk** 🔋.
  - **Vliegen** kost energie; **turbo-flap** kost extra.
  - **Even zitten** (kast, lamp, vensterbank…) vult de balk een klein beetje bij, tot **maximaal de helft**. Zitten = stil op iets staan, ook op de vloer.
  - **Slapen in een bed** vult de balk helemaal.
- Je hebt **3 levens** ❤️❤️❤️.
- **Energiebalk leeg:** elke **5 seconden** verlies je 1 leven. Na 15 seconden zonder rust ben je dood. Uitrusten stopt het levensverlies.
- **Dood** (alle levens op): je begint **hetzelfde huis opnieuw**. De zaadjes die je **in dit huis** gevonden hebt ben je kwijt; je spaarpot, kleren en vogels houd je.
- **Stoppen of pagina dicht?** Dan ga je later verder waar je was, midden in het huis, met dezelfde zaadjes, deuren, energie en levens.

## 5. Gevaren

Raakt een gevaar je, dan verlies je **precies 1 leven** (nooit meer).

| Gevaar | Omschrijving |
|---|---|
| 🐱 Kat | loopt door de kamer en springt naar je |
| 🔥 Kookplaat / open haard | heet, niet aanraken |
| 🔊 Speaker | staat keihard, je wordt een beetje doof |
| 🪰 Vliegenmepper | iemand probeert je te meppen |

### De kat verslaan

- Met de knop **Pikken** (op de computer **F**) pikt de vogel naar wat vlak vóór zijn snavel is. Pikken kost geen energie.
- De kat heeft **2 levens**; je ziet ze als hartjes boven zijn kop.
- **Eerste pik:** de kat schuift achteruit en is even duizelig. Dan kan hij je niks doen.
- De **adelaar** is zo sterk dat één keer pikken genoeg is.
- **Tweede pik:** de kat is **verslagen** en valt in slaap. Je krijgt **2 zaadjes**, maar alleen de eerste keer per kat.
- Na een tijdje wordt hij weer wakker, met 2 levens. In elk volgend huis gaat dat sneller: van **10 seconden** in huis 1 tot **6 seconden** in huis 12, en later tot 4 seconden in huis 30. Vlak daarvoor zie je hem al bewegen.

### Vuur

- **Kookplaat:** staat in elke keuken. **Open haard:** staat in veel kamers met een kat, vanaf huis 7.
- Vuur heeft een vast ritme: eerst rustig, dan een **waarschuwing** (rode gloed en een "!"), dan **vlammen**.
- Alleen de vlammen doen pijn. Je kunt dus altijd op het goede moment langs, en er liggen soms zaadjes op het fornuis.
- In hogere huizen is het vuur korter rustig en brandt het langer.

### Speaker

- Staat vanaf huis 13 in één of meer gewone kamers. Daar is dan geen kat en geen vuur.
- Kom je binnen, dan is het eerst stil. Daarna trilt de speaker (een "!") en dan komen de **geluidsgolven**: ringen die groter worden, met **openingen** erin. Vlieg door een opening.
- Bij de volgende golf zitten de openingen op de andere plekken.
- Raak = 1 leven kwijt, en je hoort **4 seconden** bijna niks.
- Vanaf huis 15 komen er twee golven achter elkaar, en in hogere huizen komen ze verder.
- 🎧 Met de **koptelefoon** doen de golven niks.
- 🔨 Met het **hamertje** sla je de speaker kapot: vlieg ernaartoe en gebruik **drie keer Pikken**. Hij blijft kapot zolang je in dit huis bent.

## 6. Kamers

Elk huis is een **doolhof van kamers**. Je kiest zelf je route naar de **grote deur** (uitgang); je hoeft niet alle kamers te kopen.

| Soort kamer | Wat zit erin |
|---|---|
| Gewone kamer | zaadjes, meubels, misschien gevaren |
| Lege kamer | **helemaal niks** — geen zaadjes, geen gevaren, geen meubels. Komt in **elk** level voor. |
| Keuken | een **kookplaat**, meubels en zaadjes; in huis 11 en 12 loopt er ook een kat |
| Slaapkamer | een **bed** om helemaal uit te rusten |
| Verrassingskamer | duurder dan een gewone kamer; je weet niet wat erin zit (zie hieronder) |
| Geheime winkel | soms in een huis; speciale spullen |

### Verrassingskamer — mogelijke inhoud

Meestal iets goeds, soms een valstrik:

- 💰 **Schat** — een grote berg zaadjes
- ❤️ **Extra leven** (nooit meer dan 3)
- 👕 **Gratis kleren**
- ⚡ **Superkracht** — even (bijv. 30 seconden) niet moe worden
- 🛏️ **Bed**
- 🌧️ **Zaadjesregen** — je wordt bekogeld met zaadjes. Rondvliegende zaadjes die je raken kosten **energie** (geen leven). Liggen ze op de grond, dan kun je ze oppakken.
- 😈 **Valstrik** — er zit een gevaar in

## 7. Zaadjes, deuren & economie

- **Zaadjes = munten** 🌻. Ze liggen los in de huizen.
- Bij elke deur zit een **vakje**. Je gaat erbij zitten en houdt een knop ingedrukt: de zaadjes gaan er **één voor één** in (*plop plop plop*). Op het vakje staat een teller, bijv. **12 / 20**.
- Je mag een **deel** inleggen en later terugkomen.
- Als het vakje vol is, gaat de deur open.
- **Nooit vastlopen:** elk huis bevat altijd genoeg zaadjes om de uitgang te bereiken, plus wat extra kamers — maar niet genoeg voor álle kamers. Je moet dus kiezen. (In de huizen met maar één extra kamer, level 1 en 2, kan het wel als je alles vindt.)
  - Een bakje weigert zaadjes die je nog nodig hebt om bij de grote deur te komen. Zo kun je echt nooit vastlopen.
- **Spaarpot:** overgebleven zaadjes neem je mee naar de shop en het volgende huis.
- Bij het begin van het spel krijg je **startzaadjes**.

## 8. De shop

- Na **elk huis** kom je langs de shop. Soms zit er ook een **geheime winkel** in een huis.

### Kleren

- **Goedkope kleren:** alleen om mooi te zijn (hoedje, zonnebril, truitje…).
- **Drie plekken:** je mag tegelijk één ding op je hoofd, één om je buik en één aan je poten dragen. Niets om de nek. Gereedschap houd je in je **snavel**, dat kan er altijd bij.
- **Dure kleren:** hebben een kracht, bijvoorbeeld:
  - 🎧 **Koptelefoon** (25) — speaker doet je niks
  - 🔨 **Hamertje** (20, in je snavel) — sla een speaker kapot
  - 🧤 **Ovenwantjes** (aan je poten, dus in plaats van sportschoentjes) — kookplaat doet je niks
  - 🪖 **Helmpje** — vliegenmepper doet je minder
  - 👟 **Sportschoentjes** — je wordt minder snel moe
  - 🦸 **Superheldenpak** — **megaturbo**: zit je op de grond of op een kast, dan schiet je met één druk op turbo de hele kamer door. In de lucht blijft het de gewone turbo. De megaturbo kost meer energie.
- **Passen mag altijd:** tik iets aan en je ziet het op je vogel. Kopen is een tweede knop.
- **Cadeau in een verrassingskamer:** kleren zonder kracht. Elk huis heeft maar één keer kleren; daarna zitten er zaadjes in.

### Vogels

Je begint met de **mus**. Andere vogels zijn niet beter, maar **anders**.

| Vogel | Sterk 💪 | Zwak 😓 |
|---|---|---|
| 🐦 Mus (start) | klein, past door kleine gaatjes: een gratis sluipweg | niks bijzonders |
| 🦆 Eend (40) | zwemt in bad en aquarium: rust daar **helemaal** uit, en katten durven er niet te komen | langzaam |
| 🦅 Adelaar (60) | supersnel, de kat vlucht voor hem, doet hem niks en is in één keer verslagen | sneller moe, past niet door gaatjes |
| 🦜 Papegaai | kan praten en mensen afleiden (vliegenmepper even stil) | duur |
| 🦩 Flamingo | staat op één poot en kan **overal** uitrusten | opvallend roze, gevaren zien hem sneller |
| 🪶 Reiger | lange snavel: pakt zaadjes van ver en uit kieren | lange poten, botst sneller, lastiger te besturen |

- In de shop kies je **vóór elk huis wie er meegaat**. Alle kleren passen op alle vogels.
- **Dood?** Dan mag je eerst omkleden: een andere vogel of andere kleren kiezen die je al hebt. Kopen kan dan niet.

### Kleine gaatjes

- Vanaf huis 3 zit er soms een **gaatje** in de muur, vlak boven de vloer. Alleen de mus past erdoor.
- Zo kom je gratis in een kamer die nog dicht is. Een gaatje kan een paar kamers op weg naar de grote deur overslaan, maar nooit alles.

### Bank 🏦

- Een **bank-gedeelte** in de shop.
- Geen lening? Dan zie je alleen de knop **"Lenen"**.
- Wel een lening? Dan zie je de knop **"Afbetalen"**. Druk je erop, dan gaan je zaadjes naar de bank. Afbetalen mag wanneer je wilt en met zoveel als je hebt.
- Is de lening helemaal afbetaald, dan verdwijnt "Afbetalen" en zie je weer alleen "Lenen".
- Je kiest zelf hoeveel je leent, met − en +. Lenen is voor extra kamers en voor spullen in de shop.
- **Eén lening tegelijk.**
- **Geen rente:** je betaalt precies terug wat je leent.
- **Maximum:** zoveel als **één gewone kamer in het huidige level** kost.

## 9. Moeilijkheid per level

| Levels | Wat er gebeurt |
|---|---|
| 🟢 1–5 | kleine huizen (4–5 kamers), alleen de **kat**, veel zitplekken |
| 🟡 6–12 | grotere huizen (6–8 kamers), **kookplaat** erbij, vanaf huis 7 ook de **open haard** |
| 🟠 13–20 | huizen met 7 of 8 kamers, **speaker** erbij, minder zitplekken, duurdere kamers |
| 🔴 21–29 | **vliegenmepper** erbij, grote huizen, alle gevaren door elkaar |
| 🏆 30 | het allergrootste huis met alles erin + eindfilmpje |

In **elk** level zitten ook **lege kamers** waar helemaal niks is.

## 10. Geluid & muziek

- Vrolijke achtergrondmuziek, **spannender** bij gevaar (lege energiebalk, kat in de buurt).
- Geluidjes: *flap* (vliegen), *plop* (zaadje in vakje), *miauw* (kat), *pats* (vliegenmepper), *gaap* (moe), *snurk* (bed)…
- **Gratis** geluiden en muziek (bijv. Kenney). Niet zelf ingesproken.
- Altijd een knop om geluid **uit** te zetten.

## 11. Versies

Het is **één game die steeds groter wordt**. Elke versie is dezelfde game, maar met meer erin. De volgorde staat in [ROADMAP.md](ROADMAP.md).

### Versie 1 (eerste speelbare versie)

- 🐦 Alleen de **mus**
- 🏠 **1 huis** met ongeveer **5 kamers** (waarvan 1 slaapkamer en 1 verrassingskamer)
- 🌻 Zaadjes oppakken en in **deurvakjes** leggen
- 🔋 **Energiebalk** + ❤️ **3 levens**
- 🐱 **1 gevaar:** de kat
- 🚪 **Grote deur** open = gewonnen

**Nog niet** in versie 1: shop, kleren, bank, andere vogels, filmpjes, 30 levels. Die komen in latere versies.

---

## 12. Techniek

| Onderwerp | Keuze |
|---|---|
| Platform | **Browser** (laptop, iPad, telefoon) |
| Framework | **Phaser 3** + **TypeScript** + **Vite** (Arcade physics) |
| Graphics & geluid | **Gratis asset packs** (bijv. Kenney.nl, CC0; itch.io). Ontbrekende dingen (bijv. kleren, speciale vogels) eventueel zelf maken. |
| Opslag | **`localStorage`**, met de spellen van alle spelers (`players.ts`) en per spel een `SaveGame` met **versienummer** (zodat later migratie naar export/import of een backend kan) |
| Hosting | **GitHub** repo + **GitHub Pages**, automatisch deployen via **GitHub Actions** bij push naar `main` |
| CI | lint → test → build → deploy |
| Kwaliteit | **ESLint** + **Prettier** |

### Architectuur

- **Spelregels als pure TypeScript zonder Phaser**: energie & levens (incl. elke 5 sec 1 leven bij lege balk), economie (vakjes, spaarpot, bank, max lening), verrassingskamers, vogel- en kleding-eigenschappen, `SaveGame`.
- **Phaser-scenes** zijn een dunne laag voor tekenen, input, physics en geluid.

### Huizen genereren

- Huizen worden **procedureel gegenereerd** via een pure functie `generateHouse(level, seed)`.
- **Seed per savegame:** bij een nieuw spel wordt één random seed gekozen en opgeslagen in `SaveGame`. Binnen één spel is huis N altijd hetzelfde (dus "hetzelfde huis opnieuw" na doodgaan klopt); een nieuw spel krijgt andere huizen.
- Seeded PRNG (bijv. mulberry32) — geen `Math.random()` in de generator.
- Moeilijkheid (aantal kamers, gevaren, zitplekken, prijzen, lege kamers) wordt bepaald door het levelnummer volgens §9.

### Testen

- **Vitest** voor alle pure spellogica.
- **Property-tests** op de generator: over vele seeds × 30 levels controleren dat elk huis **oplosbaar** is (uitgang bereikbaar en betaalbaar met de zaadjes in het huis) en dat lege kamers aanwezig zijn.
- **Playwright**-smoketests: game laadt, vogel vliegt, deur gaat open.

---

## 13. Open punten (later uitwerken)

- Exacte getallen: energieverbruik, prijzen van kamers, kleren en vogels, aantal startzaadjes, duur van superkracht.
- Kans per soort verrassing in een verrassingskamer.
- Besturing op touchscreen (plek en grootte van joystick en turbo-knop).
