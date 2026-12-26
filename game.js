/* =====================================================================
   Terra Pixel 2.0 — Infinite Zoomable Landscape Renderer & God UI
   Smooth zoom from Global Atlas (0.06x) -> Countries -> Cities -> Humans (5.5x)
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

  // DOM
  const stTime = document.getElementById("stTime");
  const stEra = document.getElementById("stEra");
  const stPop = document.getElementById("stPop");
  const stAni = document.getElementById("stAni");
  const stNat = document.getElementById("stNat");
  const stSet = document.getElementById("stSet");
  const stZoom = document.getElementById("stZoom");
  const subbar = document.getElementById("subbar");
  const inspector = document.getElementById("inspector");
  const inspTitle = document.getElementById("inspTitle");
  const inspSub = document.getElementById("inspSub");
  const inspBody = document.getElementById("inspBody");
  const chronicle = document.getElementById("chronicle");
  const chronBody = document.getElementById("chronBody");
  const toastsEl = document.getElementById("toasts");

  // Chunk canvas LRU cache for infinite smooth panning!
  const chunkCache = new Map();
  const MAX_CHUNKS = 180;

  // Tool state
  const TOOL_VARS = {
    inspect: [],
    human: [
      { id: "nomad", label: "Nomad", icon: "🧑" },
      { id: "gatherer", label: "Gatherer", icon: "🧺" },
      { id: "hunter", label: "Hunter", icon: "🏹" },
      { id: "farmer", label: "Farmer", icon: "🌾" },
      { id: "builder", label: "Builder", icon: "🔨" },
      { id: "scholar", label: "Scholar", icon: "📚" },
    ],
    animal: [
      { id: "deer", label: "Deer", icon: "🦌" },
      { id: "sheep", label: "Sheep", icon: "🐑" },
      { id: "rabbit", label: "Rabbit", icon: "🐇" },
      { id: "boar", label: "Boar", icon: "🐗" },
      { id: "bison", label: "Bison", icon: "🦬" },
      { id: "wolf", label: "Wolf", icon: "🐺" },
      { id: "bear", label: "Bear", icon: "🐻" },
      { id: "bird", label: "Bird", icon: "🕊" },
    ],
    flora: [
      { id: "oak", label: "Oak", icon: "🌳" },
      { id: "pine", label: "Pine", icon: "🌲" },
      { id: "jungle", label: "Jungle", icon: "🌿" },
      { id: "maple", label: "Maple", icon: "🍁" },
      { id: "palm", label: "Palm", icon: "🌴" },
      { id: "cactus", label: "Cactus", icon: "🌵" },
      { id: "berry", label: "Berry", icon: "🫐" },
      { id: "ore_rock", label: "Ore", icon: "⛏" },
    ],
    terrain: [
      { id: E.BIOME.GRASS, label: "Grass", icon: "🟩" },
      { id: E.BIOME.FOREST, label: "Forest", icon: "🌲" },
      { id: E.BIOME.SHALLOW, label: "Water", icon: "🌊" },
      { id: E.BIOME.DESERT, label: "Desert", icon: "🟨" },
      { id: E.BIOME.ROCK, label: "Mountain", icon: "⛰" },
      { id: E.BIOME.SNOW, label: "Snow", icon: "⬜" },
      { id: E.BIOME.ROAD, label: "Road", icon: "🧱" },
    ],
    build: [
      { id: "campfire", label: "Fire", icon: "🔥" },
      { id: "tent", label: "Tent", icon: "⛺" },
      { id: "hut", label: "Hut", icon: "🛖" },
      { id: "farm", label: "Farm", icon: "🌾" },
      { id: "house", label: "House", icon: "🏡" },
      { id: "windmill", label: "Windmill", icon: "🌬" },
      { id: "market", label: "Market", icon: "🏪" },
      { id: "castle", label: "Castle", icon: "🏰" },
      { id: "factory", label: "Factory", icon: "🏭" },
      { id: "solar", label: "Solar", icon: "☀" },
      { id: "lighthouse", label: "Beacon", icon: "🗼" },
    ],
    weather: [
      { id: "clear", label: "Clear", icon: "☀" },
      { id: "rain", label: "Rain", icon: "🌧" },
      { id: "snow", label: "Snow", icon: "❄" },
      { id: "storm", label: "Storm", icon: "⛈" },
    ],
    power: [
      { id: "meteor", label: "Meteor", icon: "☄" },
      { id: "lightning", label: "Lightning", icon: "⚡" },
      { id: "bless", label: "Blessing", icon: "✨" },
      { id: "nation", label: "New Tribe", icon: "🏴" },
    ],
  };

  let toolCat = "inspect";
  const toolSub = {
    human: "nomad", animal: "deer", flora: "oak", terrain: E.BIOME.GRASS,
    build: "hut", weather: "rain", power: "meteor",
  };
  let selected = null;
  let soundOn = false;
  let audioCtx = null;
  let vw = 1280, vh = 720, dpr = 1;
  let hudAcc = 0;

  // Screen rain/snow droplets & drifting cloud shadows
  const drops = Array.from({ length: 130 }, () => ({ x: Math.random(), y: Math.random(), s: 0.4 + Math.random() * 0.5 }));
  const clouds = Array.from({ length: 10 }, () => ({ x: (Math.random() - 0.5) * 2600, y: (Math.random() - 0.5) * 1600, w: 120 + Math.random() * 190, h: 45 + Math.random() * 75, spd: 8 + Math.random() * 12 }));

  function showToast(msg, milestone = false) {
    const d = document.createElement("div");
    d.className = "toast" + (milestone ? " milestone" : "");
    d.textContent = msg;
    toastsEl.appendChild(d);
    while (toastsEl.children.length > 4) toastsEl.firstChild.remove();
    setTimeout(() => d.remove(), milestone ? 4600 : 2900);
  }
  W.onToast = showToast;
  W.onTerrainChange = () => chunkCache.clear();

  function initAudio() {
    if (!audioCtx && (window.AudioContext || window.webkitAudioContext)) {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (audioCtx && audioCtx.state === "suspended") audioCtx.resume().catch(() => {});
  }
  function beep(f, dur = 0.07, type = "triangle", vol = 0.04) {
    if (!soundOn || !audioCtx) return;
    const now = audioCtx.currentTime;
    const o = audioCtx.createOscillator(), g = audioCtx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, now);
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    o.connect(g).connect(audioCtx.destination);
    o.start(now); o.stop(now + dur + 0.01);
  }

  // ---------------- Chunk Canvas Builder (Crisp Pixel Terrain + Biome Flora) ----------------
  function getChunk(cx, cy) {
    const key = `${W.seed}:${cx},${cy}`;
    let c = chunkCache.get(key);
    if (c) return c;

    if (chunkCache.size >= MAX_CHUNKS) {
      const oldest = chunkCache.keys().next().value;
      chunkCache.delete(oldest);
    }

    c = document.createElement("canvas");
    c.width = CHUNK_PX;
    c.height = CHUNK_PX;
    const x = c.getContext("2d");
    x.imageSmoothingEnabled = false;

    const baseTx = cx * CT;
    const baseTy = cy * CT;
    for (let ly = 0; ly < CT; ly++) {
      for (let lx = 0; lx < CT; lx++) {
        const tx = baseTx + lx;
        const ty = baseTy + ly;
        const t = E.sampleTerrain(tx, ty);
        const h = E.hash2(tx, ty, W.seed + 19);
        const pal = E.BIOME_COLORS[t.biome];
        const col = pal[h < 0.34 ? 0 : h < 0.7 ? 1 : 2];
        x.fillStyle = `rgb(${col[0]},${col[1]},${col[2]})`;
        x.fillRect(lx * TILE, ly * TILE, TILE, TILE);

        // Crisp subtle pixel grass tufts / dunes / pebbles
        if (t.biome === E.BIOME.GRASS && h > 0.86) {
          x.fillStyle = "#528048"; x.fillRect(lx * TILE + 5, ly * TILE + 8, 2, 2);
          if (h > 0.94) { x.fillStyle = "#f2eed8"; x.fillRect(lx * TILE + 9, ly * TILE + 5, 2, 2); }
        } else if (t.biome === E.BIOME.DESERT && h > 0.88) {
          x.fillStyle = "#b89658"; x.fillRect(lx * TILE + 3, ly * TILE + 10, 6, 1);
        } else if (t.biome === E.BIOME.SHALLOW && h > 0.85) {
          x.fillStyle = "rgba(218,242,248,0.45)"; x.fillRect(lx * TILE + 4, ly * TILE + 7, 5, 1);
        } else if (t.biome === E.BIOME.BEACH && E.isWaterTile(tx, ty + 1)) {
          x.fillStyle = "#eaf6fa"; x.fillRect(lx * TILE, ly * TILE + TILE - 2, TILE, 2);
        } else if (t.biome === E.BIOME.ROCK && h > 0.75) {
          x.fillStyle = "#626874"; x.fillRect(lx * TILE + 4, ly * TILE + 6, 4, 2);
        }

        // Deterministic natural trees/rocks inside chunk (zero entity overhead!)
        if (!t.isWater && t.biome !== E.BIOME.ROAD) {
          const fh = E.hash2(tx * 3, ty * 7, W.seed + 51);
          let sp = null;
          if (t.biome === E.BIOME.FOREST && fh > 0.72) sp = fh > 0.92 ? sprites.maple : sprites.oak;
          else if (t.biome === E.BIOME.JUNGLE && fh > 0.66) sp = sprites.jungle;
          else if (t.biome === E.BIOME.TAIGA && fh > 0.74) sp = sprites.pine;
          else if (t.biome === E.BIOME.GRASS && fh > 0.94) sp = fh > 0.985 ? sprites.berry : sprites.oak;
          else if (t.biome === E.BIOME.SAVANNA && fh > 0.95) sp = sprites.oak;
          else if (t.biome === E.BIOME.BEACH && fh > 0.93) sp = sprites.palm;
          else if ((t.biome === E.BIOME.DESERT || t.biome === E.BIOME.MESA) && fh > 0.95) sp = sprites.cactus;
          else if (t.biome === E.BIOME.ROCK && fh > 0.92) sp = fh > 0.96 ? sprites.ore_rock : sprites.boulder;

          if (sp) {
            // Ground shadow
            x.fillStyle = "rgba(22,30,28,0.22)";
            x.fillRect(lx * TILE + 4, ly * TILE + 12, 10, 3);
            x.drawImage(sp, Math.round(lx * TILE + TILE / 2 - sp.width / 2), Math.round(ly * TILE + TILE - sp.height + 2));
          }
        }
      }
    }

    chunkCache.set(key, c);
    return c;
  }

  // ---------------- Coordinate Conversions ----------------
  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    vw = window.innerWidth;
    vh = window.innerHeight;
    canvas.width = Math.floor(vw * dpr);
    canvas.height = Math.floor(vh * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = false;
  }

  function screenToWorld(sx, sy) {
    return {
      x: (sx - vw / 2) / W.zoom + W.camX,
      y: (sy - vh / 2) / W.zoom + W.camY,
    };
  }

  function zoomAt(sx, sy, factor) {
    const before = screenToWorld(sx, sy);
    W.zoom = Math.max(0.06, Math.min(5.5, W.zoom * factor));
    W.camX = before.x - (sx - vw / 2) / W.zoom;
    W.camY = before.y - (sy - vh / 2) / W.zoom;
  }

  // ---------------- Render ----------------
  function renderMacroWorld() {
    // Fast global / continental atlas renderer when zoomed far out (< 0.30x)
    const step = W.zoom < 0.12 ? 10 : W.zoom < 0.2 ? 6 : 4; // world tiles per cell
    const cellPx = step * TILE;
    const minX = Math.floor(((W.camX - vw / 2 / W.zoom) / cellPx)) * cellPx;
    const minY = Math.floor(((W.camY - vh / 2 / W.zoom) / cellPx)) * cellPx;
    const maxX = W.camX + vw / 2 / W.zoom + cellPx;
    const maxY = W.camY + vh / 2 / W.zoom + cellPx;

    for (let wy = minY; wy < maxY; wy += cellPx) {
      for (let wx = minX; wx < maxX; wx += cellPx) {
        const tx = Math.floor(wx / TILE), ty = Math.floor(wy / TILE);
        const t = E.sampleTerrain(tx, ty);
        const col = E.BIOME_COLORS[t.biome][1];
        ctx.fillStyle = `rgb(${col[0]},${col[1]},${col[2]})`;
        ctx.fillRect(wx - 0.5, wy - 0.5, cellPx + 1, cellPx + 1);
      }
    }
  }

  function renderChunks() {
    const minCx = Math.floor((W.camX - vw / 2 / W.zoom) / CHUNK_PX) - 1;
    const maxCx = Math.floor((W.camX + vw / 2 / W.zoom) / CHUNK_PX) + 1;
    const minCy = Math.floor((W.camY - vh / 2 / W.zoom) / CHUNK_PX) - 1;
    const maxCy = Math.floor((W.camY + vh / 2 / W.zoom) / CHUNK_PX) + 1;
    for (let cy = minCy; cy <= maxCy; cy++) {
      for (let cx = minCx; cx <= maxCx; cx++) {
        ctx.drawImage(getChunk(cx, cy), cx * CHUNK_PX, cy * CHUNK_PX);
      }
    }
  }

  function renderWorld() {
    ctx.fillStyle = "#183e66";
    ctx.fillRect(0, 0, vw, vh);

    ctx.save();
    if (W.shake > 0.2) ctx.translate((Math.random() - 0.5) * W.shake * 2, (Math.random() - 0.5) * W.shake * 2);
    ctx.translate(vw / 2, vh / 2);
    ctx.scale(W.zoom, W.zoom);
    ctx.translate(-W.camX, -W.camY);
    ctx.imageSmoothingEnabled = W.zoom < 0.35;

    // 1. Terrain (Macro LOD when zoomed out, crisp pixel chunks when close!)
    if (W.zoom < 0.3) renderMacroWorld();
    else renderChunks();

    // 2. Country Territory Borders & Shading (visible from Atlas to Mid zoom!)
    const showMacroBorders = W.zoom < 1.8;
    if (showMacroBorders) {
      for (const s of W.settlements) {
        const c = E.getCountry(s.countryId);
        if (!c) continue;
        ctx.save();
        ctx.fillStyle = c.color + (W.zoom < 0.45 ? "36" : "1c");
        ctx.strokeStyle = c.color + (W.zoom < 0.45 ? "cc" : "80");
        ctx.lineWidth = Math.max(1.5, 2 / W.zoom);
        ctx.setLineDash([8 / Math.max(0.2, W.zoom), 5 / Math.max(0.2, W.zoom)]);
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.radius * (W.zoom < 0.35 ? 1.55 : 1.15), 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }

    // 3. Detailed entities & sprites (when zoomed in enough)
    if (W.zoom >= 0.35) {
      ctx.imageSmoothingEnabled = false;
      const viewPad = 140;
      const vMinX = W.camX - vw / 2 / W.zoom - viewPad;
      const vMaxX = W.camX + vw / 2 / W.zoom + viewPad;
      const vMinY = W.camY - vh / 2 / W.zoom - viewPad;
      const vMaxY = W.camY + vh / 2 / W.zoom + viewPad;

      // Coastal boats
      for (const bt of W.boats) {
        if (bt.x < vMinX || bt.x > vMaxX || bt.y < vMinY || bt.y > vMaxY) continue;
        const sp = sprites.boat;
        ctx.drawImage(sp, Math.round(bt.x - sp.width / 2), Math.round(bt.y - sp.height / 2 + Math.sin(bt.p) * 1.5));
      }

      // Y-sorted visible entities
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
          ctx.fillStyle = "rgba(22,30,28,0.22)";
          ctx.fillRect(Math.round(e.x - 5), Math.round(e.y - 1), 10, 3);
          ctx.drawImage(sp, Math.round(e.x - sp.width / 2), Math.round(e.y - sp.height + 2));
        } else if (e.cat === "building") {
          const sp = sprites[e.kind];
          if (!sp) continue;
          ctx.fillStyle = "rgba(22,28,28,0.26)";
          ctx.beginPath(); ctx.ellipse(e.x, e.y + 1, sp.width * 0.42, 4, 0, 0, Math.PI * 2); ctx.fill();
          ctx.drawImage(sp, Math.round(e.x - sp.width / 2), Math.round(e.y - sp.height + 4));

          // Animated windmill sails
          if (e.kind === "windmill") {
            ctx.save();
            ctx.translate(e.x, e.y - 20);
            ctx.rotate(W.simTime * 1.6 + e.phase);
            for (let k = 0; k < 4; k++) {
              ctx.rotate(Math.PI / 2);
              ctx.fillStyle = "#523828"; ctx.fillRect(-1, 0, 2, 11);
              ctx.fillStyle = "#f2ecda"; ctx.fillRect(1, 2, 3, 9);
            }
            ctx.restore();
          }

          // Night glowing lights & rotating lighthouse beam
          if (night > 0.12) {
            if (e.kind === "campfire" || e.kind === "house" || e.kind === "hut" || e.kind === "castle" || e.kind === "solar" || e.kind === "market") {
              const rad = e.kind === "campfire" ? 28 : 22;
              const g = ctx.createRadialGradient(e.x, e.y - 6, 1, e.x, e.y - 6, rad);
              g.addColorStop(0, `rgba(255,212,110,${0.4 * night})`);
              g.addColorStop(1, "rgba(255,140,40,0)");
              ctx.fillStyle = g;
              ctx.beginPath(); ctx.arc(e.x, e.y - 6, rad, 0, Math.PI * 2); ctx.fill();
            } else if (e.kind === "lighthouse") {
              ctx.save();
              ctx.translate(e.x, e.y - 26);
              ctx.rotate(W.simTime * 1.1);
              const g = ctx.createLinearGradient(0, 0, 120, 0);
              g.addColorStop(0, `rgba(255,244,166,${0.45 * night})`);
              g.addColorStop(1, "rgba(255,244,166,0)");
              ctx.fillStyle = g;
              ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(120, -18); ctx.lineTo(120, 18); ctx.closePath(); ctx.fill();
              ctx.restore();
            }
          }
          // Smoke from campfires / factories
          if ((e.kind === "campfire" || e.kind === "factory") && Math.random() < 0.08) {
            W.particles.push({ x: e.x + (e.kind === "factory" ? -6 : 0), y: e.y - (e.kind === "factory" ? 26 : 8), vx: (Math.random() - 0.3) * 8, vy: -14, color: "rgba(216,220,226,0.55)", life: 1.0, maxLife: 1.0, size: 2, grav: -5 });
          }
        } else if (e.cat === "animal") {
          const sp = sprites[e.kind];
          if (!sp) continue;
          ctx.fillStyle = "rgba(20,28,28,0.28)";
          ctx.fillRect(Math.round(e.x - 4), Math.round(e.y - 1), 8, 2);
          ctx.save();
          ctx.translate(Math.round(e.x), Math.round(e.y));
          if (e.dir < 0) ctx.scale(-1, 1);
          const hop = e.kind === "rabbit" ? Math.abs(Math.sin(e.step)) * 2 : 0;
          ctx.drawImage(sp, -Math.round(sp.width / 2), -sp.height + 2 - hop);
          ctx.restore();
        } else if (e.cat === "human") {
          const frame = Math.floor(e.step) & 1;
          const sp = sprites[`h_${e.role}_${frame}`] || sprites.h_nomad_0;
          ctx.fillStyle = "rgba(20,28,28,0.3)";
          ctx.fillRect(Math.round(e.x - 3), Math.round(e.y - 1), 6, 2);
          ctx.save();
          ctx.translate(Math.round(e.x), Math.round(e.y));
          if (e.dir < 0) ctx.scale(-1, 1);
          ctx.drawImage(sp, -Math.round(sp.width / 2), -sp.height + 2);
          ctx.restore();
          // Tiny selection ring
          if (selected && selected.id === e.id) {
            ctx.strokeStyle = "#f4d668";
            ctx.lineWidth = 1;
            ctx.strokeRect(Math.round(e.x - 6), Math.round(e.y - 14), 12, 16);
          }
        }
      }

      // Birds
      for (const b of W.birds) {
        if (b.x < vMinX || b.x > vMaxX || b.y < vMinY || b.y > vMaxY) continue;
        ctx.fillStyle = "rgba(20,26,30,0.16)";
        ctx.fillRect(b.x, b.y, 4, 2);
        ctx.drawImage(sprites.bird, b.x - 5, b.y - b.alt + Math.sin(b.phase) * 2);
      }

      // Meteors & particles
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

    // 4. Drifting translucent cloud shadows
    if (W.zoom >= 0.25 && W.zoom <= 2.4) {
      ctx.fillStyle = W.weather === "storm" ? "rgba(20,28,38,0.28)" : "rgba(255,255,255,0.10)";
      for (const cl of clouds) {
        ctx.beginPath();
        ctx.ellipse(cl.x + W.camX * 0.2, cl.y + W.camY * 0.2, cl.w, cl.h, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();

    // 5. Crisp Screen-Space Multi-Scale Labels (Oceans, Countries, Regions, Cities & Thoughts!)
    ctx.save();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    // Ocean names when zoomed out
    if (W.zoom < 0.42) {
      const cellW = 90 * TILE;
      const cx0 = Math.floor((W.camX - vw / 2 / W.zoom) / cellW);
      const cx1 = Math.floor((W.camX + vw / 2 / W.zoom) / cellW);
      const cy0 = Math.floor((W.camY - vh / 2 / W.zoom) / cellW);
      const cy1 = Math.floor((W.camY + vh / 2 / W.zoom) / cellW);
      ctx.font = "italic 600 13px system-ui, sans-serif";
      ctx.fillStyle = "rgba(182,224,242,0.58)";
      for (let cy = cy0; cy <= cy1; cy++) {
        for (let cx = cx0; cx <= cx1; cx++) {
          const name = E.getOceanLabel(cx, cy);
          if (!name) continue;
          const sx = ((cx + 0.5) * cellW - W.camX) * W.zoom + vw / 2;
          const sy = ((cy + 0.5) * cellW - W.camY) * W.zoom + vh / 2;
          if (sx > -40 && sx < vw + 40 && sy > -20 && sy < vh + 20) ctx.fillText(name, sx, sy);
        }
      }
    }

    // Settlement banners (Cities / Villages / Camps)
    for (const s of W.settlements) {
      const sx = (s.x - W.camX) * W.zoom + vw / 2;
      const sy = (s.y - W.camY) * W.zoom + vh / 2;
      if (sx < -80 || sx > vw + 80 || sy < -40 || sy > vh + 40) continue;
      const c = E.getCountry(s.countryId);
      const pop = W.entities.filter((e) => e.cat === "human" && e.settlementId === s.id).length;

      if (W.zoom < 0.35) {
        // Macro country pin + label
        ctx.fillStyle = c ? c.color : "#ecc86c";
        ctx.beginPath(); ctx.arc(sx, sy, 4, 0, Math.PI * 2); ctx.fill();
        if (c && c.capitalId === s.id) {
          ctx.font = "800 12px ui-monospace, monospace";
          ctx.strokeStyle = "rgba(12,16,22,0.85)"; ctx.lineWidth = 3;
          ctx.strokeText(c.name.toUpperCase(), sx, sy - 13);
          ctx.fillStyle = c.color;
          ctx.fillText(c.name.toUpperCase(), sx, sy - 13);
        }
      } else {
        const yOff = W.zoom > 1.2 ? -34 : -14;
        const lbl = `${s.name} (${pop})`;
        ctx.font = "700 11px system-ui, sans-serif";
        ctx.strokeStyle = "rgba(12,16,22,0.88)"; ctx.lineWidth = 3;
        ctx.strokeText(lbl, sx, sy + yOff);
        ctx.fillStyle = c ? c.color : "#f0e8c8";
        ctx.fillText(lbl, sx, sy + yOff);
        if (W.zoom >= 0.45 && W.zoom <= 1.6) {
          ctx.font = "600 9px system-ui, sans-serif";
          ctx.fillStyle = "rgba(230,236,232,0.8)";
          ctx.fillText(`${s.regionName} · ${E.ERAS[s.era].name}`, sx, sy + yOff + 11);
        }
      }
    }

    // Close-up thought/name tag on selected or hovered human
    if (selected && selected.cat === "human" && W.zoom >= 0.8) {
      const sx = (selected.x - W.camX) * W.zoom + vw / 2;
      const sy = (selected.y - 16 - W.camY) * W.zoom + vh / 2;
      ctx.font = "600 10px system-ui, sans-serif";
      const txt = `${selected.name}: ${selected.thought}`;
      const tw = ctx.measureText(txt).width + 10;
      ctx.fillStyle = "rgba(16,22,30,0.88)";
      ctx.fillRect(sx - tw / 2, sy - 20, tw, 16);
      ctx.fillStyle = "#f4dc7a";
      ctx.fillText(txt, sx, sy - 12);
    }
    ctx.restore();

    // 6. Real-Time Day/Night & Weather Screen Overlay
    const sun = Math.sin((W.tod - 0.15) * Math.PI * 2);
    const night = Math.max(0, Math.min(1, (-sun + 0.15) * 0.82));
    const dusk = Math.max(0, 1 - Math.abs(W.tod - 0.74) * 8);
    if (dusk > 0.02) { ctx.fillStyle = `rgba(238,128,72,${dusk * 0.18})`; ctx.fillRect(0, 0, vw, vh); }
    if (night > 0.04) { ctx.fillStyle = `rgba(14,22,48,${night * 0.44})`; ctx.fillRect(0, 0, vw, vh); }
    if (W.weather === "rain" || W.weather === "storm") {
      ctx.fillStyle = "rgba(32,50,72,0.22)"; ctx.fillRect(0, 0, vw, vh);
      ctx.fillStyle = "rgba(186,224,250,0.55)";
      for (const d of drops) ctx.fillRect(d.x * vw, d.y * vh, 1, 9);
    } else if (W.weather === "snow" || (W.weather === "clear" && W.season === 3)) {
      ctx.fillStyle = "rgba(220,236,250,0.12)"; ctx.fillRect(0, 0, vw, vh);
      ctx.fillStyle = "rgba(244,248,255,0.8)";
      for (const d of drops) ctx.fillRect(d.x * vw, d.y * vh, 2, 2);
    }
    if (W.lightningFlash > 0.02) {
      ctx.fillStyle = `rgba(255,252,226,${W.lightningFlash * 0.5})`; ctx.fillRect(0, 0, vw, vh);
    }
  }

  // ---------------- HUD & Inspector ----------------
  function updateHUD() {
    stTime.textContent = `Y${W.year} ${E.SEASONS[W.season].slice(0, 3)}`;
    let maxEra = 0;
    for (const s of W.settlements) if (s.era > maxEra) maxEra = s.era;
    stEra.textContent = E.ERAS[maxEra].name;
    stPop.textContent = String(W.entities.filter((e) => e.cat === "human").length);
    stAni.textContent = String(W.entities.filter((e) => e.cat === "animal").length + W.birds.length);
    stNat.textContent = String(W.countries.length);
    stSet.textContent = String(W.settlements.length);
    stZoom.textContent = W.zoom < 0.35 ? "Atlas" : `${W.zoom.toFixed(1)}×`;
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
      inspSub.textContent = `${selected.role.toUpperCase()} · ${c ? c.name : "Nomad"}`;
      inspBody.innerHTML =
        `<div class="row"><span>Thought</span><span>"${selected.thought}"</span></div>` +
        `<div class="row"><span>Task</span><span>${selected.task}</span></div>` +
        `<div class="row"><span>Home</span><span>${s ? s.name : "None (roaming)"}</span></div>` +
        `<div class="row"><span>Hunger / Warmth</span><span>${Math.round(selected.hunger)}% / ${Math.round(selected.warmth)}%</span></div>` +
        `<div class="row"><span>Traits</span><span>Cur ${Math.round(selected.curiosity * 100)} · Amb ${Math.round(selected.ambition * 100)}</span></div>`;
    } else if (selected.cat === "settlement") {
      const c = E.getCountry(selected.countryId);
      const pop = W.entities.filter((e) => e.cat === "human" && e.settlementId === selected.id).length;
      inspTitle.textContent = selected.name;
      inspSub.textContent = `${selected.tier.toUpperCase()} · ${selected.regionName}`;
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
      inspTitle.textContent = (selected.kind || "Object").toUpperCase();
      inspSub.textContent = "Structure";
      inspBody.innerHTML = `<div class="row"><span>Condition</span><span>100%</span></div>`;
    }
  }

  function renderChronicle() {
    let html = "";
    if (W.countries.length === 0) {
      html += `<div class="nat-meta" style="margin-bottom:8px;">No nations formed yet — watch your Stone Age nomads discover fire & settle!</div>`;
    } else {
      for (const c of W.countries) {
        const sets = W.settlements.filter((s) => s.countryId === c.id);
        const pop = W.entities.filter((e) => e.cat === "human" && e.countryId === c.id).length;
        html += `<div class="nat-card" style="border-left-color:${c.color}" data-cx="${c.x}" data-cy="${c.y}">
          <div class="nat-title"><span>${c.name}</span><span>${E.ERAS[c.era].name}</span></div>
          <div class="nat-meta">${sets.length} settlements · ${pop} people · Laws: ${c.laws.join(", ")}</div>
        </div>`;
      }
    }
    html += `<div style="margin-top:8px;font-weight:700;font-size:0.72rem;color:#ecc86c;">World History</div>`;
    for (const h of W.history.slice(0, 18)) {
      html += `<div class="hist-item"><span class="hist-yr">Y${h.y}</span>${h.text}</div>`;
    }
    chronBody.innerHTML = html;
    chronBody.querySelectorAll(".nat-card").forEach((el) => {
      el.addEventListener("click", () => {
        W.camX = Number(el.dataset.cx);
        W.camY = Number(el.dataset.cy);
        W.zoom = 1.1;
      });
    });
  }

  // ---------------- Pointer / Touch / Wheel Controls ----------------
  const ptrs = new Map();
  let dragging = false, moved = false, lastX = 0, lastY = 0, lastPinch = 0;

  function applyTool(wx, wy) {
    if (toolCat === "inspect") {
      // Check human, settlement, animal, building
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
    } else if (toolCat === "human") {
      if (E.isWaterAt(wx, wy)) { showToast("Place humans on dry land!"); return; }
      const near = W.settlements.find((s) => Math.hypot(s.x - wx, s.y - wy) < 160);
      E.spawnHuman(wx, wy, toolSub.human, near ? near.id : null, near ? near.countryId : null);
      E.spawnBurst(wx, wy, "#ecc86c", 7);
      beep(460);
    } else if (toolCat === "animal") {
      if (toolSub.animal !== "bird" && E.isWaterAt(wx, wy)) { showToast("Place land animals on dry land!"); return; }
      E.spawnAnimal(toolSub.animal, wx, wy);
      E.spawnBurst(wx, wy, "#86d48a", 6);
      beep(420);
    } else if (toolCat === "flora") {
      if (E.isWaterAt(wx, wy)) { showToast("Cannot plant in water!"); return; }
      E.spawnFlora(toolSub.flora, wx, wy);
      E.spawnBurst(wx, wy, "#72c478", 7);
      beep(380);
    } else if (toolCat === "terrain") {
      const tx = Math.floor(wx / TILE), ty = Math.floor(wy / TILE);
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          W.overrides[`${tx + dx},${ty + dy}`] = Number(toolSub.terrain);
        }
      }
      chunkCache.clear();
    } else if (toolCat === "build") {
      if (E.isWaterAt(wx, wy) && toolSub.build !== "dock") { showToast("Build on dry land!"); return; }
      const near = W.settlements.find((s) => Math.hypot(s.x - wx, s.y - wy) < 180);
      E.spawnBuilding(toolSub.build, wx, wy, near ? near.id : null);
      E.spawnBurst(wx, wy, "#ecc86c", 10);
      beep(280, 0.09, "square");
    } else if (toolCat === "weather") {
      W.weather = toolSub.weather;
      showToast(`Weather: ${toolSub.weather}`);
      beep(480);
    } else if (toolCat === "power") {
      if (toolSub.power === "meteor") {
        W.meteors.push({ x: wx - 110, y: wy - 140, tx: wx, ty: wy, t: 0, dur: 0.65 });
        showToast("☄ Incoming meteor!", true);
      } else if (toolSub.power === "lightning") {
        W.lightningFlash = 0.9; W.shake = 5;
        W.particles.push({ kind: "bolt", x: wx, y: wy, life: 0.24, maxLife: 0.24 });
        E.spawnBurst(wx, wy, "#fff2a0", 14, 48);
        beep(110, 0.22, "sawtooth");
      } else if (toolSub.power === "bless") {
        for (const s of W.settlements) {
          if (Math.hypot(s.x - wx, s.y - wy) < 260) {
            s.food += 30; s.wood += 25; s.stone += 15; s.progress += 35;
          }
        }
        E.spawnBurst(wx, wy, "#ffe678", 18, 40);
        showToast("✨ Blessing boosted growth & resources!", true);
      } else if (toolSub.power === "nation") {
        if (E.isWaterAt(wx, wy)) { showToast("Found a tribe on dry land!"); return; }
        const f = E.spawnHuman(wx, wy, "ruler");
        const s = E.foundSettlement(f, wx, wy, null);
        E.spawnHuman(wx + 12, wy + 8, "gatherer", s.id, s.countryId);
        E.spawnHuman(wx - 12, wy + 8, "hunter", s.id, s.countryId);
        E.spawnHuman(wx, wy - 10, "builder", s.id, s.countryId);
      }
    }
  }

  canvas.addEventListener("pointerdown", (ev) => {
    initAudio();
    canvas.setPointerCapture(ev.pointerId);
    ptrs.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    moved = false;
    dragging = true;
    lastX = ev.clientX; lastY = ev.clientY;
    if (ptrs.size === 2) {
      const a = [...ptrs.values()];
      lastPinch = Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y);
    }
  });

  canvas.addEventListener("pointermove", (ev) => {
    if (!ptrs.has(ev.pointerId)) return;
    ptrs.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    if (ptrs.size === 2) {
      const a = [...ptrs.values()];
      const d = Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y);
      const midX = (a[0].x + a[1].x) / 2, midY = (a[0].y + a[1].y) / 2;
      if (lastPinch > 0) zoomAt(midX, midY, d / lastPinch);
      lastPinch = d;
      moved = true;
      return;
    }
    if (!dragging) return;
    const dx = ev.clientX - lastX, dy = ev.clientY - lastY;
    if (Math.hypot(dx, dy) > 3) moved = true;
    if (toolCat === "terrain") {
      const wp = screenToWorld(ev.clientX, ev.clientY);
      applyTool(wp.x, wp.y);
    } else {
      W.camX -= dx / W.zoom;
      W.camY -= dy / W.zoom;
    }
    lastX = ev.clientX; lastY = ev.clientY;
  });

  canvas.addEventListener("pointerup", (ev) => {
    if (!moved && ptrs.size === 1) {
      const wp = screenToWorld(ev.clientX, ev.clientY);
      applyTool(wp.x, wp.y);
    }
    ptrs.delete(ev.pointerId);
    if (ptrs.size === 0) { dragging = false; lastPinch = 0; }
  });
  canvas.addEventListener("pointercancel", (ev) => { ptrs.delete(ev.pointerId); dragging = false; });

  canvas.addEventListener("wheel", (ev) => {
    ev.preventDefault();
    zoomAt(ev.clientX, ev.clientY, ev.deltaY < 0 ? 1.18 : 1 / 1.18);
  }, { passive: false });

  // ---------------- UI Dock Wiring ----------------
  function renderSubbar() {
    const vars = TOOL_VARS[toolCat] || [];
    if (!vars.length) { subbar.hidden = true; subbar.innerHTML = ""; return; }
    subbar.hidden = false;
    subbar.innerHTML = vars.map((v) =>
      `<button type="button" class="subbtn${toolSub[toolCat] === v.id ? " active" : ""}" data-id="${v.id}">${v.icon} ${v.label}</button>`
    ).join("");
    subbar.querySelectorAll(".subbtn").forEach((b) => {
      b.addEventListener("click", () => {
        initAudio();
        toolSub[toolCat] = b.dataset.id;
        if (toolCat === "weather") W.weather = b.dataset.id;
        renderSubbar();
      });
    });
  }

  document.querySelectorAll(".tbtn").forEach((b) => {
    b.addEventListener("click", () => {
      initAudio();
      document.querySelectorAll(".tbtn").forEach((x) => x.classList.remove("active"));
      b.classList.add("active");
      toolCat = b.dataset.cat;
      renderSubbar();
    });
  });

  document.querySelectorAll("[data-speed]").forEach((b) => {
    b.addEventListener("click", () => {
      W.speed = Number(b.dataset.speed);
      document.querySelectorAll("[data-speed]").forEach((x) => x.classList.toggle("active", Number(x.dataset.speed) === W.speed));
    });
  });

  document.getElementById("btnAtlas").addEventListener("click", () => {
    W.zoom = W.zoom < 0.4 ? 1.45 : 0.16;
  });
  document.getElementById("btnLog").addEventListener("click", () => {
    chronicle.hidden = !chronicle.hidden;
    if (!chronicle.hidden) renderChronicle();
  });
  document.getElementById("btnDay").addEventListener("click", () => {
    W.dayCycle = !W.dayCycle;
    if (!W.dayCycle) W.tod = 0.48;
  });
  document.getElementById("btnSound").addEventListener("click", (ev) => {
    initAudio(); soundOn = !soundOn;
    ev.currentTarget.textContent = soundOn ? "🔊" : "🔇";
  });
  document.getElementById("btnReset").addEventListener("click", () => {
    E.clearSave();
    chunkCache.clear();
    E.initWorld();
    E.saveGame();
  });
  document.getElementById("inspClose").addEventListener("click", () => { selected = null; inspector.hidden = true; });
  document.getElementById("chronClose").addEventListener("click", () => { chronicle.hidden = true; });

  window.addEventListener("keydown", (ev) => {
    const pan = 40 / W.zoom;
    if (ev.key === "ArrowLeft" || ev.key === "a") W.camX -= pan;
    else if (ev.key === "ArrowRight" || ev.key === "d") W.camX += pan;
    else if (ev.key === "ArrowUp" || ev.key === "w") W.camY -= pan;
    else if (ev.key === "ArrowDown" || ev.key === "s") W.camY += pan;
    else if (ev.key === " ") { ev.preventDefault(); W.speed = W.speed === 0 ? 1 : 0; }
    else if (ev.key === "+" || ev.key === "=") zoomAt(vw / 2, vh / 2, 1.2);
    else if (ev.key === "-") zoomAt(vw / 2, vh / 2, 1 / 1.2);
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
  renderSubbar();
  updateHUD();

  let lastT = performance.now();
  function loop(now) {
    const dt = (now - lastT) / 1000;
    lastT = now;
    E.update(dt);
    // Move clouds & screen weather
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
