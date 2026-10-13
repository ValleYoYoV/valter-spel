# 🥊 Skolfighten — Rektorns sista varning

Ett 2D retro-fightingspel i pixelgrafik. Du skapar din egen elev och slåss dig
genom fyra rum på skolan. Allt körs i webbläsaren, utan beroenden och utan
bildfiler — varenda pixel ritas av koden.

---

## Spela

Öppna `index.html`. Det fungerar direkt från hårddisken.

| Vad | Tangent |
|-----|---------|
| Gå | ← → |
| Hoppa | W · ↑ · Mellanslag |
| Slag | A eller J |
| Spark | S eller K |
| Blocka | D eller L (håll inne) |
| Välj / starta | Enter |
| Paus | P |
| Ljud av/på | M |

Slaget är snabbt men svagt, sparken är långsam men slår hårt och knuffar undan.
Blockar du mot rätt håll tar du bara en femtedel av skadan.

---

## Nivåerna

| # | Rum | Fiender |
|---|-----|---------|
| 1 | Matsalen | Mattanterna — slår med soppslev och kastar köttbullar |
| 2 | Korridoren / Flexen | Korridorvakterna — snabba, tacklar tvärs över rummet |
| 3 | Slöjdsalen | Syslöjdslärarna med saxar och trådrullar, sedan **Robban** med träplankan |
| 4 | Rektorsexpeditionen | **Rektorn** — tre faser, pappersvarningar och markvågor |

Du går upp i nivå av att slåss (mer max-HP och mer skada), och får +15 max-HP
efter varje avklarad nivå. Dör du börjar bara nivån om — nivån och poängen
behåller du.

---

## Filer

```
skolfighten/
├── index.html          ← sidan och karaktärsskaparen
├── style.css           ← arkadramen, CRT-effekten, skaparens utseende
├── js/
│   ├── sprites.js      ← kropparna: varje figur byggs av fyrkanter
│   ├── backgrounds.js  ← de fyra rummen
│   ├── sound.js        ← alla ljud synthas med Web Audio API
│   ├── fighters.js     ← stridsmotorn: attacker, projektiler, fiendernas hjärnor, vågor
│   ├── levels.js       ← fiendernas siffror och nivåernas innehåll
│   └── main.js         ← tangenter, ritning, HUD, skärmar, skaparen
└── test/               ← se nedan
```

`fighters.js` rör aldrig DOM. Det är med flit: hela striden kan då köras i
Node, vilket testerna utnyttjar.

### Ändra balansen

Allt som styr svårigheten står på ett ställe:

- **Fienderna** — `ENEMIES` högst upp i `js/levels.js`: `hp`, `speed` och
  `brain` (`reach` = hur nära de vill stå, `aggr` = hur ofta de slår,
  `guard` = hur ofta de gardar, `rangedChance` = hur ofta de kastar).
- **Attackerna** — `ATK` högst upp i `js/fighters.js`: `dmg`, `kb`
  (knuff), `stun`, och `startup`/`active`/`recover` i sekunder.
- **Nivåerna** — `LEVELS` i `js/levels.js`: `waves` är en lista av vågor,
  varje våg en lista med fiendenycklar.

Två mekaniker finns för att det ska kännas rättvist åt båda håll: bossarna har
**hyper armor** i sina tunga attacker (de tar skada men kan inte avbrytas, så
man måste blocka eller backa i stället för att mata slag), och efter fyra träffar
i rad **knuffas en fiende loss** så ingen kan hållas fast i all evighet.

---

## Testerna

Spelet går att testa helt utan webbläsare.

```bash
node test/sim.js     # botspelar igenom spelet och mäter svårigheten
node test/boot.js    # startar main.js i en DOM-attrapp och ritar varje bildruta
node test/shot.js    # skriver PNG-skärmbilder av alla fyra rummen + ett posblad
```

- **`sim.js`** kör stridsmotorn direkt och spelar igenom alla fyra nivåerna med
  botar av olika skicklighet, sex försök per nivå. Den skriver ut hur ofta en
  spelare dör och på vilken nivå — det är så balansen kontrolleras.
- **`boot.js`** bygger en tillräckligt stor DOM-attrapp för att `main.js` ska
  starta på riktigt, klickar igenom karaktärsskaparen och spelar sedan igenom
  spelet med riktiga tangenttryck. Fångar allt som kastar fel i HUD:en,
  dialogrutan eller skärmarna.
- **`shot.js`** använder `raster.js`, en liten mjukvaru-rasterizer som klarar
  just den del av canvas-API:t som ritkoden använder, och skriver riktiga
  PNG-filer. Så kan pixelgrafiken granskas utan att öppna en webbläsare.
  Texten hoppas över — den syns bara på riktigt.

```bash
node test/shot.js nagon/mapp     # lägg bilderna någon annanstans
```
