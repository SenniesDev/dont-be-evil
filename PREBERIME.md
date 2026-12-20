# Don't Be Evil

3D igra v brskalniku, narejena z WebGPU in TypeScriptom na ogrodju predmeta RGTI.

## O igri

Igralec je dinozaver, ki teče po puščavi iz peščenih dun. Po mapi so raztreseni **žetoni**, ki predstavljajo podatke uporabnika. Dino jih mora pobrati, preden poteče čas, pri tem pa se mora izogibati **kaktusom**. Med igro se pojavljajo **motnje**, kot jih poznamo s spleta: piškotki, pogoji uporabe in captcha. Dokler motnja ni zaprta, dino stoji, čas pa teče naprej.

| Izid | Pogoj |
|---|---|
| **zmaga** | pobrani vsi žetoni |
| **poraz** | dotik kaktusa |
| **poraz** | potekel je čas (120 s) |

Po koncu se pokaže končni zaslon z rezultatom in gumbom **Igraj znova**, ki igro ponastavi brez ponovnega nalaganja strani.

### Kontrole

| Tipka | Dejanje |
|---|---|
| **A / D** | zavijanje levo / desno (dino vedno teče naprej) |
| **Shift** | hitrejši tek |
| **Space** | skok |
| **Enter** ali klik | začetek igre v meniju |

## Zagon

```
npm install
npm run dev
```

Nato odpri naslov, ki ga izpiše Vite (običajno `http://localhost:5173`). Potreben je brskalnik s podporo za WebGPU (npr. Chrome ali Edge).

Preverjanje tipov brez zagona: `npm run check`.

## Struktura projekta

```
dont-be-evil/
├── index.html          meni, končni zaslon, pojavna okna, števec žetonov, časovnik
├── style.css           izgled vseh HTML elementov
├── data/               3D modeli in teksture
│   ├── dunes.glb         teren (dune)
│   ├── dino.gltf/.bin    igralec
│   ├── token.gltf/.bin   žeton
│   ├── cactus.gltf/.bin  kaktus
│   ├── little_guy.gltf   iz njega vzamemo kamero in luč
│   └── textures/startScreen.png   ozadje menija
└── src/
    ├── main.ts         nalaganje, zanka igre, povezovanje vsega
    ├── game/           ★ logika igre (glej spodaj)
    ├── components/     komponente ogrodja (Transform, Mesh, Camera ...)
    ├── systems/        sistemi ogrodja (transformacije, bufferji, izris, vhod)
    ├── parsers/        branje glTF datotek
    ├── renderers/      izrisovalnik (UnlitRenderer)
    └── shaders/        WGSL senčilniki
```

Ogrodje deluje po vzorcu **ECS** (Entity–Component–System):
- **entiteta** je prazen objekt (npr. dino, kaktus, kamera),
- **komponenta** so podatki, ki jih entiteta ima (`Transform` = položaj, rotacija, skala; `Mesh` = trikotniki; `Camera` = projekcija),
- **sistem** je koda, ki obdela vse entitete z določeno komponento (npr. `computeTransforms` izračuna matrike vseh `Transform` komponent).

Vsa logika igre je v mapi `src/game/`, ogrodje pa skrbi za nalaganje modelov in izris.

## Kako igra teče

### 1. Nalaganje (enkrat, v `main.ts`)

Vrstni red je pomemben:

```
little_guy.gltf   → kamera in luč (možička in tla odstranimo)
loadTerrain       → dune + mreža trikotnikov za hojo
loadTokens        → žetoni na naključnih mestih
loadCacti         → kaktusi na naključnih mestih
loadPlayer        → dino na začetku (0, 0)
setupCamera       → nastavitev kamere
WebGPU            → adapter, naprava, canvas
createBuffers     → vsa oglišča na grafično kartico
prepareRendering  → priprava cevovoda za izris
```

Vse entitete morajo biti v sceni **pred** `createBuffers`, ker se samo takrat ustvarijo bufferji na GPU. Teren mora biti naložen pred žetoni in kaktusi, ker ti potrebujejo višino tal in naključne točke na terenu.

### 2. Zanka igre (vsako sličico, funkcija `update` v `main.ts`)

```
če igra teče (začeta in ne končana):
    updatePopups(dt)          morda odpri novo okno
    če ni odprtega okna:
        updatePlayer(dt)      premik, skok, gravitacija, rob mape
        updateTokens()        pobiranje žetonov
    updateTimer(dt)           odštevanje časa
    preveri konec:  kaktus → poraz,  čas → poraz,  vsi žetoni → zmaga

updateCamera()                kamera za dinom
animateScene, computeTransforms, computeSkins   sistemi ogrodja
updateBuffers, render         izris
```

`dt` je čas od prejšnje sličice v sekundah. Vsa gibanja so pomnožena z njim, zato igra teče enako hitro ne glede na število sličic na sekundo.

### 3. Stanja igre

```
          Igraj                    kaktus / čas / vsi žetoni
 MENI ───────────→  IGRA  ───────────────────────────────→  KONEC
                     ↑                                        │
                     └──────────── Igraj znova ───────────────┘
```

Stanje določata zastavici `started` (StartScreen.ts) in `gameOver` (EndScreen.ts).

---

## Mapa `src/game/`

| Datoteka | Naloga |
|---|---|
| `loadGlb.ts` | nalaganje 3D modelov v sceno |
| `Terrain.ts` | dune: višina tal, rob mape, naključne točke |
| `Collisions.ts` | geometrijski testi trkov (AABB) |
| `Obstacles.ts` | postavljanje modelov na tla in izračun njihovega AABB |
| `Player.ts` | dino: gibanje, skok, gravitacija |
| `CameraController.ts` | kamera tretje osebe |
| `dataToken.ts` | žetoni: postavitev, pobiranje, števec |
| `Cactus.ts` | kaktusi: postavitev, dotik |
| `Timer.ts` | odštevanje časa |
| `Popups.ts` | motnje: piškotki, pogoji uporabe, captcha |
| `StartScreen.ts` | začetni meni |
| `EndScreen.ts` | končni zaslon in ponovni začetek |

### Odvisnosti med datotekami

Vse datoteke iz mape `game` uvaža `main.ts`. Med seboj pa:

| Datoteka | Uporablja |
|---|---|
| loadGlb.ts | (samo ogrodje: GLTFParser) |
| Terrain.ts | loadGlb |
| Collisions.ts | (nič) |
| Obstacles.ts | loadGlb, Terrain, Collisions |
| Player.ts | loadGlb, Terrain, Collisions, Obstacles, InputSystem |
| CameraController.ts | Terrain, Player |
| dataToken.ts | loadGlb, Terrain, Player, Collisions |
| Cactus.ts | Terrain, Obstacles, Player, Collisions |
| Timer.ts, Popups.ts, StartScreen.ts, EndScreen.ts | (samo HTML) |

Na kratko:
- **Terrain** je osnova: višino tal in rob mape uporabljajo Player, CameraController, dataToken, Cactus (prek Obstacles) in Obstacles.
- **Collisions** je knjižnica testov, ki jo uporabljajo vsi, ki preverjajo trke.
- **Player** daje položaj in škatlo dina kameri, žetonom in kaktusom.
- **loadGlb** nalaga modele za vse ostale.
- Zasloni (Start, End, Popups, Timer) delajo samo s HTML-jem in ne poznajo 3D sveta.

---

### `loadGlb.ts`: nalaganje modelov

| Funkcija | Kaj naredi |
|---|---|
| `loadGlb(path, scene)` | prebere `.gltf` (JSON + `.bin` v isti mapi) ali `.glb` (ena binarna datoteka), z `GLTFParser` iz nje ustvari entitete in jih doda v sceno |
| `loadModel(path, scene)` | pokliče `loadGlb` in poišče **koren** modela (entiteto brez starša); vrne `{ root, entities }` |

Koren potrebujemo, ker se ob spremembi njegovega položaja ali skale premaknejo tudi vsi otroci. Modele iščemo po korenu in ne po imenu, ker imajo dino, žeton in kaktus vsi vozlišče z imenom `"Cube"`.

Uporaba: `loadGlb` v Terrain.ts, `loadModel` v Player.ts, dataToken.ts in Obstacles.ts.

---

### `Terrain.ts`: dune

Ob nalaganju naloži `dunes.glb`, ga pomanjša (skala 0.01) in vse trikotnike peska in skal pretvori v **svetovne koordinate** (oglišča × `worldMatrix`). Drevesa izpusti, da dino ne hodi po krošnjah.

| Funkcija | Kaj vrne |
|---|---|
| `loadTerrain(scene)` | naloži dune, zgradi seznam trikotnikov in mrežo |
| `getGroundHeight(x, z)` | višina terena v točki (0, če tam ni terena) |
| `isOnTerrain(x, z)` | ali je pod točko kakšen trikotnik |
| `randomSpawnPoint(margin, minDist)` | naključna točka na terenu, dovolj daleč od roba in začetka, ali `null` |
| `FLOATS_PER_VERTEX` | 14 = število števil na oglišče (pozicija 3, normala 3, UV 2, tangenta 3, barva 3) |

**Detekcija v dveh fazah:**

1. **Groba faza, enakomerna mreža.** Mapa je razdeljena na celice velikosti `CELL_SIZE` (10 enot). Vsak trikotnik je zapisan v vse celice, ki jih prekriva njegov 2D AABB. Za točko (x, z) z deljenjem in `floor` v O(1) najdemo celico in dobimo le nekaj trikotnikov namesto vseh.
2. **Fina faza, baricentrične koordinate.** Točko izrazimo kot `P = w1·A + w2·B + w3·C`. Če so vse uteži ≥ 0, je točka v trikotniku. Z istimi utežmi interpoliramo višino: `y = w1·A.y + w2·B.y + w3·C.y`.

V teoriji je to **navpični žarek proti trikotni mreži**. Ker je žarek navpičen, se problem poenostavi na 2D test točke v trikotniku v ravnini XZ.

**Naključno postavljanje** (`randomSpawnPoint`) deluje z **zavračanjem** (rejection sampling): izbere naključno točko v pravokotniku okoli dun in jo zavrne, če ni na terenu ali je preblizu začetka. Ponavlja do 1000-krat.

---

### `Collisions.ts`: testi trkov

Vsebuje samo geometrijo, ne pozna ne dina ne modelov.

| Kaj | Pomen |
|---|---|
| `AABB` | škatla, poravnana z osmi, podana z `min` in `max` |
| `aabbVsAabb(a, b)` | ali se škatli prekrivata |
| `pushOutXZ(a, b)` | za koliko premakniti `a` vodoravno, da ne bo več v `b` |

**`aabbVsAabb`:** škatli se sekata, ko se prekrivata na **vseh treh oseh**: `a.min ≤ b.max` in `a.max ≥ b.min` za X, Y in Z. To je najpreprostejši primer **izreka o ločevalni osi (SAT)**. Ker test vključuje Y, lahko kaktus preskočiš.

**`pushOutXZ`:** izračuna globino prekrivanja na obeh straneh osi X in Z in vrne premik po osi z najmanjšim prekrivanjem (**minimalni translacijski vektor**). Odriva samo vodoravno, višino ureja Player.ts.

Vsi trki v igri uporabljajo isti test `aabbVsAabb`. Razlika je le v odzivu:

| Trk | Odziv |
|---|---|
| dino ↔ kaktus | dogodkovni: konec igre |
| dino ↔ žeton | dogodkovni: žeton se pobere |
| dino ↔ ovira | fizikalni: odriv s `pushOutXZ` |

---

### `Obstacles.ts`: postavljanje modelov

| Funkcija | Kaj naredi |
|---|---|
| `placeModel(scene, path, x, z, scale)` | naloži model, nastavi skalo in položaj, ga dvigne tako, da je **dno na pesku**, in vrne njegov AABB v svetovnih koordinatah |
| `loadObstacle(...)` | `placeModel` + shrani AABB v seznam ovir |
| `getObstacles()` | seznam AABB vseh ovir |
| `computeAABB(entities)` | (interna) gre čez vsa oglišča modela, jih pretvori v svet z `worldMatrix` in vzame najmanjše in največje x, y, z |

AABB se izračuna samo **enkrat**, ker se postavljeni modeli ne premikajo.

`placeModel` uporablja Cactus.ts. `loadObstacle` trenutno ne kliče nihče, zato je seznam ovir prazen. Pripravljen je za dodajanje ovir, ob katere se dino odrine.

---

### `Player.ts`: dino

| Konstanta | Pomen |
|---|---|
| `WALK_SPEED`, `RUN_SPEED` | hitrost teka brez in s Shiftom |
| `TURN_SPEED` | hitrost zavijanja (radiani na sekundo) |
| `JUMP_SPEED`, `GRAVITY` | začetna hitrost skoka in pospešek navzdol |
| `PLAYER_RADIUS`, `PLAYER_HEIGHT` | velikost škatle dina |
| `MAX_SLOPE_DEG`, `PROBE` | največji naklon in razdalja merjenja (preverjanje strmine je trenutno zakomentirano) |

**`updatePlayer(dt)`** vsako sličico:

1. **Zavijanje:** A/D spreminjata kot `yaw`.
2. **Premik naprej:** smer je `(sin yaw, 0, cos yaw)`, korak je `hitrost · dt`.
3. **Rob mape:** z `isOnTerrain` preveri novo točko, posebej po X in posebej po Z. Če os ni veljavna, se premik po njej prekliče, zato dino ob robu **drsi** namesto da bi se zataknil. To je detekcija **a priori** (pred premikom).
4. **Ovire:** po premiku preveri AABB proti vsaki oviri in ga odrine s `pushOutXZ`. To je detekcija **a posteriori** (po premiku).
5. **Skok in gravitacija:** Space nastavi hitrost navzgor. V zraku se hitrost vsako sličico zmanjša za `GRAVITY · dt` (**Eulerjeva integracija**). Ko dino pade do tal, pristane.
6. **Hoja po dunah:** na tleh je višina dina vedno enaka `getGroundHeight` pod njim.
7. **Rotacija modela:** kvaternion okoli osi Y za kot `yaw − π/2` (model je v Blenderju obrnjen bočno).

| Funkcija | Vrne |
|---|---|
| `getPlayerPosition()` | položaj (v nogah) |
| `getPlayerYaw()` | smer pogleda |
| `getPlayerAABB()` | škatla `±PLAYER_RADIUS` vodoravno, od nog do `PLAYER_HEIGHT` navpično |
| `resetPlayer()` | nazaj na (0, 0), obrnjen naprej |

Pri terenu je dino obravnavan kot **točka** (središče), pri ostalih trkih pa kot **škatla**.

---

### `CameraController.ts`: kamera tretje osebe

`setupCamera` poišče entiteto s komponento `Camera`, nastavi način `LookAt` (kamera je podana s položajem, tarčo in smerjo "gor"), zorni kot 75° in vidno razdaljo 1000.

`updateCamera` vsako sličico (vedno **po** `updatePlayer`):
1. iz `yaw` dina izračuna smer naprej,
2. tarča je dino + `CHEST_HEIGHT`,
3. kamero postavi na kroglo okoli tarče (**sferične koordinate**): `cos(pitch) · razdalja` nazaj in `sin(pitch) · razdalja` gor,
4. če bi bila kamera pod peskom, jo dvigne nad `getGroundHeight + MIN_ABOVE_GROUND`,
5. zapiše `location` in `target`; ogrodje iz njiju z `mat4.lookAt` sestavi **matriko pogleda**.

---

### `dataToken.ts`: žetoni

| Konstanta | Pomen |
|---|---|
| `NUM_TOKENS` | koliko žetonov postavi |
| `TOKEN_SCALE` | velikost kocke (model je ±1, po skaliranju ±`TOKEN_SCALE`) |
| `FLOATING` | višina lebdenja nad peskom |
| `MAP_MARGIN`, `MIN_DIST_PALYER` | odmik od roba in od začetka |

- **`loadTokens`**: z `randomSpawnPoint` poišče položaje, na višini `getGroundHeight + FLOATING` postavi modele in jih shrani v dva seznama: `tokens` (še nepobrani) in `allTokens` (vsi, za ponovno igro).
- **`updateTokens`**: za vsak žeton sestavi AABB (središče ± `TOKEN_HALF`) in ga preveri proti škatli dina. Ob zadetku žeton odstrani iz scene (`removeEntity`) in iz seznama (`splice`) ter poveča števec. Zanka gre **od konca proti začetku**, da brisanje ne preskoči elementa.
- **`resetTokens`**: pobrane žetone vrne v sceno (`addEntity`), števec postavi na 0.
- **`allTokensCollected`, `getCollected`, `getTotal`**: podatki za main.ts (zmaga in rezultat).

Ker se žetoni ne vrtijo, se AABB natančno ujema s kocko.

---

### `Cactus.ts`: kaktusi

| Konstanta | Pomen |
|---|---|
| `NUM_CAC` | koliko kaktusov postavi |
| `CACTUS_SCALE` | velikost modela |
| `MIN_DIST_START` | prazen krog okoli začetka |
| `HITBOX_SHRINK` | za koliko zožimo škatlo trka |

- **`loadCacti`**: z `randomSpawnPoint` in `placeModel` postavi kaktuse in shrani njihove AABB, zožene s `shrink`.
- **`touchingCactus`**: ali se škatla dina prekriva s katerokoli škatlo kaktusa.
- **`shrink`**: škatlo zoži po X in Z (Y ostane), ker je AABB zaradi rok kaktusa večji od vidne oblike. Prizanesljiv hitbox pomeni, da igralec ne izgubi, če se kaktusa "očitno ni dotaknil".

---

### `Timer.ts`: čas

- `TIME_LIMIT` = 120 s.
- `updateTimer(dt)` odšteva čas in izpisuje `mm:ss` v `#timer`. Ko pride do 0, nastavi `timeUp`.
- `isTimeUp()` za main.ts, `resetTimer()` za novo igro.

---

### `Popups.ts`: motnje

Prvo okno se pojavi po `FIRST_DELAY` (15 s), nato naključno vsakih `MIN_DELAY` do `MAX_DELAY` (20–40 s). Med odprtim oknom main.ts ne kliče `updatePlayer` in `updateTokens`, čas pa teče.

| Okno | Kako ga zapreš |
|---|---|
| **piškotki** | samo "Sprejmi vse"; "Zavrni" izpiše, da zavrnitev ni na voljo |
| **pogoji uporabe** | odkljukaj potrditveno polje, nato "Sprejmi" |
| **captcha** | prepiši naključno 5-mestno kodo |

Okno je HTML, vstavljen v `#popup`. Ob odprtju se sprosti zaklep miške, da lahko klikaš, ob zaprtju se ponovno zaklene.

---

### `StartScreen.ts` in `EndScreen.ts`: zasloni

**StartScreen:** ko je vse naloženo, omogoči gumb "Igraj" (prej piše "Nalaganje…"). Klik ali Enter skrije meni in nastavi `started = true`.

**EndScreen:**
- `showEndScreen(won, message)`: nastavi `gameOver = true`, izpiše naslov in sporočilo, s CSS razredom `won` obarva naslov (zelen ali rdeč) in prikaže zaslon.
- `setupEndScreen(canvas, onRestart)`: ob kliku na "Igraj znova" skrije zaslon, pokliče `onRestart` (main.ts mu poda funkcijo, ki ponastavi dina, žetone, čas in okna) in nastavi `gameOver = false`.

EndScreen sam ne ve, kaj je treba ponastaviti. To mu pove main.ts prek **callbacka**, zato ni odvisen od ostalih datotek.

---

## Pregled detekcije trkov

| Kaj | Oblika | Test | Groba faza | Odziv |
|---|---|---|---|---|
| dino ↔ teren (višina) | točka ↔ trikotniki | baricentrične koordinate | mreža celic | dino stoji na višini tal |
| dino ↔ rob mape | točka ↔ trikotniki | baricentrične koordinate | mreža celic | korak se prekliče (a priori), drsenje |
| kamera ↔ teren | točka ↔ trikotniki | baricentrične koordinate | mreža celic | kamera se dvigne |
| dino ↔ kaktus | AABB ↔ AABB | SAT na 3 oseh | brez (vsi) | konec igre |
| dino ↔ žeton | AABB ↔ AABB | SAT na 3 oseh | brez (vsi) | pobiranje |
| dino ↔ ovira | AABB ↔ AABB | SAT + MTV | brez (vsi) | odriv (a posteriori) |

Trki se preverjajo **diskretno**, enkrat na sličico po premiku. Korak dina na sličico je manjši od širine škatel, zato ne pride do tuneliranja. Grobe faze za kaktuse in žetone ni, ker jih je malo in je preverjanje vseh dovolj hitro.

## Kje kaj spremeniš

| Želim spremeniti | Datoteka | Kaj |
|---|---|---|
| hitrost, skok, gravitacijo | Player.ts | `WALK_SPEED`, `RUN_SPEED`, `JUMP_SPEED`, `GRAVITY` |
| hitrost zavijanja | Player.ts | `TURN_SPEED` |
| število žetonov | dataToken.ts | `NUM_TOKENS` |
| število kaktusov | Cactus.ts | `NUM_CAC` |
| strogost dotika kaktusa | Cactus.ts | `HITBOX_SHRINK` |
| časovno omejitev | Timer.ts | `TIME_LIMIT` |
| pogostost motenj | Popups.ts | `FIRST_DELAY`, `MIN_DELAY`, `MAX_DELAY` |
| oddaljenost in zorni kot kamere | CameraController.ts | `CAM_DISTANCE`, `CHEST_HEIGHT`, `pitch`, `fovy` |
| velikost celic mreže | Terrain.ts | `CELL_SIZE` |
| besedila ob koncu igre | main.ts | sporočila v `showEndScreen(...)` |
| izgled menijev in oken | style.css | |

## Spremembe v ogrodju

Za delovanje igre so bile spremenjene nekatere datoteke ogrodja izven mape `game`. Podroben opis je v `opisOkvirja.md`, na kratko:

- **GLTFParser**: branje barv oglišč (`COLOR_0`), oglišče ima zato 14 števil namesto 11,
- **UnlitRenderer** in **Unlit.wgsl**: korak oglišča 56 bajtov, barva oglišča v senčilniku,
- **BufferInitSystem** in **BufferUpdateSystem**: velikost bufferja zaokrožena na večkratnik 4 bajtov (zahteva WebGPU),
- **systems/InputSystem.ts** (nov): stanje tipk (`isKeyDown`) in premik miške.

## Znane omejitve

- Dino je pri terenu točka, zato lahko telo za polmer moli čez rob mape.
- Kamera preverja teren le v svoji točki, zato jo lahko visoka sipina med kamero in dinom zakrije.
- Dino ne more stati na ovirah, ker je odriv samo vodoraven.
- Žetoni in kaktusi ob ponovni igri ostanejo na istih mestih.
- Kaktusi nimajo minimalnega razmika med seboj in od žetonov, zato lahko kaktus stoji na žetonu.
