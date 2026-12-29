# AGENTS.md

Орієнтир по проєкту для ШІ-агентів і розробників: що де лежить і як із цим працювати.

## Що це

«Небесний Шторм» — браузерний вертикальний скрол-шутер із роглайк-перками на Three.js. Чистий JavaScript (ES-модулі), без збирання. Усі ресурси (моделі, ландшафт, текстури, звук, музика) генеруються процедурно — у репозиторії немає жодного файлу з графікою чи аудіо.

Гра опублікована на GitHub Pages з гілки `main`: <https://kodrilo.github.io/fly-strike/>. Кожен пуш у `main` оновлює сторінку.

## Команди

```bash
npm install        # лише для лінтера; самій грі залежності не потрібні
npm start          # локальний сервер: http://localhost:8000
npm run lint       # ESLint
npm test           # тести чистої логіки (node --test)
npm run smoke      # димовий тест у headless Chrome: боси, перки, зброя, кінець гри
```

Через `file://` гра не запуститься: модулі та import map потребують HTTP. Кроку збирання немає — після зміни файлу достатньо оновити сторінку. Перед комітом мають проходити `npm run lint`, `npm test` і `npm run smoke` (останній потребує Chrome або Chromium; шлях можна задати змінною `CHROME`).

Режим налагодження: додайте `?debug` до адреси — з'явиться лічильник FPS і об'єкт `window.__game` (стан, гравець, функції появи ворогів і босів) для експериментів із консолі.

## Дерево файлів

```
.
├── index.html            розмітка, усі стилі, import map, підключення src/main.js
├── src/
│   ├── main.js           точка входу: керування, головний цикл, режим ?debug
│   ├── core.js           рендерер, сцена, камера, розміри поля, дрібні утиліти
│   ├── state.js          стан сесії S, гравець P, масиви об'єктів, формули складності
│   ├── balance.js        чисті формули та константи балансу (без DOM і Three.js)
│   ├── config.js         типові налаштування та перевірка збережених (чистий модуль)
│   ├── runs.js           статистика забігів: перевірка записів, підсумки, сортування (чистий модуль)
│   ├── db.js             збереження забігів в IndexedDB
│   ├── runsui.js         екран «ЗАБІГИ»: підсумки та список забігів
│   ├── version.js        версія гри (пишеться в записи забігів, гравцеві не показується)
│   ├── fx.js             частинки, кільця, вибухи, пули об'єктів
│   ├── hud.js            HUD: рахунок, смуги, повідомлення, спалах екрана
│   ├── enemies.js        типи ворогів, хвилі, елітні, поведінка
│   ├── obstacles.js      незнищенні перепони: блоки, рухомі блоки, пари з канатом
│   ├── bosses.js         боси та їхні атаки
│   ├── pickups.js        зірки досвіду, рівні
│   ├── player.js         літак, дрони, зброя, бомба, ураження струмом
│   ├── weapons.js        додаткова зброя з перків: лазер, ланцюгова блискавка, вогняні сфери
│   ├── targets.js        цілі для зброї гравця: влучання, найближча ціль, завдання шкоди
│   ├── bullets.js        рух і влучання куль та ракет
│   ├── stage.js          фази етапу: хвилі → попередження → бос → нагорода
│   ├── perks.js          список перків і вибір трьох (чистий модуль)
│   ├── perkui.js         екран вибору перка та довідник
│   ├── settings.js       налаштування звуку й кольору, прев'ю літака
│   ├── game.js           старт, кінець гри, пауза, очищення
│   ├── models.js         моделі літаків, ворогів, босів; процедурні текстури
│   ├── world.js          біоми та прокручуваний ландшафт
│   └── audio.js          звукові ефекти та музика на Web Audio
├── test/                 тести для balance.js (зокрема перепон), perks.js, config.js і runs.js
├── tools/
│   └── smoke.mjs         димовий тест у браузері (npm run smoke)
├── vendor/
│   └── three.module.js   Three.js r170, мініфікований — не редагувати
├── eslint.config.js      налаштування лінтера
├── package.json          скрипти й dev-залежності (лише ESLint)
├── .npmrc                публічний реєстр npm для цього проєкту
├── LICENSE               MIT
├── README.md             опис для людей
└── AGENTS.md             цей файл
```

## Як модулі пов'язані

- Назва `three` розв'язується через import map в `index.html` на `./vendor/three.module.js`.
- `balance.js`, `perks.js`, `config.js`, `runs.js`, `version.js` і `audio.js` не залежать від DOM-розмітки гри та Three.js; усі, крім `audio.js`, можна імпортувати в Node — на них і написані тести.
- `core.js` → `state.js` → `fx.js` — основа без циклів; їх можна вільно використовувати на верхньому рівні модуля.
- Ігрові модулі (`enemies`, `obstacles`, `bosses`, `player`, `targets`, `weapons`, `pickups`, `bullets`, `stage`, `perkui`, `settings`, `game`, `hud`) імпортують один одного по колу. Це працює, бо імпортоване використовується лише всередині функцій. **Не звертайтеся до імпорту з ігрового модуля на верхньому рівні іншого ігрового модуля** — отримаєте помилку ініціалізації.
- Імпортовані змінні доступні лише для читання. Стан, який змінюється ззовні, має функцію-сеттер у своєму модулі: `setHi()` у `state.js`, `clearBoss()` у `bosses.js`, `quietly()` в `enemies.js`. Ширина поля `W` змінюється лише в `core.js` (`resize`).
- Експорти кожного модуля зібрані в одному блоці `export { … }` наприкінці файлу.

## index.html

- Весь CSS — в одному блоці `<style>`.
- `#game` — контейнер на весь viewport (поле `W` росте з шириною вікна); у ньому `<canvas id="c">` та шари інтерфейсу.
- `#hud` — рахунок, рекорд, етап, кнопки звуку `#muteBtn` і паузи `#pauseBtn` (правий нижній кут), смуга боса, життя, міцність, досвід, кнопка бомби, повідомлення.
- Оверлеї (клас `.overlay`, ховаються класом `.hidden`): `#menu`, `#pause`, `#pick` (вибір перка), `#info` (довідник перків), `#settings`, `#over` (кінець гри), `#runs` (історія забігів).
- Модулі звертаються до елементів за `id` через `$()` з `core.js`, тому перейменування `id` потребує правки в обох місцях.

## Модулі гри

| Модуль | Що всередині |
| --- | --- |
| `core.js` | `renderer`, `scene`, `camera`, `world`; розміри поля `H` (пів-висоти) і `W` (пів-ширини); `$`, `rand`, `clamp`, `turnToward`, `TAU` |
| `state.js` | `S` — стан сесії (лічильники забігу в `S.run`, `freshRun()`), `P` — гравець (`freshPlayer()`), масиви `enemies`, `pBullets`, `eBullets`, `missiles`, `pickups`, `obstacles`; `later()` — відкладені дії; `threat()`, `diff()`, `threatDmg()`, `xpNeed()` |
| `balance.js` | `threatLevel`, `hpMul`, `dmgMul`, `xpForLevel`, `bossHp`, `starRarity`, `weightedPick`; перепони: `OBSTACLE_STAGE`, `obstacleKinds`, `PULSE`, `pulsePhase`, `segDist`, `circleHitsRect` |
| `fx.js` | клас `Pool`, `particle()`, `explode()`, `sparks()`, `ring()`, пули куль і ракет, `sweep()` |
| `hud.js` | `ui`, `showMsg()`, `updateHud()`, `screenFlash()` |
| `enemies.js` | `DEF` (характеристики), `WAVES` (шаблони хвиль), `ELITE`, `spawnEnemy()`, `spawnWave()`, `eShoot()`, `updateEnemies()` |
| `obstacles.js` | `OBSTACLES` (різновиди), `OBST` (швидкість, шкода, частота), `spawnObstacle()`, `updateObstacles()`, `solidAt()` — чи зупинить перепона кулю |
| `bosses.js` | `BOSSES`, атаки `ATK`, `spawnBoss()`, `damageBoss()`, `updateBoss()`, поточний `boss` |
| `pickups.js` | `STARS` (рідкості), `dropStars()`, `gainXp()`, `updatePickups()` |
| `player.js` | `input`, `SPEED`, `hurtPlayer()`, `shockPlayer()`, `GUN`, `useBomb()`, `updatePlayer()`, моделі літака й дронів |
| `weapons.js` | `updateWeapons()`: лазер (`LASER`), ланцюгова блискавка (`CHAIN`), вогняні сфери (`ORB`) — параметри в однойменних таблицях |
| `targets.js` | `hitTest()`, `nearestTarget()`, `liveTargets()`, `damage()` — єдине місце, де визначається, у кого можна влучити |
| `bullets.js` | `updateBullets()`: кулі гравця, ракети, ворожі кулі (зокрема з прискоренням і самонаведенням) |
| `stage.js` | `updateStage()` (фази `waves` → `warn` → `boss` → `clear` → `reward`), `startStage()` |
| `perks.js` | `PERKS`, `CATS`, `rollPerks(P)` |
| `perkui.js` | `pickQueue`, `openPick()`, `choosePerk()`, `toggleInfo()` |
| `config.js` | `DEFAULT_CFG`, `sanitizeCfg()` |
| `runs.js` | `sanitizeRun()`, `sortRuns()`, `summarizeRuns()`, `fmtTime()` |
| `db.js` | `saveRun()`, `loadRuns()` — IndexedDB `skystorm`, сховище `runs` |
| `runsui.js` | `toggleRuns()` — екран «ЗАБІГИ» |
| `version.js` | `GAME_VERSION` |
| `settings.js` | `cfg`, `COLORS`, `applyCfg()`, `toggleSettings()`, `toggleSound()`, `preview()` |
| `game.js` | `startGame()`, `gameOver()`, `togglePause()`, `clearAll()` |
| `main.js` | обробники клавіатури й дотику, `frame(now)` через `requestAnimationFrame` |

Керування: літак рухається з клавіатури (WASD / стрілки) або пальцем; в обох випадках швидкість дорівнює `SPEED × P.spd`, щоб перк «Форсаж» діяв однаково. Миша літаком не керує — лише права кнопка для бомби.

Типові зміни:

- **Новий перк** — додати об'єкт у `PERKS` (`perks.js`): `id`, `cat` (`atk` / `def` / `util`), `icon`, `name`, `desc`, `max`, `apply(P)`; необов'язково `ok(P)` (умова появи), `w` (вага), `rare` (рідкісний, золотий) або `mid` (незвичайний, фіолетовий; вага `MID`). Гравець передається аргументом — модуль лишається чистим. Довідник і картки будуються з цього масиву; тести в `test/perks.test.js` перевіряють кожен перк.
- **Нова додаткова зброя** — поля у `freshPlayer()` (`state.js`), базовий перк середньої рідкості (`max: 1`) і покращення з `ok(P)` у `PERKS`, логіка й візуал у `weapons.js` (функція `update…(dt, on)`, виклик з `updateWeapons()`).
- **Новий ворог** — модель у `BUILD` (`models.js`), характеристики в `DEF`, поведінка в `updateEnemies()`, поява у `WAVES` (усе в `enemies.js`).
- **Нова перепона** — модель у `BUILD_OBSTACLE` (`models.js`), поява в `OBSTACLES`, рух в `updateObstacles()` (`obstacles.js`), етап появи в `obstacleKinds()` (`balance.js`). Перепони не входять до `enemies`, тому зброя їх не бачить.
- **Новий бос або атака** — `BOSSES` і `ATK` у `bosses.js`, модель у `makeBoss()` (`models.js`). У кожного боса щонайменше три атаки, і жодна атака не повторюється в іншого боса.
- **Баланс** — формули й спільні константи (`BASE_MAGNET`, `SHIELD_RECHARGE`) в `balance.js`, `STAGE_LEN` у `state.js`, `ELITE` і `DEF` в `enemies.js`.

## src/models.js

Низькополігональні моделі з примітивів. Угода про осі: ніс моделі дивиться в +Y, верх — +Z.

- Допоміжні фігури: `cyl`, `cone`, `box`, `plate` (симетрична пластина за контуром половини), `canopy`, `flame`, `prop`.
- `addOutline()` — чорний контур методом «вивернутої оболонки».
- `BUILD` — конструктори ворогів: `scout`, `fighter`, `kami`, `gunship`, `strafer`, `emine`, `mine`, `bomber`, `spinner`, `ace`.
- Експорт: `makePlayer()`, `makeDrone()`, `makeEnemy(type)` і `makeObstacle(kind)` (клонують кешований прототип), `makeBoss(kind)`, `setHeroColors(plane, drone)`, `makeStar()`, текстури на canvas `glowTexture()`, `powerTexture()`, `starTexture()`, `orbTexture()`.
- Деталі з іменами `flame` і `spin` анімуються з ігрових модулів.

## src/world.js

- Земля — три плитки, що прокручуються вниз і переставляються нагору. Кожна плитка — одна злита геометрія з кольорами у вершинах плюс одна для світних деталей, тобто два draw call на плитку.
- `Builder` — збирає фігури (`box`, `quad`, `pyr`, `ico`, `disc`, `cone`, `frustum`) у спільні масиви; `spot()` шукає вільне місце.
- Готові об'єкти: `palm`, `conifer`, `leafy`, `rock`, `house`.
- `BIOMES` — масив біомів (`name`, `ground`, `build(b)`): ОКЕАН, ЛІС, ПУСТЕЛЯ, МІСТО, ФЕРМИ, АРКТИКА, ВУЛКАН. Новий біом — новий елемент масиву.
- Ширина плитки `CW` не стала: `setWidth(hw)` (викликає `resize` у `core.js`) лише розширює плитки під видиму ширину землі, а кількість деталей у біомах множиться на `K` через `nk(n)` — у новому біомі теж пишіть `nk(…)` для лічильників і рахуйте розкладку від `CW`, а не від чисел.
- Експорт: `createWorld(scene)` → `{ name(i), setBiome(i, force), setWidth(hw), update(dt), debugEdge() }`, а також `CW`, `CH`, `GROUND_Z`, `BIOME_COUNT`.

## src/audio.js

- Усе синтезується на Web Audio: осцилятори (`tone`) і фільтрований шум (`noise`).
- Експорт: `initAudio()` (викликати після дії користувача), `setVolume(kind, v)` для `music` / `sfx`, об'єкт `sfx` (`shoot`, `missile`, `hit`, `boom`, `hurt`, `power`, `bomb`, `warn`, `star`, `level`, `zap`, `elite`, `clear`), об'єкт `music` (`start`, `mode`, `stop`, `preview`), `audioPause(paused)`.

## Збережені дані

`localStorage`: `skystorm_hi` — рекорд, `skystorm_cfg` — налаштування (гучність, увімкнення музики й ефектів, індекс кольору). Обидва читаються під час завантаження сторінки.

IndexedDB `skystorm`, сховище `runs`: один запис на завершений забіг (пишеться в `gameOver()`, `runRecord()` у `game.js`). Поля: `v` (версія гри з `version.js`, гравцеві не показується), `ts`, `score`, `stage`, `level`, `time`, `kills`, `elites`, `bosses`, `dmg`, `blocked`, `bombs`, `deaths`, `xp`, `threat`, `biome`, `bossName`, `perks` ({id: рівень}), `kinds` ({тип ворога: кількість}). Лічильники під час гри — у `S.run`. Нове поле: додати в `freshRun()`, `runRecord()` і `sanitizeRun()` (`runs.js`). Змінюючи версію гри, оновіть `GAME_VERSION` і `version` у `package.json` — тест перевіряє, що вони збігаються.

## Угоди

- Усі зміни робити прямо в гілці `main`, без окремих гілок і pull request.
- Мова інтерфейсу та коментарів у коді — українська.
- Жодних зовнішніх ресурсів і залежностей у самій грі: нову графіку чи звук робити процедурно.
- Продуктивність важлива: усе, що часто з'являється (кулі, частинки, ракети, кільця, зірки, моделі ворогів), береться з пулів — не створювати меші в головному циклі.
- Стиль коду компактний: короткі імена для глобального стану (`S`, `P`), таблиці даних замість класів.
- Моделі босів кешуються в `bossModels` (`bosses.js`) і використовуються повторно; моделі ворогів — у пулах. Не створюйте нові геометрії під час гри без `dispose()`.
- Усе, що читається з `localStorage`, проходить перевірку (`sanitizeCfg`), перш ніж потрапити в гру.
- Звук на паузі: `audioPause(true)` виставляє прапорець, і `initAudio()` не відновлює звук від випадкового кліку.
- Шкода ворожої кулі передається аргументом у `eShoot()`, а не через спільну змінну.
- Критичний постріл визначається в `pShoot()` (`player.js`) у момент пострілу: куля береться з `critBulletPool`, а влучання показує `critHit()` (`fx.js`).
