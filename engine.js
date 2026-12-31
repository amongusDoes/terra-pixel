/* =====================================================================
   Terra Pixel 2.0 — Infinite Earth World Engine & Autonomous AI Brain
   Seeded chunked planet · Countries/States/Cities · 6 Real Earth Eras
   ===================================================================== */
(function (global) {
  "use strict";

  const TILE = 16; // logical world px per tile
  const CHUNK_TILES = 16; // 16x16 tiles = 256x256 logical px per chunk
  const MAX_OFFLINE_SEC = 86400; // 24h catch-up cap
  const SAVE_KEY = "terra_pixel_v2_save";

  const BIOME = {
    DEEP: 0,
    OCEAN: 1,
    SHALLOW: 2,
    BEACH: 3,
    GRASS: 4,
    FOREST: 5,
    JUNGLE: 6,
    SAVANNA: 7,
    DESERT: 8,
    MESA: 9,
    TAIGA: 10,
    TUNDRA: 11,
    ROCK: 12,
    SNOW: 13,
    ROAD: 14,
  };

  const BIOME_NAME = [
    "Deep Ocean", "Ocean", "Shallow Sea", "Beach", "Plains",
    "Forest", "Rainforest", "Savanna", "Desert", "Canyon",
    "Taiga", "Tundra", "Mountains", "Snow Peaks", "Road",
  ];

  // Lush, harmonious Earth palette (3 tones per biome — rich greens, natural sands, slate peaks)
  const BIOME_COLORS = [
    [[22, 54, 90], [26, 62, 102], [18, 48, 82]],        // DEEP
    [[30, 78, 122], [35, 86, 132], [26, 70, 112]],      // OCEAN
    [[52, 128, 158], [60, 138, 168], [44, 116, 146]],   // SHALLOW
    [[214, 196, 148], [224, 206, 160], [202, 184, 136]],// BEACH
    [[96, 144, 74], [106, 154, 82], [86, 134, 66]],     // GRASS
    [[58, 108, 56], [68, 118, 64], [48, 96, 48]],       // FOREST
    [[38, 90, 48], [46, 102, 56], [32, 80, 42]],        // JUNGLE
    [[148, 154, 82], [158, 164, 90], [136, 142, 74]],   // SAVANNA
    [[206, 178, 124], [216, 188, 134], [194, 166, 112]],// DESERT
    [[164, 116, 82], [176, 128, 92], [148, 102, 70]],   // MESA
    [[68, 104, 76], [78, 114, 86], [58, 94, 66]],       // TAIGA
    [[132, 144, 130], [144, 154, 140], [120, 132, 118]],// TUNDRA
    [[116, 120, 128], [132, 136, 144], [98, 102, 112]], // ROCK
    [[226, 232, 238], [236, 240, 245], [208, 218, 228]],// SNOW
    [[162, 154, 142], [172, 164, 152], [148, 140, 130]],// ROAD
  ];

  // Real Earth human progression eras (natural slow pacing from Stone Age to Solar Age)
  const ERAS = [
    { id: 0, name: "Stone Age", need: 0, desc: "Nomads, foraging, hunting & fire" },
    { id: 1, name: "Farming Age", need: 650, desc: "Agriculture, villages & herding" },
    { id: 2, name: "Bronze & Iron", need: 2200, desc: "Mining, timber huts & trade" },
    { id: 3, name: "Kingdom Age", need: 5500, desc: "Stone cities, castles & laws" },
    { id: 4, name: "Industrial Age", need: 11500, desc: "Factories, roads & steamships" },
    { id: 5, name: "Solar Age", need: 22000, desc: "Clean energy domes & global peace" },
  ];

  const POSSIBLE_LAWS = [
    "Share Harvest", "Protect Forests", "Build Roads", "Explore Frontiers",
    "Trade First", "Honor Elders", "Stone Walls", "Open Harbors",
    "Scholar Guild", "Clean Energy", "Wild Sanctuary", "Equal Lands",
  ];

  const COUNTRY_COLORS = [
    "#e6be5a", "#5eb2d4", "#d66e60", "#76c078", "#b288d4",
    "#e49056", "#54bda6", "#d488aa", "#a2c462", "#789ee4",
  ];

  const PERSON_NAMES = [
    "Aria", "Bram", "Cora", "Dax", "Elin", "Finn", "Gwen", "Hale", "Iris", "Juno",
    "Kip", "Lena", "Milo", "Nora", "Owen", "Pipa", "Reed", "Sora", "Taro", "Una",
    "Vera", "Wren", "Zeke", "Asha", "Ravi", "Meera", "Kavi", "Dev", "Tia", "Nia",
    "Koa", "Zara", "Omar", "Lina", "Hugo", "Maya", "Sven", "Freya", "Rami", "Yuki",
  ];

  const PLACE_PRE = [
    "Sun", "Oak", "River", "Stone", "Iron", "Green", "Dawn", "West", "East", "North",
    "High", "Clear", "Bright", "Silver", "Gold", "Pine", "Red", "Blue", "Mist", "Wind",
    "Val", "Sol", "Kor", "Bel", "Mar", "Nor", "Tar", "Eld", "Aure", "Cal",
  ];
  const VILLAGE_SUF = ["bend", "ford", "haven", "vale", "brook", "wood", "field", "cove", "hill", "mead", "camp", "glen"];
  const CITY_SUF = ["burg", "hold", "port", "spire", "gate", "ton", "grad", "polis", "bridge", "wick"];
  const COUNTRY_SUF = ["ia", "land", "or", "um", "an", "ora", "via", "ia", "stan", "rea"];
  const REGION_SUF = ["Marches", "Reach", "Highlands", "Valley", "Coast", "Basin", "Plains", "Shire", "Province", "Delta"];
  const OCEAN_PRE = ["Azure", "Boreal", "Coral", "Sapphire", "Emerald", "Silver", "Calm", "Amber", "Tempest", "Nordic"];
  const OCEAN_SUF = ["Ocean", "Sea", "Bay", "Gulf", "Expanse"];

  const ROLES = ["nomad", "gatherer", "hunter", "farmer", "builder", "scholar", "ruler"];
  const SEASONS = ["Spring", "Summer", "Autumn", "Winter"];

  // ---------------- Deterministic Fast Hash & Noise ----------------
  function hash2(ix, iy, seed) {
    let h = (Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(seed, 1274126177)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }

  function smooth(t) { return t * t * (3 - 2 * t); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  function vnoise(x, y, seed) {
    const ix = Math.floor(x), iy = Math.floor(y);
    const fx = smooth(x - ix), fy = smooth(y - iy);
    return lerp(
      lerp(hash2(ix, iy, seed), hash2(ix + 1, iy, seed), fx),
      lerp(hash2(ix, iy + 1, seed), hash2(ix + 1, iy + 1, seed), fx),
      fy
    );
  }

  function fbm(x, y, seed, oct = 4) {
    let v = 0, a = 0.5, f = 1, n = 0;
    for (let i = 0; i < oct; i++) {
      v += a * vnoise(x * f, y * f, seed + i * 31);
      n += a;
      a *= 0.5;
      f *= 2;
    }
    return v / n;
  }

  function pick(arr) { return arr[(Math.random() * arr.length) | 0]; }
  function rand(a, b) { return a + Math.random() * (b - a); }
  function dist(ax, ay, bx, by) { return Math.hypot(bx - ax, by - ay); }

  function genName(pre, suf, seedOffset = 0) {
    if (seedOffset) {
      const a = pre[Math.abs(Math.floor(hash2(seedOffset, 7, 13) * pre.length)) % pre.length];
      const b = suf[Math.abs(Math.floor(hash2(seedOffset, 19, 29) * suf.length)) % suf.length];
      return a + (b[0] === b[0].toUpperCase() ? " " + b : b);
    }
    const a = pick(pre);
    const b = pick(suf);
    return a + (b[0] === b[0].toUpperCase() ? " " + b : b);
  }

  // ---------------- Core World State ----------------
  const world = {
    seed: Math.floor(Math.random() * 900000) + 1000,
    speed: 1,
    dayCycle: true,
    tod: 0.34,
    year: 1,
    season: 0,
    dayTime: 0,
    weather: "clear",
    simTime: 0,
    nextId: 1,
    overrides: {},      // sparse "tx,ty" -> biomeId
    oceans: {},         // deterministic macro ocean cell labels
    countries: [],      // { id, name, color, era, laws:[], leaderId, founded, capitalId, pop }
    settlements: [],    // { id, name, countryId, regionName, x, y, tier, founded, pop, wood, food, stone, ore, era, progress }
    entities: [],       // humans, animals, buildings, player/spawned flora
    boats: [],          // coastal sailboats
    birds: [],          // soaring birds
    history: [],        // { y, text }
    particles: [],
    meteors: [],
    lightningFlash: 0,
    shake: 0,
    camX: 0,
    camY: 0,
    zoom: 1.35,
    lastActiveAt: Date.now(),
    saveAcc: 0,
    spawnAcc: 0,
    onToast: null,
  };

  function toast(msg, milestone = false) {
    if (typeof world.onToast === "function") world.onToast(msg, milestone);
  }

  function logHistory(text) {
    world.history.unshift({ y: world.year, text });
    if (world.history.length > 40) world.history.pop();
  }

  // ---------------- Infinite Procedural Geography ----------------
  function sampleTerrain(tx, ty) {
    const ov = world.overrides[`${tx},${ty}`];
    const s = world.seed;
    // Macro continents (huge Earth-like continents & oceans across unlimited coordinates!)
    const cont = fbm(tx * 0.0085, ty * 0.0085, s, 4);
    const detail = fbm(tx * 0.045, ty * 0.045, s + 17, 3);
    // Ridged mountains
    const ridge = 1 - Math.abs(fbm(tx * 0.022, ty * 0.022, s + 53, 3) * 2 - 1);
    let elev = cont * 0.85 + detail * 0.15 + ridge * 0.22 * clamp((cont - 0.42) * 3, 0, 1);

    // Ensure the spawn origin (0,0) is always a lush habitable Earth valley continent!
    const d0 = Math.hypot(tx, ty);
    if (d0 < 28) {
      elev = Math.max(elev, lerp(0.62, elev, smooth(clamp(d0 / 28, 0, 1))));
    }

    // Winding rivers carved via ridged FBM zero-crossing
    const riv = Math.abs(fbm(tx * 0.016, ty * 0.016, s + 97, 3) - 0.5);
    const isRiver = elev > 0.48 && elev < 0.78 && riv < 0.014;

    // Gentle Earth latitude climate waves (lush green/forest belts, snow only on peaks & far poles)
    const lat = Math.sin(ty * 0.0045 + (fbm(tx * 0.008, ty * 0.008, s + 131, 2) - 0.5) * 1.1);
    const temp = clamp(0.76 - Math.abs(lat) * 0.58 + (fbm(tx * 0.02, ty * 0.02, s + 71, 2) - 0.5) * 0.22 - Math.max(0, elev - 0.72) * 1.25, 0, 1);
    const moist = clamp(fbm(tx * 0.018, ty * 0.018, s + 41, 3) + (isRiver ? 0.25 : 0), 0, 1);

    let b = BIOME.GRASS;
    if (ov !== undefined) {
      b = ov;
    } else if (isRiver) {
      b = BIOME.SHALLOW;
    } else if (elev < 0.34) {
      b = BIOME.DEEP;
    } else if (elev < 0.44) {
      b = BIOME.OCEAN;
    } else if (elev < 0.49) {
      b = BIOME.SHALLOW;
    } else if (elev < 0.515) {
      b = temp < 0.16 ? BIOME.TUNDRA : BIOME.BEACH;
    } else if (elev > 0.91) {
      b = BIOME.SNOW;
    } else if (elev > 0.80) {
      b = temp < 0.26 ? BIOME.SNOW : BIOME.ROCK;
    } else {
      if (temp < 0.15) b = BIOME.TUNDRA;
      else if (temp < 0.30) b = moist > 0.44 ? BIOME.TAIGA : BIOME.TUNDRA;
      else if (temp > 0.70 && moist < 0.40) b = detail > 0.64 ? BIOME.MESA : BIOME.DESERT;
      else if (temp > 0.64 && moist > 0.60) b = BIOME.JUNGLE;
      else if (temp > 0.60 && moist < 0.50) b = BIOME.SAVANNA;
      else if (moist > 0.52) b = BIOME.FOREST;
      else b = BIOME.GRASS;
    }

    return { biome: b, elev, temp, moist, isRiver, isWater: b <= BIOME.SHALLOW };
  }

  function isWaterTile(tx, ty) {
    return sampleTerrain(tx, ty).isWater;
  }

  function isWaterAt(wx, wy) {
    return isWaterTile(Math.floor(wx / TILE), Math.floor(wy / TILE));
  }

  // Deterministic ocean names spaced widely (every 220 tiles) so labels never crowd!
  const OCEAN_CELL = 220;
  function getOceanLabel(cx, cy) {
    const k = `${cx},${cy}`;
    if (k in world.oceans) return world.oceans[k];
    const tx = cx * OCEAN_CELL + Math.floor(OCEAN_CELL / 2);
    const ty = cy * OCEAN_CELL + Math.floor(OCEAN_CELL / 2);
    let wCount = 0;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (sampleTerrain(tx + dx * 36, ty + dy * 36).isWater) wCount++;
      }
    }
    const name = wCount >= 7
      ? genName(OCEAN_PRE, OCEAN_SUF, (cx * 73856093) ^ (cy * 19349663) ^ world.seed)
      : null;
    world.oceans[k] = name;
    return name;
  }

  // ---------------- Entity Helpers ----------------
  function addEntity(obj) {
    obj.id = world.nextId++;
    world.entities.push(obj);
    return obj;
  }

  function spawnFlora(kind, wx, wy) {
    return addEntity({
      cat: "flora",
      kind,
      x: wx,
      y: wy,
      wood: ["oak", "pine", "maple", "palm", "jungle"].includes(kind) ? 35 : 0,
      food: kind === "berry" ? 28 : 0,
      stone: kind === "boulder" || kind === "ore_rock" ? 40 : 0,
      ore: kind === "ore_rock" ? 20 : 0,
      burning: 0,
      phase: Math.random() * 6.28,
    });
  }

  // Proper spacing footprints (world px radius) so buildings NEVER overlap!
  const FOOTPRINT = {
    campfire: 16, leanto: 20, tent: 21, hut: 23, farm: 25,
    house: 24, windmill: 24, market: 27, castle: 34, factory: 30,
    solar: 26, dock: 22, lighthouse: 20,
  };

  function getFootprint(kind) {
    return FOOTPRINT[kind] || 22;
  }

  function canPlaceBuilding(kind, wx, wy, pad = 10) {
    const r = getFootprint(kind);
    for (const e of world.entities) {
      if (e.cat !== "building") continue;
      const minD = r + getFootprint(e.kind) + pad;
      if (dist(e.x, e.y, wx, wy) < minD) return false;
    }
    return true;
  }

  function spawnBuilding(kind, wx, wy, settlementId = null) {
    // Clear overlapping spawned flora so buildings sit on clean open earth!
    const clearR = getFootprint(kind) + 10;
    world.entities = world.entities.filter(
      (e) => !(e.cat === "flora" && dist(e.x, e.y, wx, wy) < clearR)
    );
    const b = addEntity({
      cat: "building",
      kind,
      x: Math.round(wx),
      y: Math.round(wy),
      settlementId,
      hp: 100,
      phase: Math.random() * 6.28,
    });
    if (typeof world.onTerrainChange === "function") world.onTerrainChange();
    return b;
  }

  function spawnHuman(wx, wy, role = "nomad", settlementId = null, countryId = null) {
    const h = addEntity({
      cat: "human",
      name: pick(PERSON_NAMES),
      role,
      x: wx,
      y: wy,
      tx: wx,
      ty: wy,
      speed: rand(22, 30),
      dir: Math.random() < 0.5 ? 1 : -1,
      step: Math.random() * 6,
      age: Math.floor(rand(16, 32)),
      hunger: rand(75, 100),
      warmth: rand(75, 100),
      energy: rand(80, 100),
      curiosity: rand(0.3, 1.0),
      ambition: rand(0.3, 1.0),
      bravery: rand(0.2, 1.0),
      thought: "Looking for food & shelter",
      task: "Wandering",
      taskTimer: rand(0.5, 1.6),
      carry: null,
      settlementId,
      countryId,
      memory: [],
    });
    return h;
  }

  function spawnAnimal(kind, wx, wy) {
    if (kind === "bird") {
      world.birds.push({
        id: world.nextId++,
        x: wx, y: wy,
        alt: rand(20, 48),
        vx: rand(18, 32) * (Math.random() < 0.5 ? 1 : -1),
        vy: rand(-8, 8),
        phase: Math.random() * 6.28,
      });
      return null;
    }
    const predator = kind === "wolf" || kind === "bear";
    return addEntity({
      cat: "animal",
      kind,
      x: wx, y: wy,
      tx: wx, ty: wy,
      speed: kind === "rabbit" ? 34 : predator ? 28 : 16,
      dir: Math.random() < 0.5 ? 1 : -1,
      step: Math.random() * 6,
      wait: rand(0.8, 3.0),
      hp: kind === "bear" || kind === "bison" ? 120 : kind === "wolf" ? 80 : 50,
      predator,
      food: kind === "bison" ? 28 : kind === "deer" || kind === "boar" ? 18 : 10,
    });
  }

  function spawnBurst(x, y, col, n = 8, spd = 34) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = rand(spd * 0.3, spd);
      world.particles.push({
        x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 14,
        color: col, life: rand(0.35, 0.8), maxLife: 0.8, size: Math.random() < 0.45 ? 2 : 1, grav: 55,
      });
    }
  }

  // ---------------- Countries, Regions & Settlements ----------------
  function foundCountry(founder, x, y) {
    const cId = world.nextId++;
    const color = COUNTRY_COLORS[world.countries.length % COUNTRY_COLORS.length];
    const name = genName(PLACE_PRE, COUNTRY_SUF);
    const law = pick(POSSIBLE_LAWS);
    const country = {
      id: cId,
      name,
      color,
      era: 0,
      laws: [law],
      leaderName: founder ? founder.name : pick(PERSON_NAMES),
      founded: world.year,
      capitalId: null,
      x, y,
    };
    world.countries.push(country);
    logHistory(`${name} tribe formed under ${country.leaderName} (Law: ${law})`);
    toast(`🏴 New tribe formed: ${name}!`, true);
    return country;
  }

  function foundSettlement(founder, wx, wy, existingCountry = null) {
    const country = existingCountry || foundCountry(founder, wx, wy);
    const sId = world.nextId++;
    const name = genName(PLACE_PRE, VILLAGE_SUF);
    const regionName = genName(PLACE_PRE, REGION_SUF);
    const s = {
      id: sId,
      name,
      countryId: country.id,
      regionName,
      x: wx,
      y: wy,
      tier: "camp", // camp -> village -> town -> city -> metropolis
      founded: world.year,
      wood: 6,
      food: 16,
      stone: 2,
      ore: 0,
      era: country.era,
      progress: 0,
      radius: 90,
      birthTimer: 16,
      buildTimer: 8,
      expandTimer: 65,
    };
    world.settlements.push(s);
    if (!country.capitalId) country.capitalId = s.id;
    if (founder) {
      founder.settlementId = s.id;
      founder.countryId = country.id;
    }
    spawnBuilding("campfire", wx, wy, s.id);
    logHistory(`${name} (${regionName}) was founded by ${country.name}`);
    toast(`🔥 ${name} founded in ${regionName}!`, true);
    return s;
  }

  function getCountry(id) {
    return world.countries.find((c) => c.id === id) || null;
  }

  function getSettlement(id) {
    return world.settlements.find((s) => s.id === id) || null;
  }

  function findLandSpotNear(cx, cy, minR = 20, maxR = 90) {
    for (let i = 0; i < 16; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = rand(minR, maxR);
      const wx = cx + Math.cos(a) * r;
      const wy = cy + Math.sin(a) * r;
      if (!isWaterAt(wx, wy)) return { x: wx, y: wy };
    }
    return null;
  }

  function findCoastalSpotNear(cx, cy, maxR = 140) {
    for (let i = 0; i < 24; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = rand(36, maxR);
      const wx = cx + Math.cos(a) * r;
      const wy = cy + Math.sin(a) * r;
      const tx = Math.floor(wx / TILE), ty = Math.floor(wy / TILE);
      if (isWaterTile(tx, ty)) {
        for (let dy = -2; dy <= 2; dy++) {
          for (let dx = -2; dx <= 2; dx++) {
            if (!isWaterTile(tx + dx, ty + dy)) {
              return { x: (tx + dx + 0.5) * TILE, y: (ty + dy + 0.5) * TILE, waterX: wx, waterY: wy };
            }
          }
        }
      }
    }
    return null;
  }

  function countBld(sId, kind) {
    return world.entities.filter((e) => e.cat === "building" && e.settlementId === sId && e.kind === kind).length;
  }

  function paintRoad(ax, ay, bx, by) {
    const steps = Math.ceil(dist(ax, ay, bx, by) / (TILE * 0.7));
    for (let i = 0; i <= steps; i++) {
      const t = i / Math.max(1, steps);
      const tx = Math.floor(lerp(ax, bx, t) / TILE);
      const ty = Math.floor(lerp(ay, by, t) / TILE);
      if (!isWaterTile(tx, ty)) {
        world.overrides[`${tx},${ty}`] = BIOME.ROAD;
      }
    }
    if (typeof world.onTerrainChange === "function") world.onTerrainChange();
  }

  function advanceSettlementEra(s) {
    const c = getCountry(s.countryId);
    let nextEra = 0;
    for (let i = 0; i < ERAS.length; i++) {
      if (s.progress >= ERAS[i].need) nextEra = i;
    }
    if (nextEra > s.era) {
      s.era = nextEra;
      if (c && nextEra > c.era) {
        c.era = nextEra;
        // Independently adopt a new rule/law each era!
        const avail = POSSIBLE_LAWS.filter((l) => !c.laws.includes(l));
        if (avail.length) {
          const newLaw = pick(avail);
          c.laws.push(newLaw);
          logHistory(`${c.name} entered ${ERAS[nextEra].name} and enacted "${newLaw}"`);
          toast(`📜 ${c.name}: ${ERAS[nextEra].name}! Law: "${newLaw}"`, true);
        }
      }
      // Upgrade settlement tier & rename to city style at Era 3+
      if (s.era >= 4 && s.tier !== "metropolis") {
        s.tier = "metropolis"; s.radius = 185;
      } else if (s.era >= 3 && s.tier !== "city" && s.tier !== "metropolis") {
        s.tier = "city"; s.radius = 155;
        s.name = genName(PLACE_PRE, CITY_SUF);
        logHistory(`${s.name} grew into a walled City!`);
      } else if (s.era >= 2 && s.tier === "village") {
        s.tier = "town"; s.radius = 128;
      } else if (s.era >= 1 && s.tier === "camp") {
        s.tier = "village"; s.radius = 108;
      }

      // Upgrade roles of some humans in this settlement
      const members = world.entities.filter((e) => e.cat === "human" && e.settlementId === s.id);
      if (s.era === 1) members.forEach((m, idx) => { if (m.role === "nomad") m.role = idx % 2 === 0 ? "farmer" : "gatherer"; });
      if (s.era === 2) members.forEach((m, idx) => { if (idx === 0) m.role = "builder"; else if (idx === 1) m.role = "hunter"; });
      if (s.era >= 3 && members.length) { members[0].role = "ruler"; if (members[1]) members[1].role = "scholar"; }
    }
  }

  function trySettlementBuild(s) {
    const buildAt = (kind, costW = 0, costS = 0, costO = 0, nearCoast = false) => {
      if (s.wood < costW || s.stone < costS || s.ore < costO) return false;
      let spot = null;
      if (nearCoast) {
        for (let aTry = 0; aTry < 10; aTry++) {
          const cs = findCoastalSpotNear(s.x, s.y, s.radius + 55);
          if (cs && canPlaceBuilding(kind, cs.x, cs.y, 10)) {
            spot = { x: cs.x, y: cs.y };
            if (kind === "dock" && world.boats.length < 18) {
              world.boats.push({ id: world.nextId++, x: cs.waterX, y: cs.waterY, p: Math.random() * 6, dir: 1 });
            }
            break;
          }
        }
      } else {
        // Organized golden-angle rings around the village center (farms on outer ring!)
        const minR = kind === "farm" ? 56 : 36;
        const maxR = Math.max(minR + 30, s.radius * 0.95);
        const existingCount = world.entities.filter((e) => e.cat === "building" && e.settlementId === s.id).length;
        for (let t = 0; t < 28; t++) {
          const ang = (existingCount * 2.39996) + t * 0.72;
          const r = minR + ((t * 17) % Math.max(24, Math.floor(maxR - minR)));
          const candX = s.x + Math.cos(ang) * r;
          const candY = s.y + Math.sin(ang) * r;
          if (isWaterAt(candX, candY)) continue;
          if (canPlaceBuilding(kind, candX, candY, 12)) {
            spot = { x: candX, y: candY };
            break;
          }
        }
      }
      if (!spot) return false;
      s.wood -= costW; s.stone -= costS; s.ore -= costO;
      spawnBuilding(kind, spot.x, spot.y, s.id);
      s.progress += 6 + (costS + costO) * 0.4;
      spawnBurst(spot.x, spot.y, "#e8c468", 8, 24);
      advanceSettlementEra(s);
      return true;
    };

    if (s.era === 0) {
      if (countBld(s.id, "leanto") < 2) buildAt("leanto", 6);
      else if (countBld(s.id, "tent") < 2) buildAt("tent", 8);
      return;
    }
    if (s.era === 1) {
      if (countBld(s.id, "farm") < 2 && buildAt("farm", 6)) return;
      if (countBld(s.id, "hut") < 3 && buildAt("hut", 10)) return;
      return;
    }
    if (s.era === 2) {
      if (countBld(s.id, "hut") < 4 && buildAt("hut", 10)) return;
      if (countBld(s.id, "windmill") < 1 && buildAt("windmill", 12, 6)) return;
      if (countBld(s.id, "house") < 3 && buildAt("house", 10, 8)) return;
      if (countBld(s.id, "dock") < 1 && buildAt("dock", 12, 0, 0, true)) return;
      return;
    }
    if (s.era === 3) {
      if (countBld(s.id, "market") < 2 && buildAt("market", 12, 8)) return;
      if (countBld(s.id, "castle") < 1 && buildAt("castle", 16, 22)) return;
      if (countBld(s.id, "house") < 5 && buildAt("house", 10, 10)) return;
      if (countBld(s.id, "dock") < 2 && buildAt("dock", 12, 0, 0, true)) return;
      return;
    }
    if (s.era === 4) {
      if (countBld(s.id, "factory") < 2 && buildAt("factory", 14, 18, 6)) return;
      if (countBld(s.id, "lighthouse") < 1 && buildAt("lighthouse", 8, 12, 0, true)) return;
      if (countBld(s.id, "house") < 7 && buildAt("house", 10, 10)) return;
      return;
    }
    if (s.era >= 5) {
      if (countBld(s.id, "solar") < 6 && buildAt("solar", 8, 12, 8)) return;
    }
  }

  function trySettlementExpand(s) {
    if (world.settlements.length >= 26) return;
    const pop = world.entities.filter((e) => e.cat === "human" && e.settlementId === s.id).length;
    if (pop < 5 || s.food < 22) return;

    // Pick a faraway habitable continent/plains spot to found a daughter village or new rival country!
    for (let t = 0; t < 20; t++) {
      const a = Math.random() * Math.PI * 2;
      const r = rand(240, 560);
      const wx = s.x + Math.cos(a) * r;
      const wy = s.y + Math.sin(a) * r;
      if (isWaterAt(wx, wy)) continue;
      const tooClose = world.settlements.some((o) => dist(o.x, o.y, wx, wy) < 200);
      if (tooClose) continue;

      // 35% chance settlers declare independence as a brand-new Country!
      const newCountry = Math.random() < 0.35 && world.countries.length < 10 ? null : getCountry(s.countryId);
      const founder = spawnHuman(wx + 8, wy + 8, "nomad", null, null);
      const ns = foundSettlement(founder, wx, wy, newCountry);
      ns.era = Math.max(0, s.era - 1);
      ns.progress = ERAS[ns.era].need;
      spawnHuman(wx - 8, wy + 6, s.era >= 1 ? "farmer" : "gatherer", ns.id, ns.countryId);
      spawnHuman(wx, wy - 8, "builder", ns.id, ns.countryId);
      if (newCountry) paintRoad(s.x, s.y, wx, wy);
      break;
    }
  }

  // ---------------- Populate Initial Stone Age World ----------------
  function initWorld(newSeed = null) {
    if (newSeed !== null) world.seed = newSeed;
    else world.seed = Math.floor(Math.random() * 900000) + 1000;

    world.year = 1;
    world.season = 0;
    world.dayTime = 0;
    world.tod = 0.34;
    world.weather = "clear";
    world.simTime = 0;
    world.nextId = 1;
    world.overrides = {};
    world.oceans = {};
    world.countries = [];
    world.settlements = [];
    world.entities = [];
    world.boats = [];
    world.birds = [];
    world.history = [];
    world.particles = [];
    world.meteors = [];
    world.camX = 0;
    world.camY = 0;
    world.zoom = 1.45;

    // Start from ZERO: 8 bare Stone Age nomads on habitable ground near (0,0)
    const startX = 0, startY = 0;
    for (let i = 0; i < 8; i++) {
      const sp = findLandSpotNear(startX, startY, 10, 55) || { x: 0, y: 0 };
      const role = i < 2 ? "hunter" : i < 5 ? "gatherer" : "nomad";
      spawnHuman(sp.x, sp.y, role, null, null);
    }

    // Real wild animals scattered across starting continent
    const fauna = [
      ["deer", 12], ["sheep", 10], ["rabbit", 14], ["boar", 7],
      ["bison", 6], ["wolf", 5], ["bear", 3],
    ];
    for (const [k, count] of fauna) {
      for (let i = 0; i < count; i++) {
        const sp = findLandSpotNear(startX, startY, 55, 420);
        if (sp) spawnAnimal(k, sp.x, sp.y);
      }
    }
    for (let i = 0; i < 12; i++) {
      spawnAnimal("bird", rand(-320, 320), rand(-220, 220));
    }

    logHistory("The Stone Age begins. Small bands of nomads roam wild Earth.");
    toast("Stone Age begins! Watch humans discover fire, farming & build nations.", true);
    if (typeof world.onTerrainChange === "function") world.onTerrainChange();
  }

  // ---------------- Autonomous Human & Animal Brain ----------------
  function stepHumanBrain(h, dt) {
    h.hunger = Math.max(0, h.hunger - dt * 0.42);
    h.warmth = Math.max(0, h.warmth - dt * (world.season === 3 ? 0.55 : 0.16));
    h.energy = Math.max(0, h.energy - dt * 0.2);

    // Move toward target
    const dx = h.tx - h.x;
    const dy = h.ty - h.y;
    const d = Math.hypot(dx, dy);
    if (d > 4) {
      h.moving = true;
      h.step += dt * 7;
      const nx = h.x + (dx / d) * h.speed * dt;
      const ny = h.y + (dy / d) * h.speed * dt;
      if (!isWaterAt(nx, ny)) {
        h.x = nx; h.y = ny;
      } else if (!isWaterAt(nx, h.y)) {
        h.x = nx;
      } else if (!isWaterAt(h.x, ny)) {
        h.y = ny;
      } else {
        h.taskTimer = 0;
      }
      if (Math.abs(dx) > 0.2) h.dir = dx >= 0 ? 1 : -1;
      return;
    }
    h.moving = false;

    // Arrived at target — execute action
    h.taskTimer -= dt;
    if (h.taskTimer > 0) return;

    const mySet = h.settlementId ? getSettlement(h.settlementId) : null;
    if (h.carry && mySet) {
      mySet[h.carry.type] = (mySet[h.carry.type] || 0) + h.carry.amt;
      mySet.progress += h.carry.amt * 0.22;
      if (h.carry.type === "food") h.hunger = Math.min(100, h.hunger + 38);
      h.carry = null;
      advanceSettlementEra(mySet);
    }

    // Utility AI decision:
    // 1. Danger: check nearby predator (wolf/bear)
    for (const o of world.entities) {
      if (o.cat === "animal" && o.predator && dist(h.x, h.y, o.x, o.y) < 55) {
        if (h.role === "hunter" && h.bravery > 0.4) {
          h.thought = `Hunting ${o.kind}!`;
          h.task = "Hunting";
          o.hp -= 28;
          if (o.hp <= 0) {
            o.dead = true;
            h.hunger = Math.min(100, h.hunger + 32);
            if (mySet) { mySet.food += 18; mySet.progress += 4; }
            spawnBurst(o.x, o.y, "#e88a68", 6);
          }
          h.tx = o.x; h.ty = o.y; h.taskTimer = 1.0;
          return;
        } else {
          // Flee away!
          const a = Math.atan2(h.y - o.y, h.x - o.x);
          h.tx = h.x + Math.cos(a) * 65;
          h.ty = h.y + Math.sin(a) * 65;
          h.thought = `Fleeing a ${o.kind}!`;
          h.task = "Fleeing";
          h.taskTimer = 0.8;
          return;
        }
      }
    }

    // 2. If nomad without settlement and ambitious enough: discover fire & found a camp!
    if (!mySet && h.ambition > 0.45 && Math.random() < 0.25) {
      const near = world.settlements.find((s) => dist(s.x, s.y, h.x, h.y) < 160);
      if (near) {
        h.settlementId = near.id;
        h.countryId = near.countryId;
        h.thought = `Joined ${near.name}`;
      } else if (!isWaterAt(h.x, h.y)) {
        const s = foundSettlement(h, h.x, h.y);
        h.thought = `Founded ${s.name}!`;
        h.task = "Discovered fire";
        h.taskTimer = 2.0;
        return;
      }
    }

    // 3. Hungry -> hunt nearby prey or harvest farm/berries
    if (h.hunger < 65 || h.role === "farmer" || h.role === "hunter") {
      if (mySet && countBld(mySet.id, "farm") > 0 && h.role === "farmer") {
        const farm = world.entities.find((e) => e.cat === "building" && e.settlementId === mySet.id && e.kind === "farm");
        if (farm) {
          h.tx = farm.x + rand(-10, 10); h.ty = farm.y + rand(-6, 6);
          h.carry = { type: "food", amt: 10 };
          h.thought = "Harvesting golden wheat";
          h.task = "Farming";
          h.taskTimer = 1.6;
          return;
        }
      }
      const prey = world.entities.find((e) => e.cat === "animal" && !e.predator && dist(e.x, e.y, h.x, h.y) < 130);
      if (prey && (h.role === "hunter" || Math.random() < 0.45)) {
        h.tx = prey.x; h.ty = prey.y;
        h.thought = `Tracking a ${prey.kind}`;
        h.task = "Hunting";
        prey.hp -= 24;
        if (prey.hp <= 0) {
          prey.dead = true;
          h.carry = { type: "food", amt: prey.food };
          h.hunger = Math.min(100, h.hunger + 35);
          spawnBurst(prey.x, prey.y, "#d8a878", 5);
        }
        h.taskTimer = 1.3;
        return;
      }
    }

    // 4. Gather wood / quarry stone / mine ore from natural terrain or flora
    const tx = Math.floor(h.x / TILE), ty = Math.floor(h.y / TILE);
    const terr = sampleTerrain(tx, ty);
    if (mySet && (h.role === "gatherer" || h.role === "nomad") && (terr.biome === BIOME.FOREST || terr.biome === BIOME.JUNGLE || terr.biome === BIOME.TAIGA || Math.random() < 0.4)) {
      const sp = findLandSpotNear(mySet.x, mySet.y, 24, mySet.radius);
      if (sp) {
        h.tx = sp.x; h.ty = sp.y;
        h.carry = { type: "wood", amt: 7 };
        h.thought = "Gathering timber";
        h.task = "Foraging";
        h.taskTimer = 1.6;
        return;
      }
    }
    if (mySet && (h.role === "builder" || h.role === "scholar") && Math.random() < 0.65) {
      const isOre = mySet.era >= 2 && Math.random() < 0.38;
      const sp = findLandSpotNear(mySet.x, mySet.y, 20, mySet.radius);
      if (sp) {
        h.tx = sp.x; h.ty = sp.y;
        h.carry = { type: isOre ? "ore" : "stone", amt: isOre ? 4 : 6 };
        h.thought = isOre ? "Prospecting ore" : "Quarrying stone";
        h.task = isOre ? "Mining" : "Building";
        h.taskTimer = 1.8;
        return;
      }
    }

    // 5. Explore or return to village hearth
    if (mySet) {
      const sp = findLandSpotNear(mySet.x, mySet.y, 8, mySet.radius * 0.9);
      if (sp) { h.tx = sp.x; h.ty = sp.y; }
      h.thought = `Living in ${mySet.name}`;
      h.task = h.role === "ruler" ? "Governing" : h.role === "scholar" ? "Studying stars" : "Exploring";
    } else {
      const sp = findLandSpotNear(h.x, h.y, 25, 110);
      if (sp) { h.tx = sp.x; h.ty = sp.y; }
      h.thought = "Roaming wild Earth";
      h.task = "Migrating";
    }
    h.taskTimer = rand(1.0, 2.5);
  }

  function stepAnimalBrain(a, dt) {
    a.wait -= dt;
    const dx = a.tx - a.x, dy = a.ty - a.y;
    const d = Math.hypot(dx, dy);
    if (d > 3) {
      a.moving = true;
      a.step += dt * (a.kind === "rabbit" ? 10 : 6);
      const nx = a.x + (dx / d) * a.speed * dt;
      const ny = a.y + (dy / d) * a.speed * dt;
      if (!isWaterAt(nx, ny)) { a.x = nx; a.y = ny; }
      else a.wait = 0;
      if (Math.abs(dx) > 0.2) a.dir = dx >= 0 ? 1 : -1;
    } else {
      a.moving = false;
      if (a.wait <= 0) {
        a.wait = rand(2.2, 5.5);
        const sp = findLandSpotNear(a.x, a.y, 18, 95);
        if (sp) { a.tx = sp.x; a.ty = sp.y; }
      }
    }
  }

  // ---------------- Simulation Tick ----------------
  function update(rawDt) {
    const dt = Math.min(rawDt, 0.05);
    const sdt = dt * (world.speed > 0 ? 1 : 0);
    world.shake = Math.max(0, world.shake - dt * 18);
    world.lightningFlash = Math.max(0, world.lightningFlash - dt * 3);

    if (sdt > 0) {
      world.simTime += sdt;
      if (world.dayCycle) world.tod = (world.tod + sdt * 0.0045) % 1;
      world.dayTime += sdt;
      if (world.dayTime >= 90) {
        world.dayTime -= 90;
        world.season = (world.season + 1) % 4;
        if (world.season === 0) world.year++;
      }

      // Settlement growth, building & expansion (natural slow pacing)
      for (const s of world.settlements) {
        s.birthTimer -= sdt;
        if (s.birthTimer <= 0) {
          s.birthTimer = rand(48, 72);
          const pop = world.entities.filter((e) => e.cat === "human" && e.settlementId === s.id).length;
          if (pop < 16 && s.food >= 16) {
            s.food -= 8;
            const role = s.era === 0 ? "gatherer" : pick(["gatherer", "farmer", "hunter", "builder"]);
            spawnHuman(s.x + rand(-18, 18), s.y + rand(-12, 16), role, s.id, s.countryId);
            s.progress += 3;
            advanceSettlementEra(s);
          }
        }
        s.buildTimer -= sdt;
        if (s.buildTimer <= 0) {
          s.buildTimer = rand(28, 45);
          trySettlementBuild(s);
        }
        s.expandTimer -= sdt;
        if (s.expandTimer <= 0) {
          s.expandTimer = rand(160, 240);
          trySettlementExpand(s);
        }
      }

      // Wildlife gentle ecology replenishment
      world.spawnAcc += sdt;
      if (world.spawnAcc >= 25) {
        world.spawnAcc = 0;
        const animals = world.entities.filter((e) => e.cat === "animal").length;
        if (animals < 65) {
          const sp = findLandSpotNear(world.camX, world.camY, 80, 340);
          if (sp) spawnAnimal(pick(["deer", "sheep", "rabbit", "boar", "bison"]), sp.x, sp.y);
        }
      }

      // Entities
      for (const e of world.entities) {
        if (e.dead) continue;
        if (e.cat === "human") stepHumanBrain(e, sdt);
        else if (e.cat === "animal") stepAnimalBrain(e, sdt);
        else if (e.cat === "flora" && e.burning > 0) {
          e.burning -= sdt;
          if (Math.random() < sdt * 8) {
            world.particles.push({ x: e.x + rand(-4, 4), y: e.y - 10, vx: rand(-6, 6), vy: -18, color: "#ff9836", life: 0.4, maxLife: 0.4, size: 2, grav: -10 });
          }
          if (e.burning <= 0) e.dead = true;
        }
      }
      world.entities = world.entities.filter((e) => !e.dead);

      // Birds & boats
      for (const b of world.birds) {
        b.x += b.vx * sdt; b.y += b.vy * sdt; b.phase += sdt * 7;
        if (Math.hypot(b.x - world.camX, b.y - world.camY) > 780) {
          b.x = world.camX - b.vx * 18;
          b.y = world.camY + rand(-260, 260);
        }
      }
      for (const bt of world.boats) {
        bt.p += sdt * 1.3;
        bt.x += Math.cos(bt.p * 0.4) * 8 * sdt;
        bt.y += Math.sin(bt.p * 0.8) * 3 * sdt;
      }
    }

    // Particles & meteors
    for (let i = world.meteors.length - 1; i >= 0; i--) {
      const m = world.meteors[i];
      m.t += dt;
      const u = clamp(m.t / m.dur, 0, 1);
      const cx = lerp(m.x, m.tx, u), cy = lerp(m.y, m.ty, u);
      world.particles.push({ x: cx, y: cy, vx: rand(-14, 14), vy: rand(-14, 14), color: "#ffae42", life: 0.3, maxLife: 0.3, size: 2, grav: 5 });
      if (u >= 1) {
        world.shake = 8;
        world.lightningFlash = 0.7;
        spawnBurst(m.tx, m.ty, "#f48836", 26, 70);
        world.entities = world.entities.filter((e) => !(e.cat === "flora" && dist(e.x, e.y, m.tx, m.ty) < 30));
        if (!isWaterAt(m.tx, m.ty)) spawnFlora("ore_rock", m.tx, m.ty);
        world.meteors.splice(i, 1);
      }
    }

    for (let i = world.particles.length - 1; i >= 0; i--) {
      const p = world.particles[i];
      p.life -= dt;
      if (p.life <= 0) { world.particles.splice(i, 1); continue; }
      if (p.kind !== "bolt") {
        p.vy += p.grav * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      }
    }

    world.saveAcc += dt;
    if (world.saveAcc >= 5.0) {
      world.saveAcc = 0;
      saveGame();
    }
  }

  // ---------------- Save / Load / Offline Background Progression ----------------
  function saveGame() {
    try {
      world.lastActiveAt = Date.now();
      const payload = {
        v: 2,
        savedAt: world.lastActiveAt,
        seed: world.seed,
        speed: world.speed,
        dayCycle: world.dayCycle,
        tod: world.tod,
        year: world.year,
        season: world.season,
        dayTime: world.dayTime,
        weather: world.weather,
        simTime: world.simTime,
        nextId: world.nextId,
        camX: world.camX,
        camY: world.camY,
        zoom: world.zoom,
        overrides: world.overrides,
        countries: world.countries,
        settlements: world.settlements,
        entities: world.entities,
        boats: world.boats,
        birds: world.birds,
        history: world.history,
      };
      localStorage.setItem(SAVE_KEY, JSON.stringify(payload));
    } catch (_) {}
  }

  function applyOfflineProgress(rawSec) {
    if (world.speed === 0) return;
    const elapsed = clamp(rawSec, 0, MAX_OFFLINE_SEC);
    if (elapsed < 10) return;

    const effSec = elapsed; // always natural 1x
    world.simTime += effSec;
    if (world.dayCycle) world.tod = (world.tod + effSec * 0.0045) % 1;
    world.dayTime += effSec;
    while (world.dayTime >= 90) {
      world.dayTime -= 90;
      world.season = (world.season + 1) % 4;
      if (world.season === 0) world.year++;
    }

    // If still wandering nomads with no settlement, found the first camp only after 45s+
    if (world.settlements.length === 0 && effSec >= 45) {
      const firstH = world.entities.find((e) => e.cat === "human");
      if (firstH) foundSettlement(firstH, firstH.x, firstH.y);
    }

    let totalBirths = 0;
    let totalEraUps = 0;
    for (const s of world.settlements) {
      const startEra = s.era;
      const members = world.entities.filter((e) => e.cat === "human" && e.settlementId === s.id);
      const cycles = effSec / 28;
      s.wood += Math.round(cycles * Math.max(1, members.length * 0.45));
      s.food += Math.round(cycles * Math.max(1, members.length * 0.55));
      s.stone += Math.round(cycles * Math.max(0.4, members.length * 0.25));
      if (s.era >= 2) s.ore += Math.round(cycles * 0.35);
      s.progress += cycles * (0.4 + members.length * 0.15);
      advanceSettlementEra(s);
      if (s.era > startEra) totalEraUps++;

      const newPop = Math.min(Math.max(0, 16 - members.length), Math.floor(effSec / 180));
      for (let i = 0; i < newPop; i++) {
        spawnHuman(s.x + rand(-18, 18), s.y + rand(-14, 16), pick(ROLES.slice(1, 5)), s.id, s.countryId);
        totalBirths++;
      }
      const builds = Math.min(4, Math.floor(effSec / 120));
      for (let i = 0; i < builds; i++) trySettlementBuild(s);
      if (effSec > 300) trySettlementExpand(s);
    }

    const mins = elapsed < 60 ? `${Math.round(elapsed)}s` : `${Math.floor(elapsed / 60)}m`;
    toast(`Away ${mins}: ${world.settlements.length} settlements · +${totalBirths} people${totalEraUps ? ` · ${totalEraUps} era ups` : ""}`, true);
    saveGame();
  }

  function loadGame() {
    let raw = null;
    try { raw = localStorage.getItem(SAVE_KEY); } catch (_) { return false; }
    if (!raw) return false;
    try {
      const d = JSON.parse(raw);
      if (!d || d.v !== 2 || !Array.isArray(d.entities)) return false;
      Object.assign(world, {
        seed: d.seed, speed: d.speed === 0 ? 0 : 1, dayCycle: d.dayCycle ?? true,
        tod: d.tod ?? 0.34, year: d.year || 1, season: d.season || 0,
        dayTime: d.dayTime || 0, weather: d.weather || "clear",
        simTime: d.simTime || 0, nextId: d.nextId || 100,
        camX: d.camX || 0, camY: d.camY || 0, zoom: d.zoom || 1.35,
        overrides: d.overrides || {}, countries: d.countries || [],
        settlements: d.settlements || [], entities: d.entities || [],
        boats: d.boats || [], birds: d.birds || [], history: d.history || [],
      });
      const elapsed = (Date.now() - (d.savedAt || Date.now())) / 1000;
      if (elapsed >= 10) applyOfflineProgress(elapsed);
      world.lastActiveAt = Date.now();
      return true;
    } catch (_) {
      return false;
    }
  }

  function clearSave() {
    try { localStorage.removeItem(SAVE_KEY); } catch (_) {}
  }

  global.TerraEngine = {
    TILE, CHUNK_TILES, OCEAN_CELL, FOOTPRINT, BIOME, BIOME_NAME, BIOME_COLORS, ERAS, SEASONS, POSSIBLE_LAWS,
    world, hash2, sampleTerrain, isWaterTile, isWaterAt, getOceanLabel, getFootprint, canPlaceBuilding,
    spawnFlora, spawnBuilding, spawnHuman, spawnAnimal, spawnBurst,
    foundCountry, foundSettlement, getCountry, getSettlement,
    initWorld, update, saveGame, loadGame, clearSave, applyOfflineProgress, logHistory,
  };
})(window);
