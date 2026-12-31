/* =====================================================================
   Terra Pixel 2.1 — Seamless Macro ImageData Rendering, Smooth Zoom,
   Clean SVG UI & Infinite Earth Sandbox
   ===================================================================== */
(() => {
  "use strict";

  const E = window.TerraEngine;
  const W = E.world;
  const TILE = E.TILE;
  const CT = E.CHUNK_TILES;
  const CHUNK_PX = TILE * CT; // 256 logical px per chunk

  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d", { alpha: false });
  const sprites = window.TerraSprites.buildSprites();

  // Reusable seamless offscreen buffer for zoomed-out Atlas rendering (ZERO grid seams!)
  const macroCanvas = document.createElement("canvas");
  const macroCtx = macroCanvas.getContext("2d", { alpha: false });
  let macroImg = null;
  let lastMacroKey = "";

  // DOM
  const stTime = document.getElementById("stTime");
  const stEra = document.getElementById("stEra");
  const stPop = document.getElementById("stPop");
  const btnPause = document.getElementById("btnPause");
  const icoPause = document.getElementById("icoPause");
  const icoPlay = document.getElementById("icoPlay");
  const btnAtlas = document.getElementById("btnAtlas");
  const btnMore = document.getElementById("btnMore");
  const menuPop = document.getElementById("menuPop");
  const lblDay = document.getElementById("lblDay");
  const lblSound = document.getElementById("lblSound");
  const subbar = document.getElementById("subbar");
  const inspector = document.getElementById("inspector");
  const inspTitle = document.getElementById("inspTitle");
  const inspSub = document.getElementById("inspSub");
  const inspBody = document.getElementById("inspBody");
  const chronicle = document.getElementById("chronicle");
  const chronSub = document.getElementById("chronSub");
  const chronBody = document.getElementById("chronBody");
  const toastsEl = document.getElementById("toasts");

  // Chunk canvas LRU cache
  const chunkCache = new Map();
  const MAX_CHUNKS = 180;

  // Clean 5-group tool bar (zero emojis!)
  const TOOL_VARS = {
    inspect: [],
    life: [
      { kind: "human", id: "nomad", label: "Nomad" },
      { kind: "human", id: "gatherer", label: "Gatherer" },
      { kind: "human", id: "hunter", label: "Hunter" },
      { kind: "human", id: "farmer", label: "Farmer" },
      { kind: "human", id: "builder", label: "Builder" },
      { kind: "animal", id: "deer", label: "Deer" },
      { kind: "animal", id: "sheep", label: "Sheep" },
      { kind: "animal", id: "rabbit", label: "Rabbit" },
      { kind: "animal", id: "bison", label: "Bison" },
      { kind: "animal", id: "wolf", label: "Wolf" },
      { kind: "animal", id: "bear", label: "Bear" },
      { kind: "animal", id: "bird", label: "Bird" },
    ],
    nature: [
      { kind: "flora", id: "oak", label: "Oak" },
      { kind: "flora", id: "pine", label: "Pine" },
      { kind: "flora", id: "jungle", label: "Jungle" },
      { kind: "flora", id: "palm", label: "Palm" },
      { kind: "flora", id: "berry", label: "Berry" },
      { kind: "flora", id: "ore_rock", label: "Ore" },
      { kind: "terrain", id: E.BIOME.GRASS, label: "Grass" },
      { kind: "terrain", id: E.BIOME.FOREST, label: "Forest" },
      { kind: "terrain", id: E.BIOME.SHALLOW, label: "Water" },
      { kind: "terrain", id: E.BIOME.DESERT, label: "Desert" },
      { kind: "terrain", id: E.BIOME.ROCK, label: "Rock" },
      { kind: "terrain", id: E.BIOME.ROAD, label: "Road" },
    ],
    build: [
      { kind: "build", id: "campfire", label: "Campfire" },
      { kind: "build", id: "tent", label: "Tent" },
      { kind: "build", id: "hut", label: "Hut" },
      { kind: "build", id: "farm", label: "Farm" },
      { kind: "build", id: "house", label: "House" },
      { kind: "build", id: "windmill", label: "Windmill" },
      { kind: "build", id: "market", label: "Market" },
      { kind: "build", id: "castle", label: "Castle" },
      { kind: "build", id: "factory", label: "Factory" },
      { kind: "build", id: "solar", label: "Solar" },
      { kind: "build", id: "lighthouse", label: "Beacon" },
    ],
    world: [
      { kind: "weather", id: "clear", label: "Clear" },
      { kind: "weather", id: "rain", label: "Rain" },
      { kind: "weather", id: "snow", label: "Snow" },
      { kind: "weather", id: "storm", label: "Storm" },
      { kind: "power", id: "bless", label: "Blessing" },
      { kind: "power", id: "nation", label: "New Tribe" },
      { kind: "power", id: "lightning", label: "Lightning" },
      { kind: "power", id: "meteor", label: "Meteor" },
    ],
  };

  let toolCat = "inspect";
  const activeSub = {
    life: { kind: "human", id: "nomad" },
    nature: { kind: "flora", id: "oak" },
    build: { kind: "build", id: "hut" },
    world: { kind: "weather", id: "rain" },
  };
  let selected = null;
  let soundOn = false;
  let audioCtx = null;
  let vw = 1280, vh = 720, dpr = 1;
  let hudAcc = 0;

  // Smooth interpolated camera target!
  let targetCamX = 0;
  let targetCamY = 0;
  let targetZoom = 1.45;

  // Screen rain/snow droplets & drifting cloud shadows
  const drops = Array.from({ length: 120 }, () => ({ x: Math.random(), y: Math.random(), s: 0.4 + Math.random() * 0.5 }));
  const clouds = Array.from({ length: 8 }, () => ({ x: (Math.random() - 0.5) * 2400, y: (Math.random() - 0.5) * 1400, w: 140 + Math.random() * 200, h: 48 + Math.random() * 72, spd: 8 + Math.random() * 10 }));

  function showToast(msg, milestone = false) {
    const d = document.createElement("div");
    d.className = "toast" + (milestone ? " milestone" : "");
    d.textContent = msg;
    toastsEl.appendChild(d);
    while (toastsEl.children.length > 3) toastsEl.firstChild.remove();
    setTimeout(() => d.remove(), milestone ? 4200 : 2800);
  }
  W.onToast = showToast;
  W.onTerrainChange = () => {
    chunkCache.clear();
    lastMacroKey = "";
  };

  function initAudio() {
    if (!audioCtx && (window.AudioContext || window.webkitAudioContext)) {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (audioCtx && audioCtx.state === "suspended") audioCtx.resume().catch(() => {});
  }
  function beep(f, dur = 0.06, type = "triangle", vol = 0.035) {
    if (!soundOn || !audioCtx) return;
    const now = audioCtx.currentTime;
    const o = audioCtx.createOscillator(), g = audioCtx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, now);
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    o.connect(g).connect(audioCtx.destination);
    o.start(now); o.stop(now + dur + 0.01);
  }

  // ---------------- Chunk Canvas Builder ----------------
  function getChunk(cx, cy) {
    const key = `${W.seed}:${cx},${cy}`;
    let c = chunkCache.get(key);
    if (c) return c;

    if (chunkCache.size >= MAX_CHUNKS) {
      chunkCache.delete(chunkCache.keys().next().value);
    }

    c = document.createElement("canvas");
    c.width = CHUNK_PX;
    c.height = CHUNK_PX;
    const x = c.getContext("2d", { alpha: false });
    x.imageSmoothingEnabled = false;

    const baseTx = cx * CT;
    const baseTy = cy * CT;
    // Collect nearby buildings once per chunk for fast tree clearing
    const nearbyBlds = [];
    const cMinX = cx * CHUNK_PX - 48, cMaxX = (cx + 1) * CHUNK_PX + 48;
    const cMinY = cy * CHUNK_PX - 48, cMaxY = (cy + 1) * CHUNK_PX + 48;
    for (const e of W.entities) {
      if (e.cat === "building" && e.x >= cMinX && e.x <= cMaxX && e.y >= cMinY && e.y <= cMaxY) {
        nearbyBlds.push({ x: e.x, y: e.y, r: E.getFootprint(e.kind) + 12 });
      }
    }

    for (let ly = 0; ly < CT; ly++) {
      for (let lx = 0; lx < CT; lx++) {
        const tx = baseTx + lx;
        const ty = baseTy + ly;
        const t = E.sampleTerrain(tx, ty);
        const h = E.hash2(tx, ty, W.seed + 19);
        const pal = E.BIOME_COLORS[t.biome];
        const col = pal[h < 0.34 ? 0 : h < 0.7 ? 1 : 2];
        let rr = col[0], gg = col[1], bb = col[2];

        // Subtle NW sunlit relief shading on hills, rock & snow peaks
        if (!t.isWater && t.elev > 0.62) {
          const nw = E.sampleTerrain(tx - 1, ty - 1).elev;
          const ds = Math.max(-16, Math.min(16, Math.round((t.elev - nw) * 260)));
          rr = Math.max(0, Math.min(255, rr + ds));
          gg = Math.max(0, Math.min(255, gg + ds));
          bb = Math.max(0, Math.min(255, bb + ds));
        }
        x.fillStyle = `rgb(${rr},${gg},${bb})`;
        x.fillRect(lx * TILE, ly * TILE, TILE, TILE);

        if (t.biome === E.BIOME.GRASS) {
          if (h > 0.72) { x.fillStyle = "#528246"; x.fillRect(lx * TILE + 3, ly * TILE + 10, 2, 2); x.fillRect(lx * TILE + 4, ly * TILE + 9, 1, 1); }
          if (h > 0.88) { x.fillStyle = "#76a858"; x.fillRect(lx * TILE + 9, ly * TILE + 6, 3, 2); }
          if (h > 0.94) {
            const fc = h > 0.975 ? "#f4d86c" : h > 0.96 ? "#e8b4d8" : "#f4f0dc";
            x.fillStyle = fc; x.fillRect(lx * TILE + 10, ly * TILE + 5, 2, 2);
          }
        } else if (t.biome === E.BIOME.FOREST || t.biome === E.BIOME.JUNGLE) {
          if (h > 0.74) { x.fillStyle = "rgba(32,68,36,0.45)"; x.fillRect(lx * TILE + 2, ly * TILE + 4, 5, 4); }
          if (h > 0.92) { x.fillStyle = "#c8584a"; x.fillRect(lx * TILE + 7, ly * TILE + 11, 2, 2); }
        } else if (t.biome === E.BIOME.DESERT || t.biome === E.BIOME.MESA) {
          if (h > 0.76) { x.fillStyle = "rgba(164,128,72,0.5)"; x.fillRect(lx * TILE + 2, ly * TILE + 9, 8, 1); }
          if (h > 0.91) { x.fillStyle = "rgba(236,214,158,0.6)"; x.fillRect(lx * TILE + 5, ly * TILE + 8, 6, 1); }
          if (h > 0.96) { x.fillStyle = "#98744e"; x.fillRect(lx * TILE + 11, ly * TILE + 12, 2, 2); }
        } else if (t.biome === E.BIOME.SHALLOW) {
          if (h > 0.80) { x.fillStyle = "rgba(222,246,252,0.38)"; x.fillRect(lx * TILE + 3, ly * TILE + 7, 5, 1); }
          if (h < 0.14) { x.fillStyle = "rgba(36,96,124,0.32)"; x.fillRect(lx * TILE + 6, ly * TILE + 10, 4, 2); }
        } else if (t.biome === E.BIOME.BEACH) {
          if (E.isWaterTile(tx, ty + 1)) {
            x.fillStyle = "#9c8862"; x.fillRect(lx * TILE, ly * TILE + TILE - 4, TILE, 2);
            x.fillStyle = "#e8f6fa"; x.fillRect(lx * TILE, ly * TILE + TILE - 2, TILE, 2);
          } else if (h > 0.86) {
            x.fillStyle = "#c8b282"; x.fillRect(lx * TILE + 6, ly * TILE + 10, 3, 1);
          }
        } else if (t.biome === E.BIOME.ROCK) {
          if (h > 0.68) { x.fillStyle = "#5c626e"; x.fillRect(lx * TILE + 3, ly * TILE + 6, 5, 2); }
          if (h > 0.88) { x.fillStyle = "#c6cad2"; x.fillRect(lx * TILE + 8, ly * TILE + 4, 3, 2); }
        } else if (t.biome === E.BIOME.SNOW) {
          if (h > 0.82) { x.fillStyle = "#b8cbe0"; x.fillRect(lx * TILE + 3, ly * TILE + 8, 7, 2); }
        } else if (t.biome === E.BIOME.ROAD) {
          // Crisp cobblestone speckles
          x.fillStyle = "#8a8276";
          x.fillRect(lx * TILE + 3, ly * TILE + 4, 4, 3);
          x.fillRect(lx * TILE + 9, ly * TILE + 9, 4, 3);
          x.fillStyle = "#bab2a4";
          x.fillRect(lx * TILE + 4, ly * TILE + 4, 2, 1);
          x.fillRect(lx * TILE + 10, ly * TILE + 9, 2, 1);
        }

        if (!t.isWater && t.biome !== E.BIOME.ROAD) {
          const wx = tx * TILE + TILE * 0.5;
          const wy = ty * TILE + TILE * 0.5;
          let blocked = false;
          for (let i = 0; i < nearbyBlds.length; i++) {
            const b = nearbyBlds[i];
            if (Math.hypot(wx - b.x, wy - b.y) < b.r) { blocked = true; break; }
          }
          if (!blocked) {
            const fh = E.hash2(tx * 3, ty * 7, W.seed + 51);
            let sp = null;
            if (t.biome === E.BIOME.FOREST && fh > 0.74) sp = fh > 0.92 ? sprites.maple : sprites.oak;
            else if (t.biome === E.BIOME.JUNGLE && fh > 0.68) sp = sprites.jungle;
            else if (t.biome === E.BIOME.TAIGA && fh > 0.76) sp = sprites.pine;
            else if (t.biome === E.BIOME.GRASS && fh > 0.95) sp = fh > 0.985 ? sprites.berry : sprites.oak;
            else if (t.biome === E.BIOME.SAVANNA && fh > 0.96) sp = sprites.oak;
            else if (t.biome === E.BIOME.BEACH && fh > 0.94) sp = sprites.palm;
            else if ((t.biome === E.BIOME.DESERT || t.biome === E.BIOME.MESA) && fh > 0.96) sp = sprites.cactus;
            else if (t.biome === E.BIOME.ROCK && fh > 0.93) sp = fh > 0.965 ? sprites.ore_rock : sprites.boulder;

            if (sp) {
              x.fillStyle = "rgba(22,30,28,0.2)";
              x.fillRect(lx * TILE + 4, ly * TILE + 12, 10, 3);
              x.drawImage(sp, Math.round(lx * TILE + TILE / 2 - sp.width / 2), Math.round(ly * TILE + TILE - sp.height + 2));
            }
          }
        }
      }
    }

    chunkCache.set(key, c);
    return c;
  }

  // ---------------- Coordinate & Smooth Zoom Helpers ----------------
  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    vw = window.innerWidth;
    vh = window.innerHeight;
    canvas.width = Math.floor(vw * dpr);
    canvas.height = Math.floor(vh * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    lastMacroKey = "";
  }

  function screenToWorld(sx, sy, z = W.zoom, cx = W.camX, cy = W.camY) {
    return {
      x: (sx - vw / 2) / z + cx,
      y: (sy - vh / 2) / z + cy,
    };
  }

  function zoomTargetAt(sx, sy, factor, instant = false) {
    const clampedZ = Math.max(0.06, Math.min(5.0, targetZoom * factor));
    const before = screenToWorld(sx, sy, targetZoom, targetCamX, targetCamY);
    targetZoom = clampedZ;
    targetCamX = before.x - (sx - vw / 2) / targetZoom;
    targetCamY = before.y - (sy - vh / 2) / targetZoom;
    if (instant) {
      W.zoom = targetZoom;
      W.camX = targetCamX;
      W.camY = targetCamY;
    }
  }

  // ---------------- Seamless Macro ImageData Renderer (ZERO Grid Lines!) ----------------
  function renderMacroBuffer() {
    // One crisp ImageData pixel per 3 screen pixels (~smooth 60fps & zero hairline seams!)
    const scale = 3;
    const mw = Math.max(64, Math.ceil(vw / scale));
    const mh = Math.max(40, Math.ceil(vh / scale));
    const key = `${W.seed}:${mw}x${mh}:${Math.round(W.camX * W.zoom)}:${Math.round(W.camY * W.zoom)}:${W.zoom.toFixed(3)}`;

    if (key !== lastMacroKey) {
      if (macroCanvas.width !== mw || macroCanvas.height !== mh || !macroImg) {
        macroCanvas.width = mw;
        macroCanvas.height = mh;
        macroImg = macroCtx.createImageData(mw, mh);
      }
      const data = macroImg.data;
      const invZ = scale / W.zoom;
      const startWx = W.camX - (vw * 0.5) / W.zoom;
      const startWy = W.camY - (vh * 0.5) / W.zoom;

      let p = 0;
      for (let py = 0; py < mh; py++) {
        const ty = Math.floor((startWy + py * invZ) / TILE);
        for (let px = 0; px < mw; px++) {
          const tx = Math.floor((startWx + px * invZ) / TILE);
          const t = E.sampleTerrain(tx, ty);
          const col = E.BIOME_COLORS[t.biome][1];
          // Subtle natural elevation shading so continents pop like a real satellite map!
          const shade = t.isWater ? 0 : Math.round((t.elev - 0.62) * 28);
          data[p++] = Math.max(0, Math.min(255, col[0] + shade));
          data[p++] = Math.max(0, Math.min(255, col[1] + shade));
          data[p++] = Math.max(0, Math.min(255, col[2] + shade));
          data[p++] = 255;
        }
      }
      macroCtx.putImageData(macroImg, 0, 0);
      lastMacroKey = key;
    }

    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(macroCanvas, 0, 0, vw, vh);
    ctx.restore();
  }

  function renderChunks() {
    const minCx = Math.floor((W.camX - vw / 2 / W.zoom) / CHUNK_PX) - 1;
    const maxCx = Math.floor((W.camX + vw / 2 / W.zoom) / CHUNK_PX) + 1;
    const minCy = Math.floor((W.camY - vh / 2 / W.zoom) / CHUNK_PX) - 1;
    const maxCy = Math.floor((W.camY + vh / 2 / W.zoom) / CHUNK_PX) + 1;

    // Draw directly in screen space with integer edges so zooming NEVER creates hairlines!
    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = W.zoom < 0.7;
    for (let cy = minCy; cy <= maxCy; cy++) {
      for (let cx = minCx; cx <= maxCx; cx++) {
        const sx0 = Math.floor((cx * CHUNK_PX - W.camX) * W.zoom + vw / 2);
        const sy0 = Math.floor((cy * CHUNK_PX - W.camY) * W.zoom + vh / 2);
        const sx1 = Math.floor(((cx + 1) * CHUNK_PX - W.camX) * W.zoom + vw / 2);
        const sy1 = Math.floor(((cy + 1) * CHUNK_PX - W.camY) * W.zoom + vh / 2);
        ctx.drawImage(getChunk(cx, cy), sx0, sy0, sx1 - sx0, sy1 - sy0);
      }
    }
    ctx.restore();
  }

  function renderWorld() {
    // 1. Seamless Macro Atlas (< 0.42x) OR Crisp Pixel Chunks (>= 0.42x)
    if (W.zoom < 0.42) renderMacroBuffer();
    else renderChunks();

    ctx.save();
    if (W.shake > 0.2) ctx.translate((Math.random() - 0.5) * W.shake * 2, (Math.random() - 0.5) * W.shake * 2);
    ctx.translate(vw / 2, vh / 2);
    ctx.scale(W.zoom, W.zoom);
    ctx.translate(-W.camX, -W.camY);

    // 2. Country Territory Borders
    if (W.zoom < 1.8) {
      for (const s of W.settlements) {
        const c = E.getCountry(s.countryId);
        if (!c) continue;
        ctx.save();
        ctx.fillStyle = c.color + (W.zoom < 0.45 ? "30" : "18");
        ctx.strokeStyle = c.color + (W.zoom < 0.45 ? "cc" : "70");
        ctx.lineWidth = Math.max(1.2, 1.8 / W.zoom);
        ctx.setLineDash([7 / Math.max(0.2, W.zoom), 5 / Math.max(0.2, W.zoom)]);
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.radius * (W.zoom < 0.35 ? 1.55 : 1.1), 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }

    // 3. Detailed Sprites (when zoomed close enough)
    if (W.zoom >= 0.42) {
      ctx.imageSmoothingEnabled = false;
      const pad = 120;
      const vMinX = W.camX - vw / 2 / W.zoom - pad;
      const vMaxX = W.camX + vw / 2 / W.zoom + pad;
      const vMinY = W.camY - vh / 2 / W.zoom - pad;
      const vMaxY = W.camY + vh / 2 / W.zoom + pad;

      const windAmp = W.weather === "storm" ? 2.4 : W.weather === "rain" ? 1.5 : 0.85;

      // Animated boats with gentle bob, sail sway & wake ripples
      for (const bt of W.boats) {
        if (bt.x < vMinX || bt.x > vMaxX || bt.y < vMinY || bt.y > vMaxY) continue;
        const bob = Math.sin(bt.p * 1.4) * 1.6;
        const wakeA = 0.25 + (Math.sin(W.simTime * 3 + bt.p) + 1) * 0.14;
        ctx.fillStyle = `rgba(220,246,252,${wakeA})`;
        ctx.fillRect(Math.round(bt.x - 10), Math.round(bt.y + 4), 20, 1);
        ctx.fillRect(Math.round(bt.x - 14), Math.round(bt.y + 6), 8, 1);
        const sp = sprites.boat;
        ctx.save();
        ctx.translate(Math.round(bt.x), Math.round(bt.y + bob));
        ctx.rotate(Math.sin(bt.p * 1.1) * 0.06);
        ctx.drawImage(sp, -Math.round(sp.width / 2), -Math.round(sp.height / 2));
        ctx.restore();
      }

      const vis = [];
      for (const e of W.entities) {
        if (e.x >= vMinX && e.x <= vMaxX && e.y >= vMinY && e.y <= vMaxY) vis.push(e);
      }
      vis.sort((a, b) => a.y - b.y);

      const sun = Math.sin((W.tod - 0.15) * Math.PI * 2);
      const night = Math.max(0, Math.min(1, (-sun + 0.15) * 0.85));

      for (const e of vis) {
        if (e.cat === "flora") {
          const sp = sprites[e.kind];
          if (!sp) continue;
          const isTree = ["oak", "pine", "jungle", "maple", "palm"].includes(e.kind);
          const sway = isTree ? Math.sin(W.simTime * 1.6 + e.phase) * windAmp : 0;
          ctx.fillStyle = "rgba(22,30,28,0.22)";
          ctx.fillRect(Math.round(e.x - 5 + sway * 0.35), Math.round(e.y - 1), 10, 3);
          ctx.save();
          ctx.translate(Math.round(e.x), Math.round(e.y + 2));
          if (isTree) ctx.transform(1, 0, sway * 0.032, 1, 0, 0);
          ctx.drawImage(sp, -Math.round(sp.width / 2), -sp.height);
          ctx.restore();
        } else if (e.cat === "building") {
          const sp = sprites[e.kind];
          if (!sp) continue;
          ctx.fillStyle = "rgba(22,28,28,0.25)";
          ctx.beginPath(); ctx.ellipse(e.x, e.y + 1, sp.width * 0.42, 4, 0, 0, Math.PI * 2); ctx.fill();
          ctx.drawImage(sp, Math.round(e.x - sp.width / 2), Math.round(e.y - sp.height + 4));

          // Animated Campfire flame flicker + rising embers
          if (e.kind === "campfire") {
            const flk = Math.sin(W.simTime * 14 + e.phase);
            ctx.fillStyle = flk > 0 ? "#ffea8a" : "#f4a438";
            ctx.fillRect(Math.round(e.x - 1), Math.round(e.y - 7 - Math.abs(flk) * 1.8), 2, 3);
            if (Math.random() < 0.09) {
              W.particles.push({
                x: e.x + (Math.random() - 0.5) * 4, y: e.y - 7,
                vx: (Math.random() - 0.5) * 10, vy: -18 - Math.random() * 10,
                color: Math.random() < 0.5 ? "#ffb84c" : "#ffe680",
                life: 0.65, maxLife: 0.65, size: 1, grav: -8,
              });
            }
          }

          // Animated Windmill rotating wooden sails
          if (e.kind === "windmill") {
            ctx.save();
            ctx.translate(e.x, e.y - 20);
            ctx.rotate(W.simTime * 1.4 + e.phase);
            for (let k = 0; k < 4; k++) {
              ctx.rotate(Math.PI / 2);
              ctx.fillStyle = "#4d3424"; ctx.fillRect(-1, 0, 2, 13);
              ctx.fillStyle = "#f2ecda"; ctx.fillRect(1, 3, 3, 9);
            }
            ctx.restore();
          }

          // Fluttering Castle banner flag
          if (e.kind === "castle") {
            const wave = Math.sin(W.simTime * 5 + e.phase) * 1.6;
            ctx.fillStyle = "#df4a44";
            ctx.fillRect(Math.round(e.x - 1), Math.round(e.y - 34), 4, 2);
            ctx.fillRect(Math.round(e.x + 2), Math.round(e.y - 34 + wave * 0.5), 3, 2);
          }

          // Pulsing Lighthouse beacon glow (day & night)
          if (e.kind === "lighthouse") {
            const pulse = 0.55 + (Math.sin(W.simTime * 3 + e.phase) + 1) * 0.22;
            ctx.fillStyle = `rgba(255,244,166,${pulse * 0.65})`;
            ctx.beginPath(); ctx.arc(e.x, e.y - 26, 4 + pulse * 2, 0, Math.PI * 2); ctx.fill();
          }

          if (night > 0.12) {
            if (["campfire", "house", "hut", "castle", "solar", "market"].includes(e.kind)) {
              const flick = Math.sin(W.simTime * 9 + e.phase) * 2.5;
              const rad = (e.kind === "campfire" ? 30 : 22) + (e.kind === "campfire" ? flick : 0);
              const g = ctx.createRadialGradient(e.x, e.y - 6, 1, e.x, e.y - 6, rad);
              g.addColorStop(0, `rgba(255,212,110,${0.42 * night})`);
              g.addColorStop(1, "rgba(255,140,40,0)");
              ctx.fillStyle = g;
              ctx.beginPath(); ctx.arc(e.x, e.y - 6, rad, 0, Math.PI * 2); ctx.fill();
            } else if (e.kind === "lighthouse") {
              ctx.save();
              ctx.translate(e.x, e.y - 26);
              ctx.rotate(W.simTime * 1.1);
              const g = ctx.createLinearGradient(0, 0, 125, 0);
              g.addColorStop(0, `rgba(255,244,166,${0.48 * night})`);
              g.addColorStop(1, "rgba(255,244,166,0)");
              ctx.fillStyle = g;
              ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(125, -18); ctx.lineTo(125, 18); ctx.closePath(); ctx.fill();
              ctx.restore();
            }
          }
          if ((e.kind === "campfire" || e.kind === "factory") && Math.random() < (e.kind === "factory" ? 0.12 : 0.06)) {
            W.particles.push({
              x: e.x + (e.kind === "factory" ? -8 : 0),
              y: e.y - (e.kind === "factory" ? 27 : 10),
              vx: 4 + Math.random() * 5, vy: -12 - Math.random() * 6,
              color: e.kind === "factory" ? "rgba(182,188,198,0.52)" : "rgba(220,224,230,0.44)",
              life: 1.25, maxLife: 1.25, size: e.kind === "factory" ? 3 : 2, grav: -4,
            });
          }
        } else if (e.cat === "animal") {
          const sp = sprites[e.kind];
          if (!sp) continue;
          const moving = Boolean(e.moving);
          const breathe = moving ? 0 : Math.sin(W.simTime * 3.2 + e.id) * 0.04;
          const hop = moving ? Math.abs(Math.sin(e.step)) * (e.kind === "rabbit" ? 3.2 : 1.5) : 0;
          const tilt = moving ? Math.sin(e.step) * 0.08 : 0;
          ctx.fillStyle = "rgba(20,28,28,0.26)";
          ctx.beginPath(); ctx.ellipse(e.x, e.y + 1, 5, 2, 0, 0, Math.PI * 2); ctx.fill();
          ctx.save();
          ctx.translate(Math.round(e.x), Math.round(e.y + 2 - hop));
          if (e.dir < 0) ctx.scale(-1, 1);
          ctx.rotate(tilt);
          ctx.scale(1 - breathe * 0.5, 1 + breathe);
          ctx.drawImage(sp, -Math.round(sp.width / 2), -sp.height);
          ctx.restore();
        } else if (e.cat === "human") {
          const moving = Boolean(e.moving);
          const frame = moving ? (Math.floor(e.step) & 1) : 0;
          const sp = sprites[`h_${e.role}_${frame}`] || sprites.h_nomad_0;
          const bob = moving ? Math.abs(Math.sin(e.step)) * 1.4 : Math.sin(W.simTime * 2.8 + e.id) * 0.35;
          const tilt = moving ? Math.sin(e.step) * 0.07 : 0;
          ctx.fillStyle = "rgba(20,28,28,0.28)";
          ctx.beginPath(); ctx.ellipse(e.x, e.y + 1, 3.8, 1.8, 0, 0, Math.PI * 2); ctx.fill();
          ctx.save();
          ctx.translate(Math.round(e.x), Math.round(e.y + 2 - bob));
          if (e.dir < 0) ctx.scale(-1, 1);
          ctx.rotate(tilt);
          ctx.drawImage(sp, -Math.round(sp.width / 2), -sp.height);
          ctx.restore();
          // Tiny carried resource bundle dot when hauling back to village!
          if (e.carry) {
            ctx.fillStyle = e.carry.type === "food" ? "#e8c852" : e.carry.type === "wood" ? "#9c6c42" : "#a8b0bc";
            ctx.fillRect(Math.round(e.x - 2), Math.round(e.y - 18 - bob), 4, 3);
          }
          // Subtle foot dust puff while walking
          if (moving && Math.random() < 0.05) {
            W.particles.push({ x: e.x, y: e.y + 1, vx: (Math.random() - 0.5) * 8, vy: -5, color: "rgba(218,210,186,0.45)", life: 0.35, maxLife: 0.35, size: 1, grav: 12 });
          }
          if (selected && selected.id === e.id) {
            ctx.strokeStyle = "#e8c468";
            ctx.lineWidth = 1;
            ctx.strokeRect(Math.round(e.x - 6), Math.round(e.y - 15), 12, 17);
          }
        }
      }

      // Birds with animated wing-flapping silhouette!
      for (const b of W.birds) {
        if (b.x < vMinX || b.x > vMaxX || b.y < vMinY || b.y > vMaxY) continue;
        const flap = Math.sin(b.phase * 1.8);
        const by = b.y - b.alt + flap * 2.2;
        ctx.fillStyle = "rgba(20,26,30,0.14)";
        ctx.beginPath(); ctx.ellipse(b.x, b.y, 3.5, 1.4, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = "#f2f5fa";
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(b.x - 4, by - flap * 2.6);
        ctx.lineTo(b.x, by + 0.6);
        ctx.lineTo(b.x + 4, by - flap * 2.6);
        ctx.stroke();
      }

      for (const m of W.meteors) {
        const u = Math.min(1, m.t / m.dur);
        const cx = m.x + (m.tx - m.x) * u, cy = m.y + (m.ty - m.y) * u;
        ctx.fillStyle = "#ffae42";
        ctx.beginPath(); ctx.arc(cx, cy, 6, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#fff2c2";
        ctx.beginPath(); ctx.arc(cx, cy, 3, 0, Math.PI * 2); ctx.fill();
      }
      for (const p of W.particles) {
        if (p.kind === "bolt") {
          ctx.strokeStyle = `rgba(255,250,196,${p.life / p.maxLife})`;
          ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(p.x + 12, p.y - 120); ctx.lineTo(p.x - 6, p.y - 55); ctx.lineTo(p.x, p.y); ctx.stroke();
        } else {
          ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
          ctx.fillStyle = p.color;
          ctx.fillRect(p.x, p.y, p.size, p.size);
        }
      }
      ctx.globalAlpha = 1;
    }

    // 4. Subtle drifting cloud shadows
    if (W.zoom >= 0.3 && W.zoom <= 2.2) {
      ctx.fillStyle = W.weather === "storm" ? "rgba(20,28,38,0.22)" : "rgba(255,255,255,0.08)";
      for (const cl of clouds) {
        ctx.beginPath();
        ctx.ellipse(cl.x + W.camX * 0.2, cl.y + W.camY * 0.2, cl.w, cl.h, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();

    // 5. Clean Non-Overlapping Screen-Space Labels
    ctx.save();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const placedBoxes = [];

    function canPlace(x, y, w, h) {
      if (x < 40 || x > vw - 40 || y < 52 || y > vh - 72) return false;
      for (const b of placedBoxes) {
        if (Math.abs(x - b.x) < (w + b.w) * 0.5 + 14 && Math.abs(y - b.y) < (h + b.h) * 0.5 + 10) return false;
      }
      placedBoxes.push({ x, y, w, h });
      return true;
    }

    // Ocean names (widely spaced, zero overlap!)
    if (W.zoom < 0.36) {
      const cellW = (E.OCEAN_CELL || 220) * TILE;
      const cx0 = Math.floor((W.camX - vw / 2 / W.zoom) / cellW);
      const cx1 = Math.floor((W.camX + vw / 2 / W.zoom) / cellW);
      const cy0 = Math.floor((W.camY - vh / 2 / W.zoom) / cellW);
      const cy1 = Math.floor((W.camY + vh / 2 / W.zoom) / cellW);
      ctx.font = "italic 600 12px system-ui, sans-serif";
      ctx.fillStyle = "rgba(188,224,240,0.5)";
      for (let cy = cy0; cy <= cy1; cy++) {
        for (let cx = cx0; cx <= cx1; cx++) {
          const name = E.getOceanLabel(cx, cy);
          if (!name) continue;
          const sx = ((cx + 0.5) * cellW - W.camX) * W.zoom + vw / 2;
          const sy = ((cy + 0.5) * cellW - W.camY) * W.zoom + vh / 2;
          const tw = ctx.measureText(name).width;
          if (canPlace(sx, sy, tw, 16)) ctx.fillText(name, sx, sy);
        }
      }
    }

    // Settlement & country labels
    for (const s of W.settlements) {
      const sx = (s.x - W.camX) * W.zoom + vw / 2;
      const sy = (s.y - W.camY) * W.zoom + vh / 2;
      const c = E.getCountry(s.countryId);
      const pop = W.entities.filter((e) => e.cat === "human" && e.settlementId === s.id).length;

      if (W.zoom < 0.36) {
        ctx.fillStyle = c ? c.color : "#e8c468";
        ctx.beginPath(); ctx.arc(sx, sy, 3.5, 0, Math.PI * 2); ctx.fill();
        if (c && c.capitalId === s.id) {
          const txt = c.name.toUpperCase();
          ctx.font = "700 11px system-ui, sans-serif";
          const tw = ctx.measureText(txt).width;
          if (canPlace(sx, sy - 13, tw, 14)) {
            ctx.strokeStyle = "rgba(12,16,22,0.82)"; ctx.lineWidth = 3;
            ctx.strokeText(txt, sx, sy - 13);
            ctx.fillStyle = c.color;
            ctx.fillText(txt, sx, sy - 13);
          }
        }
      } else {
        const yOff = W.zoom > 1.2 ? -30 : -14;
        const lbl = `${s.name} · ${pop}`;
        ctx.font = "700 11px system-ui, sans-serif";
        const tw = ctx.measureText(lbl).width;
        if (canPlace(sx, sy + yOff, tw, 16)) {
          ctx.strokeStyle = "rgba(12,16,22,0.84)"; ctx.lineWidth = 3;
          ctx.strokeText(lbl, sx, sy + yOff);
          ctx.fillStyle = c ? c.color : "#f0e8c8";
          ctx.fillText(lbl, sx, sy + yOff);
        }
      }
    }

    if (selected && selected.cat === "human" && W.zoom >= 0.75) {
      const sx = (selected.x - W.camX) * W.zoom + vw / 2;
      const sy = (selected.y - 16 - W.camY) * W.zoom + vh / 2;
      ctx.font = "600 10px system-ui, sans-serif";
      const txt = `${selected.name}: ${selected.thought}`;
      const tw = ctx.measureText(txt).width + 12;
      ctx.fillStyle = "rgba(13,18,25,0.88)";
      ctx.fillRect(sx - tw / 2, sy - 19, tw, 16);
      ctx.fillStyle = "#e8c468";
      ctx.fillText(txt, sx, sy - 11);
    }
    ctx.restore();

    // 6. Real-Time Day/Night & Weather Overlay
    const sun = Math.sin((W.tod - 0.15) * Math.PI * 2);
    const night = Math.max(0, Math.min(1, (-sun + 0.15) * 0.8));
    const dusk = Math.max(0, 1 - Math.abs(W.tod - 0.74) * 8);
    if (dusk > 0.02) { ctx.fillStyle = `rgba(238,128,72,${dusk * 0.16})`; ctx.fillRect(0, 0, vw, vh); }
    if (night > 0.04) { ctx.fillStyle = `rgba(14,22,48,${night * 0.42})`; ctx.fillRect(0, 0, vw, vh); }
    if (W.weather === "rain" || W.weather === "storm") {
      ctx.fillStyle = "rgba(30,48,70,0.2)"; ctx.fillRect(0, 0, vw, vh);
      ctx.fillStyle = "rgba(186,224,250,0.5)";
      for (const d of drops) ctx.fillRect(d.x * vw, d.y * vh, 1, 9);
    } else if (W.weather === "snow" || (W.weather === "clear" && W.season === 3)) {
      ctx.fillStyle = "rgba(220,236,250,0.1)"; ctx.fillRect(0, 0, vw, vh);
      ctx.fillStyle = "rgba(244,248,255,0.75)";
      for (const d of drops) ctx.fillRect(d.x * vw, d.y * vh, 2, 2);
    }
    if (W.lightningFlash > 0.02) {
      ctx.fillStyle = `rgba(255,252,226,${W.lightningFlash * 0.48})`; ctx.fillRect(0, 0, vw, vh);
    }
  }

  // ---------------- HUD & Inspector ----------------
  function syncSpeedUI() {
    const paused = W.speed === 0;
    icoPause.hidden = paused;
    icoPlay.hidden = !paused;
  }

  function updateHUD() {
    stTime.textContent = `Y${W.year} ${E.SEASONS[W.season].slice(0, 3)}`;
    let maxEra = 0;
    for (const s of W.settlements) if (s.era > maxEra) maxEra = s.era;
    stEra.textContent = E.ERAS[maxEra].name;
    stPop.textContent = String(W.entities.filter((e) => e.cat === "human").length);
    if (selected) renderInspector();
    if (!chronicle.hidden) renderChronicle();
  }

  function renderInspector() {
    if (!selected) { inspector.hidden = true; return; }
    inspector.hidden = false;
    if (selected.cat === "human") {
      const s = selected.settlementId ? E.getSettlement(selected.settlementId) : null;
      const c = selected.countryId ? E.getCountry(selected.countryId) : null;
      inspTitle.textContent = selected.name;
      inspSub.textContent = `${selected.role} · ${c ? c.name : "Nomad"}`;
      inspBody.innerHTML =
        `<div class="row"><span>Thought</span><span>"${selected.thought}"</span></div>` +
        `<div class="row"><span>Task</span><span>${selected.task}</span></div>` +
        `<div class="row"><span>Home</span><span>${s ? s.name : "Roaming"}</span></div>` +
        `<div class="row"><span>Hunger / Warmth</span><span>${Math.round(selected.hunger)}% / ${Math.round(selected.warmth)}%</span></div>`;
    } else if (selected.cat === "settlement") {
      const c = E.getCountry(selected.countryId);
      const pop = W.entities.filter((e) => e.cat === "human" && e.settlementId === selected.id).length;
      inspTitle.textContent = selected.name;
      inspSub.textContent = `${selected.tier} · ${selected.regionName}`;
      inspBody.innerHTML =
        `<div class="row"><span>Country</span><span>${c ? c.name : "Independent"}</span></div>` +
        `<div class="row"><span>Era</span><span>${E.ERAS[selected.era].name}</span></div>` +
        `<div class="row"><span>Population</span><span>${pop}</span></div>` +
        `<div class="row"><span>Wood / Food</span><span>${Math.floor(selected.wood)} / ${Math.floor(selected.food)}</span></div>` +
        `<div class="row"><span>Stone / Ore</span><span>${Math.floor(selected.stone)} / ${Math.floor(selected.ore)}</span></div>` +
        (c ? `<div class="row"><span>Laws</span><span>${c.laws.join(", ")}</span></div>` : "");
    } else if (selected.cat === "animal") {
      inspTitle.textContent = selected.kind[0].toUpperCase() + selected.kind.slice(1);
      inspSub.textContent = selected.predator ? "Wild Predator" : "Wild Fauna";
      inspBody.innerHTML = `<div class="row"><span>Health</span><span>${Math.round(selected.hp)}</span></div>`;
    } else {
      inspTitle.textContent = (selected.kind || "Object");
      inspSub.textContent = "Structure";
      inspBody.innerHTML = `<div class="row"><span>Condition</span><span>100%</span></div>`;
    }
  }

  function renderChronicle() {
    chronSub.textContent = `${W.countries.length} nations · ${W.settlements.length} settlements`;
    let html = "";
    if (W.countries.length === 0) {
      html += `<div class="nat-meta">No nations yet. Your Stone Age nomads will settle and name their own places.</div>`;
    } else {
      for (const c of W.countries) {
        const sets = W.settlements.filter((s) => s.countryId === c.id);
        const pop = W.entities.filter((e) => e.cat === "human" && e.countryId === c.id).length;
        html += `<div class="nat-card" style="border-left-color:${c.color}" data-cx="${c.x}" data-cy="${c.y}">
          <div class="nat-title"><span>${c.name}</span><span>${E.ERAS[c.era].name}</span></div>
          <div class="nat-meta">${sets.length} settlements · ${pop} people · ${c.laws.join(", ")}</div>
        </div>`;
      }
    }
    html += `<div class="hist-hdr">History</div>`;
    for (const h of W.history.slice(0, 16)) {
      html += `<div class="hist-item"><span class="hist-yr">Y${h.y}</span>${h.text}</div>`;
    }
    chronBody.innerHTML = html;
    chronBody.querySelectorAll(".nat-card").forEach((el) => {
      el.addEventListener("click", () => {
        targetCamX = Number(el.dataset.cx);
        targetCamY = Number(el.dataset.cy);
        targetZoom = 1.25;
        chronicle.hidden = true;
      });
    });
  }

  // ---------------- Pointer / Pinch / Wheel Controls ----------------
  const ptrs = new Map();
  let dragging = false, moved = false, lastX = 0, lastY = 0, lastPinch = 0;

  function applyTool(wx, wy) {
    menuPop.hidden = true;
    if (toolCat === "inspect") {
      let best = null, bd = 26 / Math.max(0.5, W.zoom);
      for (const e of W.entities) {
        const d = Math.hypot(e.x - wx, e.y - 6 - wy);
        if (d < bd) { bd = d; best = e; }
      }
      if (!best) {
        for (const s of W.settlements) {
          if (Math.hypot(s.x - wx, s.y - wy) < Math.max(24, 34 / Math.max(0.25, W.zoom))) {
            best = { cat: "settlement", ...s }; break;
          }
        }
      }
      selected = best;
      renderInspector();
      if (best) beep(520, 0.05);
      return;
    }

    const sub = activeSub[toolCat];
    if (!sub) return;

    if (sub.kind === "human") {
      if (E.isWaterAt(wx, wy)) { showToast("Place humans on dry land"); return; }
      const near = W.settlements.find((s) => Math.hypot(s.x - wx, s.y - wy) < 160);
      E.spawnHuman(wx, wy, sub.id, near ? near.id : null, near ? near.countryId : null);
      E.spawnBurst(wx, wy, "#e8c468", 7);
      beep(460);
    } else if (sub.kind === "animal") {
      if (sub.id !== "bird" && E.isWaterAt(wx, wy)) { showToast("Place land animals on dry land"); return; }
      E.spawnAnimal(sub.id, wx, wy);
      E.spawnBurst(wx, wy, "#72c478", 6);
      beep(420);
    } else if (sub.kind === "flora") {
      if (E.isWaterAt(wx, wy)) { showToast("Cannot plant in water"); return; }
      E.spawnFlora(sub.id, wx, wy);
      E.spawnBurst(wx, wy, "#72c478", 7);
      beep(380);
    } else if (sub.kind === "terrain") {
      const tx = Math.floor(wx / TILE), ty = Math.floor(wy / TILE);
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          W.overrides[`${tx + dx},${ty + dy}`] = Number(sub.id);
        }
      }
      chunkCache.clear();
      lastMacroKey = "";
    } else if (sub.kind === "build") {
      if (E.isWaterAt(wx, wy) && sub.id !== "dock") { showToast("Build on dry land"); return; }
      if (!E.canPlaceBuilding(sub.id, wx, wy, 4)) { showToast("Too close to another building"); return; }
      const near = W.settlements.find((s) => Math.hypot(s.x - wx, s.y - wy) < 180);
      E.spawnBuilding(sub.id, wx, wy, near ? near.id : null);
      E.spawnBurst(wx, wy, "#e8c468", 10);
      beep(280, 0.08, "square");
    } else if (sub.kind === "weather") {
      W.weather = sub.id;
      showToast(`Weather: ${sub.label}`);
      beep(480);
    } else if (sub.kind === "power") {
      if (sub.id === "meteor") {
        W.meteors.push({ x: wx - 110, y: wy - 140, tx: wx, ty: wy, t: 0, dur: 0.65 });
        showToast("Incoming meteor", true);
      } else if (sub.id === "lightning") {
        W.lightningFlash = 0.9; W.shake = 5;
        W.particles.push({ kind: "bolt", x: wx, y: wy, life: 0.24, maxLife: 0.24 });
        E.spawnBurst(wx, wy, "#fff2a0", 14, 48);
        beep(110, 0.22, "sawtooth");
      } else if (sub.id === "bless") {
        for (const s of W.settlements) {
          if (Math.hypot(s.x - wx, s.y - wy) < 260) {
            s.food += 25; s.wood += 20; s.stone += 12; s.progress += 25;
          }
        }
        E.spawnBurst(wx, wy, "#ffe678", 18, 40);
        showToast("Blessing granted", true);
      } else if (sub.id === "nation") {
        if (E.isWaterAt(wx, wy)) { showToast("Found a tribe on dry land"); return; }
        const f = E.spawnHuman(wx, wy, "ruler");
        const s = E.foundSettlement(f, wx, wy, null);
        E.spawnHuman(wx + 12, wy + 8, "gatherer", s.id, s.countryId);
        E.spawnHuman(wx - 12, wy + 8, "hunter", s.id, s.countryId);
        E.spawnHuman(wx, wy - 10, "builder", s.id, s.countryId);
      }
    }
  }

  let wasPinching = false;

  canvas.addEventListener("pointerdown", (ev) => {
    initAudio();
    canvas.setPointerCapture(ev.pointerId);
    ptrs.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    if (ptrs.size === 1) {
      moved = false;
      wasPinching = false;
      dragging = true;
      lastX = ev.clientX;
      lastY = ev.clientY;
    } else if (ptrs.size === 2) {
      const a = [...ptrs.values()];
      lastPinch = Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y);
      lastX = (a[0].x + a[1].x) / 2;
      lastY = (a[0].y + a[1].y) / 2;
      wasPinching = true;
      moved = true;
    }
  });

  canvas.addEventListener("pointermove", (ev) => {
    if (!ptrs.has(ev.pointerId)) return;
    ptrs.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    if (ptrs.size === 2) {
      const a = [...ptrs.values()];
      const d = Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y);
      const midX = (a[0].x + a[1].x) / 2;
      const midY = (a[0].y + a[1].y) / 2;
      // Gentle clamped two-finger pinch zoom + pan around exact finger midpoint (ZERO jumps!)
      if (lastPinch > 18 && d > 18) {
        const rawFactor = d / lastPinch;
        const factor = Math.max(0.78, Math.min(1.28, rawFactor));
        const mdx = midX - lastX;
        const mdy = midY - lastY;
        targetCamX -= mdx / W.zoom;
        targetCamY -= mdy / W.zoom;
        W.camX = targetCamX;
        W.camY = targetCamY;
        zoomTargetAt(midX, midY, factor, true);
      }
      lastPinch = d;
      lastX = midX;
      lastY = midY;
      wasPinching = true;
      moved = true;
      return;
    }
    if (!dragging || wasPinching) {
      // Keep cursor anchor fresh after pinch release so 1-finger drag never jumps!
      lastX = ev.clientX;
      lastY = ev.clientY;
      return;
    }
    const dx = ev.clientX - lastX;
    const dy = ev.clientY - lastY;
    if (Math.hypot(dx, dy) > 3) moved = true;
    const isTerrainPaint = toolCat === "nature" && activeSub.nature.kind === "terrain";
    if (isTerrainPaint) {
      const wp = screenToWorld(ev.clientX, ev.clientY);
      applyTool(wp.x, wp.y);
    } else {
      targetCamX -= dx / W.zoom;
      targetCamY -= dy / W.zoom;
      W.camX = targetCamX;
      W.camY = targetCamY;
    }
    lastX = ev.clientX;
    lastY = ev.clientY;
  });

  function endPointer(ev) {
    if (!moved && !wasPinching && ptrs.size === 1) {
      const wp = screenToWorld(ev.clientX, ev.clientY);
      applyTool(wp.x, wp.y);
    }
    ptrs.delete(ev.pointerId);
    lastPinch = 0;
    if (ptrs.size === 1) {
      const rem = [...ptrs.values()][0];
      lastX = rem.x;
      lastY = rem.y;
    } else if (ptrs.size === 0) {
      dragging = false;
      wasPinching = false;
    }
  }
  canvas.addEventListener("pointerup", endPointer);
  canvas.addEventListener("pointercancel", endPointer);

  canvas.addEventListener("wheel", (ev) => {
    ev.preventDefault();
    const factor = ev.deltaY < 0 ? 1.18 : 1 / 1.18;
    zoomTargetAt(ev.clientX, ev.clientY, factor, false);
  }, { passive: false });

  // ---------------- UI Wiring ----------------
  function renderSubbar() {
    const vars = TOOL_VARS[toolCat] || [];
    if (!vars.length) { subbar.hidden = true; subbar.innerHTML = ""; return; }
    const cur = activeSub[toolCat];
    subbar.hidden = false;
    subbar.innerHTML = vars.map((v, idx) =>
      `<button type="button" class="subbtn${cur.kind === v.kind && cur.id === v.id ? " active" : ""}" data-idx="${idx}">${v.label}</button>`
    ).join("");
    subbar.querySelectorAll(".subbtn").forEach((b) => {
      b.addEventListener("click", () => {
        initAudio();
        const v = vars[Number(b.dataset.idx)];
        activeSub[toolCat] = { kind: v.kind, id: v.id };
        if (v.kind === "weather") { W.weather = v.id; showToast(`Weather: ${v.label}`); }
        renderSubbar();
      });
    });
  }

  document.querySelectorAll(".tbtn").forEach((b) => {
    b.addEventListener("click", () => {
      initAudio();
      menuPop.hidden = true;
      document.querySelectorAll(".tbtn").forEach((x) => x.classList.remove("active"));
      b.classList.add("active");
      toolCat = b.dataset.cat;
      renderSubbar();
    });
  });

  btnPause.addEventListener("click", () => {
    W.speed = W.speed > 0 ? 0 : 1;
    syncSpeedUI();
  });

  btnAtlas.addEventListener("click", () => {
    targetZoom = targetZoom < 0.45 ? 1.45 : 0.16;
  });

  document.getElementById("btnLog").addEventListener("click", () => {
    menuPop.hidden = true;
    chronicle.hidden = !chronicle.hidden;
    if (!chronicle.hidden) renderChronicle();
  });

  btnMore.addEventListener("click", () => {
    menuPop.hidden = !menuPop.hidden;
  });

  document.getElementById("btnDay").addEventListener("click", () => {
    W.dayCycle = !W.dayCycle;
    if (!W.dayCycle) W.tod = 0.48;
    lblDay.textContent = `Day / Night: ${W.dayCycle ? "On" : "Off"}`;
  });

  document.getElementById("btnSound").addEventListener("click", () => {
    initAudio();
    soundOn = !soundOn;
    lblSound.textContent = `Sound: ${soundOn ? "On" : "Off"}`;
  });

  document.getElementById("btnHome").addEventListener("click", () => {
    targetCamX = 0; targetCamY = 0; targetZoom = 1.45;
    menuPop.hidden = true;
  });

  document.getElementById("btnReset").addEventListener("click", () => {
    E.clearSave();
    chunkCache.clear();
    lastMacroKey = "";
    E.initWorld();
    targetCamX = W.camX; targetCamY = W.camY; targetZoom = W.zoom;
    selected = null;
    inspector.hidden = true;
    chronicle.hidden = true;
    menuPop.hidden = true;
    E.saveGame();
  });

  document.getElementById("inspClose").addEventListener("click", () => { selected = null; inspector.hidden = true; });
  document.getElementById("chronClose").addEventListener("click", () => { chronicle.hidden = true; });

  window.addEventListener("keydown", (ev) => {
    const pan = 48 / W.zoom;
    if (ev.key === "ArrowLeft" || ev.key === "a") targetCamX -= pan;
    else if (ev.key === "ArrowRight" || ev.key === "d") targetCamX += pan;
    else if (ev.key === "ArrowUp" || ev.key === "w") targetCamY -= pan;
    else if (ev.key === "ArrowDown" || ev.key === "s") targetCamY += pan;
    else if (ev.key === " ") { ev.preventDefault(); btnPause.click(); }
    else if (ev.key === "+" || ev.key === "=") zoomTargetAt(vw / 2, vh / 2, 1.25);
    else if (ev.key === "-") zoomTargetAt(vw / 2, vh / 2, 1 / 1.25);
  });

  // Save & background progression hooks
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) E.saveGame();
    else {
      const elapsed = (Date.now() - W.lastActiveAt) / 1000;
      W.lastActiveAt = Date.now();
      lastT = performance.now();
      if (elapsed >= 5) E.applyOfflineProgress(elapsed);
    }
  });
  window.addEventListener("pagehide", E.saveGame);
  window.addEventListener("beforeunload", E.saveGame);
  if (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.App) {
    window.Capacitor.Plugins.App.addListener("appStateChange", ({ isActive }) => {
      if (!isActive) E.saveGame();
      else {
        const elapsed = (Date.now() - W.lastActiveAt) / 1000;
        W.lastActiveAt = Date.now();
        lastT = performance.now();
        if (elapsed >= 5) E.applyOfflineProgress(elapsed);
      }
    });
  }

  window.addEventListener("resize", resize);

  // ---------------- Boot ----------------
  resize();
  if (!E.loadGame()) {
    E.initWorld();
    E.saveGame();
  }
  targetCamX = W.camX;
  targetCamY = W.camY;
  targetZoom = W.zoom;
  syncSpeedUI();
  renderSubbar();
  updateHUD();

  let lastT = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, (now - lastT) / 1000);
    lastT = now;

    // Silky-smooth exponential camera & zoom interpolation!
    const k = 1 - Math.exp(-14 * dt);
    if (Math.abs(targetZoom - W.zoom) > 0.0004) W.zoom += (targetZoom - W.zoom) * k;
    else W.zoom = targetZoom;
    if (Math.abs(targetCamX - W.camX) > 0.1) W.camX += (targetCamX - W.camX) * k;
    else W.camX = targetCamX;
    if (Math.abs(targetCamY - W.camY) > 0.1) W.camY += (targetCamY - W.camY) * k;
    else W.camY = targetCamY;

    E.update(dt);
    for (const cl of clouds) { cl.x += cl.spd * dt; if (cl.x > 1300) cl.x = -1300; }
    for (const d of drops) {
      d.y += d.s * (W.weather === "snow" ? 0.14 : 0.9) * dt;
      d.x -= 0.08 * dt;
      if (d.y > 1) { d.y = -0.02; d.x = Math.random(); }
      if (d.x < 0) d.x += 1;
    }
    renderWorld();
    hudAcc += dt;
    if (hudAcc >= 0.25) { hudAcc = 0; updateHUD(); }
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
})();
