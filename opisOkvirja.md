# Opis kode: igra "Don't Be Evil" (TypeScript + WebGPU)

## Kako je ogrodje zasnovano (ECS)
Ogrodje uporablja vzorec **Entity–Component–System**:
- **Entiteta** (`Entity`) je "prazen" predmet v igri: dino, kamera, dune, žeton, kaktus ...
- **Komponente** dajejo entiteti lastnosti: položaj (`Transform`), model (`Mesh`), kamero (`Camera`), animacijo ...
- **Sistemi** so funkcije, ki se vsako sličico sprehodijo čez vse entitete in nekaj naredijo: izračunajo položaje, animirajo, narišejo.
- **Scena** (`Scene`) je seznam vseh entitet.

Vsa **logika igre** (igralec, dune, žetoni, kaktusi, trki, meniji) je v mapi **`src/game/`**. Ogrodje (`components/`, `systems/`, `parsers/`, `renderers/`, `shaders/`) skrbi za nalaganje modelov in risanje.

---

## Korenska mapa (`dont-be-evil/`)
| Datoteka/mapa | Kaj je |
|---|---|
| `index.html` | Spletna stran z `<canvas>`, na katerega se riše igra. Vsebuje HUD (FPS, žetoni, čas), začetni meni, končni zaslon in prazen `<div id="popup">` za okna med igro. Naloži `style.css` in `src/main.ts`. |
| `style.css` | Ves CSS: HUD, začetni meni s sliko v ozadju, končni zaslon, okna (piškotki, pogoji, captcha). |
| `package.json` | Seznam knjižnic (`gl-matrix`, `vite`, `typescript`) in ukazi, npr. `npm run dev` za zagon. |
| `tsconfig.json` | Nastavitve TypeScripta. **`"lib": ["DOM"]`**: novejše funkcije (`padStart`, `includes`) niso na voljo; namesto njih uporabljamo starejše (`indexOf`) ali to vrstico razširimo na `["DOM", "ESNext"]`. |
| `data/` | Modeli in slike (glej spodaj). |
| `TODO.txt` | Seznam nalog. |
| `node_modules/` | Nameščene knjižnice. Ne spreminjaš. |

### `data/`: modeli
| Datoteka | Za kaj |
|---|---|
| `little_guy.gltf` + `.bin` | Iz nje vzamemo **kamero in luč**. Možička (`Okostje`) in stara tla (`Ravnina.004`) v `main.ts` odstranimo. |
| `dunes.glb` | Teren (puščava z dunami in skalami). |
| `dino.gltf` + `dino.bin` | Igralec. Nima animacij. |
| `token.gltf` + `token.bin` | Žeton (kocka). |
| `cactus.gltf` + `cactus.bin` | Kaktus. |
| `textures/startScreen.png` | Slika v ozadju začetnega menija. |
| `man.glb`, `token.glb`, `demo_scene.*` | Se ne uporabljajo več. |

Pri `.gltf` mora `"uri"` v razdelku `"buffers"` kazati na pravo `.bin` datoteko (Blender zapiše ime ob izvozu, npr. `Untitled.bin`).

---

## `src/`: vsa koda

### Glavne datoteke
| Datoteka | Kaj dela |
|---|---|
| **`main.ts`** ⭐ | **Vstopna točka.** Naloži sceno in svet (`loadTerrain`, `loadTokens`, `loadCacti`, `loadPlayer`, `setupCamera`), inicializira WebGPU, ustvari medpomnilnike in požene zanko `update()`. Odloča o koncu igre (zmaga/poraz). |
| `Entity.ts` | Razred `Entity`: `addComponent`, `getComponent`, `removeComponent` in `parent` (za hierarhijo, npr. kosti). |
| `Scene.ts` | Razred `Scene`: `addEntity`, `removeEntity`, `getEntityByName(...)`, `getEntitiesByComponent(Camera)`. |
| `Component.ts` | Prazen vmesnik, ki ga implementirajo vse komponente. |
| `RenderState.ts` | Hrani vse za risanje: GPU napravo, canvas, globinsko teksturo in teksture materialov. |
| `Utils.ts` | Pomožne funkcije: `createTempTexture` (tekstura z 1 pikslom) in tipi. |

### `src/game/`: logika igre (napisali smo jo mi)
| Datoteka | Kaj dela | Pomembne funkcije |
|---|---|---|
| **`loadGlb.ts`** | Naloži `.glb` (`setBinary`) ali `.gltf` (`setJson` + mapa za `.bin`) in entitete doda v sceno. **Vrne** naložene entitete. | `loadGlb(path, scene)` |
| **`Terrain.ts`** ⭐ | Dune: nalaganje, pomanjšanje (0.01), seznam trikotnikov v svetovnih koordinatah in **mreža za grobo detekcijo**. | `loadTerrain`, `getGroundHeight(x, z)`, `isOnTerrain(x, z)`, `randomPointOnMap(margin)` |
| **`Player.ts`** ⭐ | Dino: nalaganje, samodejni tek naprej, zavijanje z A/D, Shift za hitreje, Space za skok, gravitacija, rob mape, prestrme dune, odriv od ovir, kapsula in AABB za trke. | `loadPlayer`, `updatePlayer(dt)`, `getPlayerPosition`, `getPlayerYaw`, `getPlayerCapsule`, `getPlayerAABB`, `resetPlayer` |
| **`CameraController.ts`** | Kamera iz tretje osebe na krogli okoli dina; miška gor/dol spreminja kot (pitch); kamera ne gre pod pesek. | `setupCamera`, `updateCamera` |
| **`Collisions.ts`** ⭐ | Geometrija trkov: krogla, kapsula, AABB. | `sphereVsCapsule`, `aabbVsAabb`, `pushOutXZ` |
| **`Obstacles.ts`** | Postavi model na pesek in iz njegovih oglišč izračuna AABB. Hrani seznam ovir (odriv). | `placeModel` (uporabljajo tudi kaktusi), `loadObstacle`, `getObstacles` |
| **`dataToken.ts`** | Žetoni: naključna mesta po vsej mapi, pobiranje (krogla proti kapsuli), števec v HUD-u, ponastavitev. | `loadTokens`, `updateTokens`, `getTokens`, `getCollected`, `getTotal`, `allTokensCollected`, `resetTokens` |
| **`Cactus.ts`** | Kaktusi: naključna mesta (izogibajo se žetonom), zmanjšan AABB (hitbox), zaznava dotika. | `loadCacti`, `touchingCactus` |
| **`Timer.ts`** | Odštevalnik (120 s), zadnjih 10 s rdeče. | `updateTimer`, `stopTimer`, `isTimeUp`, `getRemainningTime`, `resetTimer` |
| **`FpsCounter.ts`** | FPS v levem zgornjem kotu (osveži 2× na sekundo). | `updateFps` |
| **`StartScreen.ts`** | Začetni meni; gumb "Igraj" (ali Enter) začne igro in zaklene miško. | `setupStartScreen`, `isGameStarted` |
| **`EndScreen.ts`** | Zaslon zmage/poraza in gumb "Igraj znova" (ponovni začetek brez ponovnega nalaganja strani). | `showEndScreen`, `setupEndScreen`, `isGameOver` |
| **`Popups.ts`** | Okna med igro vsakih 20–40 s: piškotki, pogoji uporabe, captcha. Dino med oknom stoji, ura teče. | `setupPopups`, `updatePopups`, `isPopupOpen`, `resetPopups` |

### `src/components/`: lastnosti entitet
| Datoteka | Kaj hrani |
|---|---|
| **`Transform.ts`** ⭐ | Položaj (`location`), rotacijo (`rotation`), velikost (`scale`), pri kameri `target` in `up`. **Vrednost vedno nastavi v celoti** (`t.location = vec3.fromValues(...)`), sicer se sprememba ne upošteva. Getter `location` vrne original, ne kopije, zato ga ne spreminjaj neposredno. |
| `Camera.ts` | Perspektiva kamere: vidni kot `fovy`, razmerje `aspect`, `near`/`far`. |
| `Mesh.ts` | 3D model, sestavljen iz primitivov. |
| `KeyframeAnimation.ts` | Animacije iz Blenderja. |
| `ProceduralAnimation.ts` | Animacije, napisane s kodo. |
| `Skin.ts` | Okostje: katere kosti premikajo model. |
| `Light.ts` | Luč (naloži se, a je trenutni renderer ne uporablja). |

### `src/data/`
| Datoteka | Kaj je |
|---|---|
| `Primitive.ts` | Oglišča, indeksi in material. **Oglišče ima 14 števil**: položaj (3), normala (3), UV (2), tangenta (3), barva (3). |
| `Material.ts` | `BasicMaterial`: tekstura in barva. |

### `src/parsers/`
| Datoteka | Kaj dela |
|---|---|
| `GLTFParser.ts` | Prebere `.gltf`/`.glb` in ustvari `Scene`. **Spremenjeno:** bere tudi barve oglišč (`COLOR_0`); brez njih je barva bela (1, 1, 1). |
| `GLTFData.ts` | TypeScript tipi za glTF format. |

### `src/systems/`
| Datoteka | Kdaj | Kaj dela |
|---|---|---|
| **`InputSystem.ts`** ⭐ | ves čas | **Dodali smo jo mi.** Tipke (`isKeyDown("KeyA")`) in premik miške pri zaklenjeni miški (`consumeMouseDX`, `consumeMouseDY`). |
| `BufferInitSystem.ts` | ob zagonu | Ustvari GPU medpomnilnike (`createBuffers`). **Spremenjeno:** velikost index bufferja zaokroži na večkratnik 4 bajtov. |
| `PrepareRenderSystem.ts` | ob zagonu | Pripravi teksture in renderer. |
| `AnimationSystem.ts` | vsako sličico | Posodobi animacije. |
| `TransformSystem.ts` | vsako sličico | Izračuna svetovno matriko (world matrix) vsake entitete. |
| `SkinningSystem.ts` | vsako sličico | Matrike kosti. |
| `BufferUpdateSystem.ts` | vsako sličico | Pošlje nove podatke na GPU. **Spremenjeno:** liho število 16-bitnih indeksov dopolni z eno ničlo (WebGPU zahteva večkratnik 4 bajtov; `dunes.glb` ima 3465 indeksov). |
| `RenderSystem.ts` | vsako sličico | Nariše sceno. Barva ozadja je `clearValue`. |

### `src/renderers/` in `src/shaders/`
| Datoteka | Kaj dela |
|---|---|
| `renderers/UnlitRenderer.ts` | WebGPU cevovod. **Spremenjeno:** `arrayStride` 56 (14 × 4 bajte) in nov atribut barve na `shaderLocation: 6`, `offset: 44`. |
| `shaders/Unlit.wgsl` | **Spremenjeno:** barvo oglišča (`@location(6) color`) poda fragment shaderju, ki jo pretvori iz linearne v zaslonsko (`pow(color, 1/2.2)`) in pomnoži s teksturo. |

---

## Kaj se zgodi, ko zaženeš igro (`main.ts`)
**Ob zagonu (enkrat):**
1. Naloži `data/little_guy.gltf` (kamera, luč) in odstrani možička ter stara tla.
2. `loadTerrain` → dune + mreža trikotnikov.
3. `loadTokens` → 16 žetonov po vsej mapi.
4. `loadCacti` → 60 kaktusov (izogibajo se začetku in žetonom).
5. `loadPlayer` → dino na začetku; `setupCamera`.
6. WebGPU, `createBuffers`, `prepareRendering`. **Vse entitete morajo biti v sceni pred tem korakom!**
7. `setupStartScreen`, `setupPopups`, `setupEndScreen` (enkrat, ne v `update`!).

**Vsako sličico (`update()`):**
1. `dt` in `updateFps`.
2. Če je igra začeta in ni končana:
   - `updatePopups` (morda odpre okno);
   - če okno ni odprto: `updatePlayer` (gibanje, trki z dunami in ovirami) in `updateTokens` (pobiranje);
   - `updateTimer` (teče vedno, tudi med oknom);
   - preverjanje konca: **kaktus** → poraz, **čas** → poraz, **vsi žetoni** → zmaga.
3. `updateCamera`.
4. `animateScene` → `computeTransforms` → `computeSkins` → `updateBuffers` → `render`.
5. `requestAnimationFrame(update)`.

---

## Trki (povezava s teorijo "Detekcija trkov")
| Kje | Metoda | Odziv |
|---|---|---|
| Dune (`Terrain.ts`) | **groba detekcija: navadna mreža** (celice 10 × 10, trikotnik v vseh celicah, ki jih prekriva njegov AABB) + **fina: točka v trikotniku** z baricentričnimi koordinatami (navpični žarek) | višina tal, rob mape |
| Rob mape (`Player.ts`) | `isOnTerrain` pred premikom, X in Z posebej | zavrnitev koraka, drsenje ob robu |
| Strmina (`Player.ts`) | naklon = dvig / razdalja, primerjava s `tan(35°)` | zavrnitev koraka navzgor |
| Kamera (`CameraController.ts`) | `getGroundHeight` pod kamero | kamera vsaj 0,5 nad peskom |
| Žetoni (`dataToken.ts`) | **krogla proti kapsuli**, s **kvadratom razdalje** | dogodek: pobiranje |
| Ovire (`Player.ts` + `Obstacles.ts`) | **AABB proti AABB** | **razmik** po osi z najmanjšim prekrivanjem (`pushOutXZ`) |
| Kaktusi (`Cactus.ts`) | **AABB proti AABB** (zmanjšan hitbox) | dogodek: konec igre |

Vse preverjamo **diskretno po premiku** (preverjanje prekrivanj). Tunneling ni problem, ker je premik na sličico (~0,6 enote pri teku) manjši od najmanjšega trkalnika.

---

## Kje kaj spremeniš (hitri pregled)
| Želiš ... | Datoteka | Kje |
|---|---|---|
| hitrost, zavijanje, skok, gravitacijo | `game/Player.ts` | `WALK_SPEED`, `RUN_SPEED`, `TURN_SPEED`, `JUMP_SPEED`, `GRAVITY` |
| najbolj strmo pobočje | `game/Player.ts` | `MAX_SLOPE_DEG` |
| velikost trkalnika dina | `game/Player.ts` | `PLAYER_RADIUS`, `PLAYER_HEIGHT` |
| razdaljo, kot in občutljivost kamere | `game/CameraController.ts` | `CAM_DISTANCE`, `MIN_PITCH`, `MAX_PITCH`, `MOUSE_SENSITIVITY`, `fovy` |
| število in razporeditev žetonov | `game/dataToken.ts` | `NUM_TOKENS`, `MIN_DIST_TOKENS`, `MAP_MARGIN` |
| število, model in hitbox kaktusov | `game/Cactus.ts` | `NUM_CAC`, `CACTUS_MODEL`, `CACTUS_SCALE`, `HITBOX_SHRINK` |
| novo oviro (npr. računalnik) | `main.ts` | `await loadObstacle(scene, "data/....gltf", x, z, skala);` |
| čas igre | `game/Timer.ts` | `TIME_LIMIT` |
| pogostost oken med igro | `game/Popups.ts` | `FIRST_DELAY`, `MIN_DELAY`, `MAX_DELAY` |
| besedilo zmage/poraza | `main.ts` | klici `showEndScreen(...)` |
| velikost celic mreže terena | `game/Terrain.ts` | `CELL_SIZE` |
| izgled menijev in HUD-a | `style.css` | |
| barvo ozadja | `systems/RenderSystem.ts` | `clearValue` |

---

## Spremembe, ki smo jih naredili
- **Ogrodje:**
  - `BufferInitSystem.ts` + `BufferUpdateSystem.ts`: popravek za liho število indeksov (WebGPU, večkratnik 4 bajtov);
  - `GLTFParser.ts` + `UnlitRenderer.ts` + `Unlit.wgsl`: barve oglišč (`COLOR_0`), 14 števil na oglišče;
  - nova `systems/InputSystem.ts` (tipke in miška).
- **Igra (`src/game/`):** vse datoteke v tabeli zgoraj.
- **`main.ts`** razdeljen na module v `src/game/`; ostal je le vrstni red nalaganja in glavna zanka.
- **Igralec** je dino (`dino.gltf`) namesto `man.glb`; animacij ni več.
- **CSS** prestavljen iz `index.html` v `style.css`.
- Odstranjena stara tla (`Ravnina.004`) in testna kocka na sredini.
