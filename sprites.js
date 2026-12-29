/* =====================================================================
   Terra Pixel 2.2 — Upgraded Hand-Pixeled 1:1 Sprite Atlas
   Richer shading, roof shingles, eaves, bark, character silhouettes &
   unified 1px charcoal-plum (#241d22) / dark-forest (#19321f) outlines
   ===================================================================== */
(function (global) {
  "use strict";

  const INK_ARCH = [36, 29, 34, 255];
  const INK_LEAF = [25, 50, 31, 255];
  const INK_WARM = [52, 34, 26, 255];

  function mk(w, h, drawFn, outline = INK_ARCH) {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const x = c.getContext("2d");
    x.imageSmoothingEnabled = false;
    drawFn(x, w, h);

    if (outline) {
      const id = x.getImageData(0, 0, w, h);
      const d = id.data;
      const alpha = new Uint8Array(w * h);
      for (let i = 0; i < w * h; i++) alpha[i] = d[i * 4 + 3] > 120 ? 1 : 0;
      const out = new Uint8ClampedArray(d);
      for (let y = 0; y < h; y++) {
        for (let px = 0; px < w; px++) {
          const idx = y * w + px;
          if (alpha[idx]) {
            out[idx * 4 + 3] = 255;
            continue;
          }
          const n =
            (px > 0 && alpha[idx - 1]) ||
            (px < w - 1 && alpha[idx + 1]) ||
            (y > 0 && alpha[idx - w]) ||
            (y < h - 1 && alpha[idx + w]);
          if (n) {
            out[idx * 4] = outline[0];
            out[idx * 4 + 1] = outline[1];
            out[idx * 4 + 2] = outline[2];
            out[idx * 4 + 3] = outline[3];
          }
        }
      }
      x.putImageData(new ImageData(out, w, h), 0, 0);
    }
    return c;
  }

  function r(x, cx, cy, col, w = 1, h = 1) {
    x.fillStyle = col;
    x.fillRect(Math.round(cx), Math.round(cy), Math.round(w), Math.round(h));
  }

  function buildSprites() {
    const S = {};

    // ---------- Lush Layered Trees & Flora ----------
    S.oak = mk(28, 32, (x) => {
      // Rooted trunk with bark highlight
      r(x, 12, 20, "#64422c", 4, 10);
      r(x, 12, 21, "#8c603f", 2, 8);
      r(x, 11, 28, "#523522", 2, 2);
      r(x, 15, 28, "#523522", 2, 2);
      // 4-band clustered foliage
      r(x, 5, 11, "#26562e", 18, 10);
      r(x, 7, 6, "#26562e", 14, 7);
      r(x, 4, 13, "#26562e", 5, 6);
      r(x, 19, 13, "#26562e", 5, 6);
      r(x, 6, 10, "#3e7d40", 16, 8);
      r(x, 8, 5, "#3e7d40", 12, 6);
      r(x, 7, 8, "#5ea04e", 10, 6);
      r(x, 15, 9, "#4e8e46", 5, 5);
      r(x, 8, 5, "#86bf62", 7, 3);
      r(x, 10, 4, "#a6d476", 4, 2);
    }, INK_LEAF);

    S.jungle = mk(30, 34, (x) => {
      r(x, 13, 19, "#543826", 4, 13);
      r(x, 13, 21, "#744e36", 2, 10);
      r(x, 3, 10, "#194429", 24, 10);
      r(x, 6, 5, "#194429", 18, 7);
      r(x, 5, 9, "#26643a", 20, 8);
      r(x, 8, 4, "#2d7444", 14, 6);
      r(x, 7, 6, "#469454", 11, 5);
      r(x, 10, 4, "#6cb462", 6, 2);
      // Hanging vine & tropical blossom specks
      r(x, 6, 18, "#2d7444", 1, 5);
      r(x, 22, 17, "#2d7444", 1, 4);
      r(x, 17, 11, "#df5c5c", 2, 2);
      r(x, 8, 13, "#ecc85c", 2, 1);
    }, INK_LEAF);

    S.maple = mk(28, 32, (x) => {
      r(x, 12, 20, "#64402c", 4, 10);
      r(x, 12, 21, "#84583c", 2, 8);
      r(x, 5, 11, "#822a20", 18, 10);
      r(x, 7, 6, "#822a20", 14, 6);
      r(x, 6, 10, "#bc4826", 16, 8);
      r(x, 8, 5, "#d8702e", 12, 6);
      r(x, 9, 5, "#efa03e", 6, 3);
      r(x, 11, 4, "#f6be5a", 3, 2);
    }, [48, 24, 24, 255]);

    S.pine = mk(24, 34, (x) => {
      r(x, 10, 26, "#5a3c28", 4, 6);
      r(x, 10, 27, "#7c5438", 2, 4);
      r(x, 3, 23, "#1d4432", 18, 4);
      r(x, 4, 20, "#275840", 16, 4);
      r(x, 5, 16, "#1d4432", 14, 5);
      r(x, 6, 13, "#326e4d", 12, 4);
      r(x, 7, 9, "#275840", 10, 5);
      r(x, 8, 6, "#3e8058", 8, 4);
      r(x, 9, 3, "#549866", 6, 4);
      r(x, 10, 2, "#76b878", 4, 2);
      r(x, 5, 21, "#4c925e", 5, 1);
      r(x, 7, 14, "#5ca66a", 4, 1);
    }, INK_LEAF);

    S.palm = mk(26, 32, (x) => {
      r(x, 11, 22, "#805a38", 3, 8);
      r(x, 12, 16, "#8c643e", 3, 7);
      r(x, 11, 10, "#9e744a", 3, 7);
      r(x, 11, 20, "#5e4026", 3, 1);
      r(x, 12, 14, "#5e4026", 3, 1);
      r(x, 3, 8, "#3a7b3b", 9, 3);
      r(x, 2, 11, "#4d9548", 5, 2);
      r(x, 14, 8, "#3a7b3b", 9, 3);
      r(x, 19, 11, "#4d9548", 5, 2);
      r(x, 6, 4, "#5aa64d", 6, 4);
      r(x, 14, 4, "#5aa64d", 6, 4);
      r(x, 10, 8, "#664626", 2, 2);
      r(x, 13, 8, "#52361c", 2, 2);
    }, INK_LEAF);

    S.cactus = mk(16, 22, (x) => {
      r(x, 7, 3, "#3e8648", 3, 17);
      r(x, 8, 4, "#5ea862", 1, 15);
      r(x, 2, 9, "#3e8648", 5, 3);
      r(x, 2, 6, "#4d9c54", 2, 5);
      r(x, 10, 11, "#326c3a", 4, 3);
      r(x, 12, 7, "#3e8648", 2, 6);
      r(x, 7, 2, "#f2ca5c", 3, 1);
    }, INK_LEAF);

    S.berry = mk(16, 14, (x) => {
      r(x, 2, 6, "#2a5b32", 12, 6);
      r(x, 3, 4, "#448842", 10, 5);
      r(x, 4, 3, "#6ab054", 6, 3);
      r(x, 4, 7, "#dc3b46", 2, 2);
      r(x, 9, 6, "#ee4e56", 2, 2);
      r(x, 7, 9, "#d63842", 1, 1);
    }, INK_LEAF);

    S.boulder = mk(18, 14, (x) => {
      r(x, 2, 7, "#646974", 14, 5);
      r(x, 4, 3, "#868b96", 10, 6);
      r(x, 4, 4, "#aeb2bc", 6, 3);
      r(x, 10, 8, "#525762", 5, 3);
    });

    S.ore_rock = mk(18, 14, (x) => {
      r(x, 2, 7, "#545a68", 14, 5);
      r(x, 4, 3, "#747b88", 10, 6);
      r(x, 5, 5, "#eab848", 3, 2);
      r(x, 11, 8, "#f4ca62", 2, 2);
      r(x, 9, 4, "#d49830", 2, 1);
    });

    // ---------- Richer Animals ----------
    S.deer = mk(18, 18, (x) => {
      r(x, 4, 11, "#724b2e", 1, 5);
      r(x, 6, 11, "#5c3b24", 1, 5);
      r(x, 10, 11, "#724b2e", 1, 5);
      r(x, 12, 11, "#5c3b24", 1, 5);
      r(x, 3, 7, "#aa7344", 10, 5);
      r(x, 4, 7, "#c8925a", 7, 2);
      r(x, 6, 8, "#e8d6b8", 1, 1);
      r(x, 8, 9, "#e8d6b8", 1, 1);
      r(x, 2, 7, "#f0eadc", 1, 2); // tail
      r(x, 11, 4, "#aa7344", 4, 4);
      r(x, 12, 3, "#be864f", 4, 3);
      r(x, 14, 4, "#241d22", 1, 1);
      // Branched antlers
      r(x, 12, 1, "#dfd2b4", 1, 2);
      r(x, 11, 1, "#dfd2b4", 1, 1);
      r(x, 14, 1, "#dfd2b4", 1, 2);
      r(x, 15, 0, "#dfd2b4", 1, 1);
    });

    S.sheep = mk(16, 14, (x) => {
      r(x, 4, 9, "#423a38", 1, 3);
      r(x, 6, 9, "#362f2e", 1, 3);
      r(x, 9, 9, "#423a38", 1, 3);
      r(x, 2, 4, "#dfd9cc", 9, 6);
      r(x, 3, 2, "#f4f1ea", 7, 4);
      r(x, 4, 3, "#ffffff", 4, 2);
      r(x, 10, 4, "#4b4340", 4, 4);
      r(x, 12, 5, "#f0ece2", 1, 1);
    });

    S.rabbit = mk(12, 12, (x) => {
      r(x, 3, 6, "#d4c0a8", 5, 4);
      r(x, 2, 7, "#f8f4ec", 1, 2);
      r(x, 6, 4, "#e6d4bc", 3, 3);
      r(x, 7, 1, "#d4c0a8", 1, 3);
      r(x, 8, 2, "#e8acb0", 1, 2);
      r(x, 8, 5, "#241d22", 1, 1);
    });

    S.wolf = mk(18, 14, (x) => {
      r(x, 4, 9, "#4e525e", 1, 4);
      r(x, 6, 9, "#424652", 1, 4);
      r(x, 11, 9, "#4e525e", 1, 4);
      r(x, 3, 5, "#727684", 10, 4);
      r(x, 5, 5, "#8f93a2", 6, 2);
      r(x, 1, 6, "#585c68", 2, 3);
      r(x, 11, 3, "#8a8e9c", 5, 4);
      r(x, 12, 1, "#585c68", 1, 2);
      r(x, 14, 2, "#585c68", 1, 1);
      r(x, 14, 4, "#f0c854", 1, 1);
    });

    S.bear = mk(20, 16, (x) => {
      r(x, 4, 11, "#442c1e", 3, 4);
      r(x, 12, 11, "#442c1e", 3, 4);
      r(x, 3, 5, "#66422d", 12, 7);
      r(x, 5, 3, "#7a5239", 8, 4);
      r(x, 13, 5, "#66422d", 5, 5);
      r(x, 16, 7, "#9c785c", 2, 2);
      r(x, 15, 6, "#241d22", 1, 1);
    });

    S.boar = mk(16, 12, (x) => {
      r(x, 3, 8, "#46342a", 1, 3);
      r(x, 10, 8, "#46342a", 1, 3);
      r(x, 2, 4, "#704f3c", 10, 5);
      r(x, 4, 3, "#543a2c", 6, 2);
      r(x, 11, 5, "#d8a896", 3, 3);
      r(x, 13, 7, "#f0eadc", 1, 2);
      r(x, 11, 5, "#241d22", 1, 1);
    });

    S.bison = mk(22, 18, (x) => {
      r(x, 4, 12, "#3a281d", 2, 4);
      r(x, 14, 12, "#3a281d", 2, 4);
      r(x, 2, 5, "#68442e", 14, 8);
      r(x, 8, 2, "#4a2e20", 9, 7);
      r(x, 16, 6, "#362218", 4, 5);
      r(x, 18, 4, "#eae4d6", 1, 2);
    });

    S.bird = mk(10, 8, (x) => {
      r(x, 1, 3, "#f0f4fa", 2, 1);
      r(x, 3, 2, "#f0f4fa", 4, 2);
      r(x, 7, 3, "#f0f4fa", 2, 1);
      r(x, 4, 4, "#b2c4da", 2, 1);
    });

    // ---------- Crisp 12x16 Humans (distinct roles + backpacks/tools!) ----------
    const roles = {
      nomad: { tunic: "#9e7450", shade: "#76543a", hair: "#4a3226", tool: null },
      gatherer: { tunic: "#c88842", shade: "#96622c", hair: "#5c3a22", tool: "#8e5c32" },
      hunter: { tunic: "#b64840", shade: "#82322c", hair: "#36282a", tool: "#d8cbb0" },
      farmer: { tunic: "#64a44a", shade: "#487834", hair: "#885830", tool: "#e2c85c" },
      builder: { tunic: "#467eb4", shade: "#325a82", hair: "#3c2a20", tool: "#98a0aa" },
      scholar: { tunic: "#7e56b4", shade: "#5a3c82", hair: "#dcd0b8", tool: "#f0e2c0" },
      ruler: { tunic: "#d6ae42", shade: "#9c7c28", hair: "#36282e", tool: "#f8dc6a" },
    };
    for (const [role, cfg] of Object.entries(roles)) {
      for (let f = 0; f < 2; f++) {
        S[`h_${role}_${f}`] = mk(12, 16, (x) => {
          const dy = f === 0 ? 0 : -1;
          // Boots
          r(x, f === 0 ? 3 : 2, 12, "#463022", 2, 3);
          r(x, f === 0 ? 6 : 7, 12, "#38241a", 2, 3);
          // Tunic + shaded right side + belt
          r(x, 3, 7 + dy, cfg.tunic, 5, 5);
          r(x, 6, 7 + dy, cfg.shade, 2, 5);
          r(x, 3, 10 + dy, "#523622", 5, 1);
          // Tiny tool / pack
          if (cfg.tool) r(x, 8, 6 + dy, cfg.tool, 1, 5);
          // Head & hair & eyes
          r(x, 3, 2 + dy, "#efc49c", 5, 5);
          r(x, 3, 1 + dy, cfg.hair, 5, 2);
          r(x, 3, 3 + dy, cfg.hair, 1, 2);
          if (role === "ruler") r(x, 3, 0 + dy, "#f8d85c", 5, 1);
          r(x, 5, 4 + dy, "#241d22", 1, 1);
          r(x, 7, 4 + dy, "#241d22", 1, 1);
        });
      }
    }

    // ---------- Detailed Architectural Structures (6 Real Earth Eras) ----------
    S.campfire = mk(16, 16, (x) => {
      r(x, 2, 10, "#868a92", 12, 4);
      r(x, 4, 11, "#543622", 8, 2);
      r(x, 4, 5, "#e26828", 8, 6);
      r(x, 5, 3, "#f4a438", 6, 6);
      r(x, 6, 5, "#ffea8a", 4, 4);
      r(x, 7, 7, "#ffffff", 2, 2);
    });

    S.leanto = mk(22, 18, (x) => {
      r(x, 2, 13, "#6a4a30", 18, 3);
      r(x, 4, 6, "#8e6642", 14, 8);
      r(x, 3, 5, "#567a3a", 16, 5);
      r(x, 5, 4, "#74a04a", 12, 3);
      r(x, 8, 10, "#342620", 6, 5);
    }, INK_WARM);

    S.tent = mk(24, 20, (x) => {
      r(x, 2, 14, "#b29466", 20, 4);
      r(x, 4, 10, "#c8aa7e", 16, 5);
      r(x, 7, 6, "#dac092", 10, 5);
      r(x, 10, 2, "#8c643c", 4, 5);
      r(x, 12, 7, "#9c7e56", 6, 8); // shaded right fold
      r(x, 9, 11, "#3e2e24", 5, 7);
    });

    S.hut = mk(28, 28, (x) => {
      // Stone foundation
      r(x, 4, 22, "#92949a", 20, 3);
      // Timber framed walls
      r(x, 5, 14, "#b88e5e", 18, 8);
      r(x, 14, 14, "#926d44", 9, 8);
      r(x, 5, 14, "#6e4b2e", 2, 8);
      r(x, 21, 14, "#583a24", 2, 8);
      // Door & warm glowing window
      r(x, 8, 17, "#4f3422", 4, 6);
      r(x, 15, 16, "#f2d27c", 4, 3);
      r(x, 16, 16, "#fff0b2", 2, 2);
      // Layered golden thatch roof
      r(x, 2, 10, "#b87c3e", 24, 5);
      r(x, 5, 6, "#ce944e", 18, 5);
      r(x, 8, 3, "#e0aa60", 12, 4);
      r(x, 3, 12, "#8f5e2e", 22, 1);
    });

    S.farm = mk(28, 18, (x) => {
      // Wooden fence rim
      r(x, 1, 2, "#825836", 26, 14);
      r(x, 3, 4, "#6a462b", 22, 10);
      for (let ry = 5; ry <= 12; ry += 2) {
        r(x, 4, ry, "#4e3420", 20, 1);
        r(x, 4, ry - 1, "#d8ba4e", 19, 1);
      }
      r(x, 21, 5, "#e8c85a", 4, 4); // hay bale
    }, INK_WARM);

    S.house = mk(30, 30, (x) => {
      // Cool-grey stone foundation & plaster walls
      r(x, 4, 24, "#8a8c94", 22, 3);
      r(x, 5, 14, "#dad7d0", 20, 10);
      r(x, 15, 14, "#b2b2b6", 10, 10);
      // Timber cross-beams
      r(x, 5, 19, "#6a482e", 20, 1);
      // Door & windows
      r(x, 8, 18, "#6a442c", 4, 7);
      r(x, 16, 16, "#f4d884", 4, 3);
      r(x, 21, 16, "#e8c870", 2, 3);
      // Terracotta shingled roof + chimney
      r(x, 2, 10, "#b4523e", 26, 5);
      r(x, 5, 6, "#cc6650", 20, 5);
      r(x, 8, 3, "#dc7a62", 14, 3);
      r(x, 4, 12, "#8c3d2e", 22, 1);
      r(x, 20, 2, "#8a8480", 4, 6);
      r(x, 19, 1, "#b2aca8", 6, 2);
    });

    S.windmill = mk(28, 36, (x) => {
      r(x, 6, 15, "#dad6cc", 16, 17);
      r(x, 14, 15, "#aeaeb2", 8, 17);
      r(x, 8, 9, "#8c5034", 12, 7);
      r(x, 10, 5, "#ac6644", 8, 5);
      r(x, 12, 26, "#583a24", 4, 6);
      r(x, 12, 12, "#462e1e", 4, 4);
      r(x, 7, 21, "#a29e98", 14, 1);
    });

    S.castle = mk(38, 38, (x) => {
      // Main keep & courtyard walls
      r(x, 4, 17, "#c6c8ce", 30, 17);
      r(x, 19, 17, "#969aa4", 15, 17);
      // Flanking towers
      r(x, 2, 10, "#babcc4", 8, 24);
      r(x, 28, 10, "#969aa4", 8, 24);
      // Central tall keep
      r(x, 12, 7, "#d6d8de", 14, 27);
      // Slate blue roofs
      r(x, 1, 6, "#3a5a8e", 10, 4);
      r(x, 27, 6, "#2c4672", 10, 4);
      r(x, 11, 3, "#3a5a8e", 16, 4);
      // Gate & warm windows
      r(x, 16, 25, "#463022", 6, 9);
      r(x, 17, 13, "#f2d882", 4, 5);
      r(x, 5, 15, "#f2d882", 2, 3);
      r(x, 31, 15, "#d8bc6c", 2, 3);
      // Banner
      r(x, 18, 0, "#d44642", 5, 3);
    });

    S.market = mk(32, 26, (x) => {
      r(x, 3, 14, "#c89e6a", 26, 8);
      r(x, 16, 14, "#9c764c", 13, 8);
      for (let i = 0; i < 6; i++) {
        r(x, 2 + i * 4.5, 8, i % 2 === 0 ? "#2c8682" : "#f2ead6", 5, 6);
      }
      r(x, 3, 6, "#206864", 26, 2);
      r(x, 6, 16, "#ecc85c", 4, 3);
      r(x, 13, 17, "#d95858", 4, 2);
      r(x, 20, 16, "#6ea858", 4, 3);
    });

    S.dock = mk(28, 16, (x) => {
      r(x, 2, 3, "#a87c52", 24, 8);
      r(x, 2, 6, "#785436", 24, 1);
      r(x, 2, 9, "#785436", 24, 1);
      r(x, 4, 11, "#583c24", 3, 4);
      r(x, 21, 11, "#583c24", 3, 4);
    });

    S.factory = mk(34, 34, (x) => {
      r(x, 3, 16, "#a65442", 28, 14);
      r(x, 17, 16, "#7e3e32", 14, 14);
      r(x, 5, 11, "#626872", 24, 5);
      r(x, 6, 3, "#545862", 5, 11);
      r(x, 15, 6, "#686e78", 4, 8);
      r(x, 8, 22, "#f2d882", 4, 4);
      r(x, 15, 22, "#f2d882", 4, 4);
      r(x, 22, 22, "#d8bc6c", 4, 4);
    });

    S.solar = mk(30, 28, (x) => {
      r(x, 4, 14, "#edf0f5", 22, 10);
      r(x, 15, 14, "#c6ceda", 11, 10);
      r(x, 7, 17, "#5a9ec4", 6, 5);
      r(x, 17, 17, "#82c8e8", 5, 4);
      r(x, 2, 8, "#2a548c", 26, 6);
      r(x, 5, 9, "#5492ce", 7, 2);
      r(x, 14, 9, "#5492ce", 7, 2);
      r(x, 23, 9, "#4680ba", 3, 2);
    });

    S.lighthouse = mk(20, 38, (x) => {
      for (let i = 0; i < 6; i++) {
        r(x, 5, 30 - i * 4, i % 2 === 0 ? "#ecece8" : "#c8443c", 10, 4);
        r(x, 11, 30 - i * 4, i % 2 === 0 ? "#c8c8c6" : "#9c322c", 4, 4);
      }
      r(x, 4, 6, "#f8e898", 12, 5);
      r(x, 5, 2, "#3a4a5a", 10, 4);
    });

    S.boat = mk(20, 16, (x) => {
      r(x, 2, 10, "#8e5c38", 16, 3);
      r(x, 4, 13, "#684226", 12, 1);
      r(x, 9, 2, "#583c24", 1, 8);
      r(x, 10, 2, "#f6f0de", 7, 7);
    });

    return S;
  }

  global.TerraSprites = { buildSprites };
})(window);
