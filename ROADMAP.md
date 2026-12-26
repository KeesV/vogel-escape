# 🗺️ Vogel Escape: roadmap

Dit is een **voorstel** voor de volgorde waarin we het plan uit [GAME_DESIGN.md](GAME_DESIGN.md) bouwen.
Lucas en Kees mogen alles nog omgooien.

## Hoe we knippen

- **Elke versie is meteen speelbaar** en komt online. Er is altijd iets nieuws te ontdekken.
- **Nieuw gevaar? Dan ook de kleren die ertegen helpen**, in dezelfde versie.
- **Eerst de basis.** Wat andere dingen nodig hebben, bouwen we eerder.
- **Na elke versie speelt Lucas.** Wat hij merkt, bepaalt mee wat we daarna doen.

## Overzicht

| Versie | Naam                   | Wat komt erbij?                                      | Levels |
| ------ | ---------------------- | ---------------------------------------------------- | ------ |
| ✅ 1   | Het eerste huis        | mus, 5 kamers, zaadjes, energie, levens, kat         | 1      |
| 👉 2   | Op reis                | echte levels en het filmpje met het raam             | 1–5    |
| 3      | De shop                | shop, mooie kleren, sportschoentjes                  | 1–5    |
| 4      | De hete keuken         | grotere huizen, kookplaat en open haard, ovenwantjes | 1–12   |
| 5      | Nieuwe vogels          | eend en adelaar                                      | 1–12   |
| 6      | Herrie!                | speaker, koptelefoon, bank                           | 1–20   |
| 7      | Pats!                  | vliegenmepper, helmpje, papegaai                     | 1–29   |
| 8      | Gekke vogels           | flamingo, reiger, geheime winkel                     | 1–29   |
| 9      | Het allergrootste huis | level 30 en het eindfilmpje                          | 1–30   |

## 👉 Versie 2: Op reis

Van één huis naar een echte reis. Dit komt eerst, omdat alles hierna levels nodig heeft.

We bouwen het in drie stappen, die elk apart online kunnen:

1. **Echte levels.** Na huis 1 komt huis 2, tot en met huis 5. Je ziet in welk huis je bent en het spel
   onthoudt het.
2. **Steeds iets moeilijker.** Huizen met 4 of 5 kamers. Prijzen, zitplekken en de kat veranderen per level.
3. **Het filmpje.** De vogel ziet iets lekkers, vliegt naar binnen en BAM, het raam valt dicht. Je kunt het
   overslaan, en na doodgaan zie je het niet opnieuw.

**Klaar als:** je van huis 1 tot en met huis 5 kunt komen, en na het sluiten van de pagina verdergaat in
het goede huis.

**Voor Kees:** de generator en `SaveGame` kennen nu alleen level 1, en elke ontsnapping kiest een nieuwe
seed. Dat wordt één seed per spel met een oplopend level, zoals in het ontwerp. Oude spaarbestanden worden
omgezet, zodat niemand zijn vogel en zaadjes kwijtraakt.

## Versie 3: De shop

Nu krijgen overgebleven zaadjes een doel.

- Na elk huis kom je langs de shop.
- Goedkope kleren om mooi te zijn: hoedje, zonnebril en sjaal.
- De eerste kleren met een kracht: **sportschoentjes**, waarmee je minder snel moe wordt.
- Gratis kleren kunnen nu ook in een verrassingskamer zitten.

**Klaar als:** je kleren kunt kopen en aantrekken, ze tijdens het vliegen ziet en ze houdt als je doodgaat.

**Voor Kees:** kleren krijgen per vogel een vaste plek op hoofd, nek en poten. Dan hoeven we ze in versie 5
niet voor elke vogel opnieuw te tekenen.

## Versie 4: De hete keuken

- Levels 6 tot en met 12, met meer kamers per huis.
- Nieuwe gevaren: **kookplaat** en **open haard**.
- **Ovenwantjes** in de shop.

**Klaar als:** alle twaalf huizen altijd uit te spelen zijn, ook zonder ovenwantjes.

**Voor Kees:** de generator heeft nu een vaste vorm van 3 bij 2 en precies één kamer van elke soort. Dit is
de grootste technische stap van de roadmap. Ook het geheugen op de iPad meten we opnieuw, met het grootste
huis.

## Versie 5: Nieuwe vogels

- Vogels kopen in de shop en vóór elk huis kiezen wie er meegaat.
- **Eend:** langzaam, maar kan zwemmen en in het water uitrusten. Daarvoor komen er baden en aquariums.
- **Adelaar:** supersnel en de kat is bang voor hem, maar sneller moe en te groot voor kleine gaatjes.
- Kleine gaatjes als sluipweg, waar de mus wel doorheen past.

**Klaar als:** elke vogel anders vliegt en elk huis met elke vogel uit te spelen is.

## Versie 6: Herrie!

- Levels 13 tot en met 20, met duurdere kamers en minder zitplekken.
- Nieuw gevaar: de **speaker**.
- **Koptelefoon** in de shop.
- De **bank**: lenen en afbetalen, zonder rente. Die past hier, omdat kamers nu echt duur worden.

**Klaar als:** je kunt lenen, in een later huis verder kunt afbetalen, en de lening bewaard blijft.

## Versie 7: Pats!

- Levels 21 tot en met 29, met alle gevaren door elkaar.
- Nieuw gevaar: iemand met een **vliegenmepper**.
- **Helmpje** in de shop.
- **Papegaai:** praat, waardoor de vliegenmepper even stilstaat.

**Klaar als:** je elke klap kunt zien aankomen en ontwijken.

## Versie 8: Gekke vogels

- **Flamingo:** rust overal uit op één poot, maar valt erg op.
- **Reiger:** pakt zaadjes van ver, maar is lastiger te besturen.
- Soms een **geheime winkel** in een huis, met speciale spullen.

**Klaar als:** alle zes vogels te koop zijn en iedere vogel ergens de handigste is.

## Versie 9: Het allergrootste huis

- **Level 30**, met alles erin.
- Het eindfilmpje, waarin de vogel wéér naar binnen vliegt. 😂
- Alle 30 levels een keer goed doorspelen en de prijzen en moeilijkheid bijstellen.

**Klaar als:** Lucas het hele spel van begin tot eind heeft uitgespeeld.

## Dit moeten we nog kiezen

| Vóór versie | Voor wie | Vraag                                                                             | Voorstel van de Bedenker                                         |
| ----------- | -------- | --------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| 2           | Lucas    | Wat gebeurt er na huis 5, zolang huis 6 er nog niet is?                           | Je mag huis 5 opnieuw spelen en zaadjes sparen                   |
| 2           | Lucas    | Welke lekkere dingen ziet de vogel?                                               | Koekje, appeltaart, zonnebloempitten, kaas en pannenkoek         |
| 3           | Lucas    | Hoeveel kleren mag je tegelijk aan?                                               | Eén ding op je hoofd, één om je nek en één aan je poten          |
| 6           | Lucas    | Je kunt nooit vastlopen, dus waar is lenen voor?                                  | Voor extra kamers en voor spullen in de shop                     |
| 7           | Lucas    | Een klap kost precies 1 leven. Wat doet een helmpje dat "minder" laat voelen dan? | De eerste klap in elk huis doet niks                             |
| 7           | Kees     | Hoe komen we aan plaatjes van iemand met een vliegenmepper?                       | Alleen een arm met een mepper, die uit de rand van de kamer komt |

## Na versie 9

Ideeën voor later, nog niet gepland: voortgang meenemen naar een ander apparaat, en natuurlijk deel 2.
