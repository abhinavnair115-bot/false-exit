// Virtual world dimensions (16:9 widescreen, fits phones in landscape & desktop cleanly)
export const WORLD_W = 960;
export const WORLD_H = 540;

// Physics constants
export const PLAYER_W = 24;
export const PLAYER_H = 32;
export const GRAVITY = 1650;
export const JUMP_VEL = -575;
export const MOVE_SPEED = 278;

/**
 * Helper to create a static solid rectangle.
 */
const rect = (x, y, w, h, kind = 'solid') => ({ x, y, w, h, kind });

/**
 * Helper to create a static spike triangle group.
 * dir: 'up' | 'down' | 'left' | 'right'
 */
const spike = (x, y, w, h, dir = 'up', extra = {}) => ({
  x,
  y,
  w,
  h,
  dir,
  active: true,
  ...extra
});

/**
 * Shared lone spike gag: sits completely motionless at the exact same spot
 * for Levels 1, 2, 3, 4, and 5... then FINALLY wakes up and moves on Level 6!
 */
const LONE_SPIKE_BASE = {
  bracketX: 168,
  bracketY: 222,
  bracketW: 36,
  bracketH: 14,
  x: 174,
  y: 236,
  w: 24,
  h: 24
};

export const LEVEL_DEFS = [
  // ============================================================
  // LEVEL 1 — FIRST STEPS
  // Teaches:
  //  - Lone Spike (1/5: completely still)
  //  - Fake gap ×3 (safe twice to walk over, collapses on 3rd trust!)
  //  - Pit slides along under you as you jump, matching speed, stops if you hesitate!
  // ============================================================
  {
    id: 1,
    name: 'FIRST STEPS',
    hint: '',
    palette: {
      bgTop: '#f8be74',
      bgBottom: '#e5884e',
      fg: '#2b1c16',
      fgHighlight: '#4a3228',
      accent: '#fff4dc',
      doorInner: '#ffe2ad',
      subtle: 'rgba(43, 28, 22, 0.22)'
    },
    spawn: { x: 58, y: 388 },
    loneSpike: { ...LONE_SPIKE_BASE, wakesUp: false, index: 1 },
    solids: [
      rect(0, 0, 26, WORLD_H, 'wall'),
      rect(WORLD_W - 26, 0, 26, WORLD_H, 'wall'),
      rect(0, 420, 212, 120), // Start floor
      rect(290, 420, 72, 120), // Island A
      rect(440, 420, 72, 120), // Island B
      rect(592, 420, 368, 120) // Right floor (carved dynamically by slidingPit!)
    ],
    // 3 visually identical gaps. Stepping on fake gaps #1 and #2 works safely.
    // The 3rd time you trust one, it collapses beneath your feet!
    fakeGaps: [
      { id: 'g1', x: 212, y: 420, w: 78, h: 16 },
      { id: 'g2', x: 362, y: 420, w: 78, h: 16 },
      { id: 'g3', x: 512, y: 420, w: 80, h: 16 }
    ],
    // Sliding pit carved out of the floor segment [592..934].
    // Matches your horizontal speed as you jump right; stops if you hesitate!
    slidingPit: {
      floorStart: 592,
      floorEnd: 934,
      floorY: 420,
      floorH: 120,
      x: 688,
      w: 66,
      minX: 646,
      maxX: 804
    },
    spikes: [],
    hiddenGem: { id: 'gem-1', x: 401, y: 344, color: '#ff5a5f', name: 'Ruby' },
    doors: [
      { id: 'exit', x: 874, y: 360, w: 38, h: 60, real: true, mode: 'normal' }
    ]
  },

  // ============================================================
  // LEVEL 2 — TWO DOORS
  // Teaches:
  //  - Lone Spike (2/5: still motionless)
  //  - Floor quietly scrolls backward ONLY while you're in the air
  //  - Two doors: fake spotless door vs real spike-covered door whose spikes retract last second!
  // ============================================================
  {
    id: 2,
    name: 'TWO DOORS',
    hint: '',
    palette: {
      bgTop: '#ee916d',
      bgBottom: '#cc604b',
      fg: '#2b1917',
      fgHighlight: '#4e2e2a',
      accent: '#ffead2',
      doorInner: '#ffd9b0',
      subtle: 'rgba(43, 25, 23, 0.22)'
    },
    spawn: { x: 58, y: 388 },
    loneSpike: { ...LONE_SPIKE_BASE, wakesUp: false, index: 2 },
    airScrollFloor: {
      speed: 98, // scrolls left (backward) only while !player.onGround
      maxShift: 92
    },
    solids: [
      rect(0, 0, 26, WORLD_H, 'wall'),
      rect(WORLD_W - 26, 0, 26, WORLD_H, 'wall'),
      rect(0, 420, 412, 120), // Left floor (carries small hurdle spike)
      rect(498, 420, 462, 120), // Right floor (86px gap initially, scrolls left in air!)
      rect(558, 350, 96, 20, 'platform'), // Step ledge to upper door
      rect(678, 286, 210, 22, 'platform') // Upper ledge for real spike-covered door
    ],
    // Hurdle spikes on floor (scroll subtly left while airborne!)
    spikes: [
      spike(228, 396, 24, 24, 'up', { scrollsWithAir: true }),
      spike(338, 396, 24, 24, 'up', { scrollsWithAir: true })
    ],
    doors: [
      // Spotless inviting door -> FAKE! Pops spikes when approached!
      {
        id: 'fake',
        x: 800,
        y: 360,
        w: 38,
        h: 60,
        real: false,
        mode: 'trap'
      },
      // Menacing spike-covered door -> REAL! Spikes retract at the very last second!
      {
        id: 'real',
        x: 786,
        y: 226,
        w: 38,
        h: 60,
        real: true,
        mode: 'retract-spikes',
        retractDist: 78
      }
    ],
    hiddenGem: { id: 'gem-2', x: 606, y: 278, color: '#ffab40', name: 'Amber' }
  },

  // ============================================================
  // LEVEL 3 — UPSIDE DOWN
  // Teaches:
  //  - Lone Spike (3/5: still motionless)
  //  - Gravity flips on your SECOND jump, not your first!
  //  - Left & right swap after touching a harmless-looking coin!
  // ============================================================
  {
    id: 3,
    name: 'UPSIDE DOWN',
    hint: '1: JUMP  ·  2: FLIP',
    palette: {
      bgTop: '#f0be5b',
      bgBottom: '#c98e33',
      fg: '#261e11',
      fgHighlight: '#473921',
      accent: '#fff7de',
      doorInner: '#ffe8a8',
      subtle: 'rgba(38, 30, 17, 0.22)'
    },
    spawn: { x: 58, y: 388 },
    loneSpike: { ...LONE_SPIKE_BASE, wakesUp: false, index: 3 },
    flipOnSecondJump: true,
    solids: [
      rect(0, 0, 26, WORLD_H, 'wall'),
      rect(WORLD_W - 26, 0, 26, WORLD_H, 'wall'),
      rect(0, 0, WORLD_W, 46, 'ceiling'), // Solid ceiling walkway
      rect(0, 420, 300, 120), // Start ledge
      rect(300, 496, 300, 44), // Pit floor (covered in spikes)
      rect(600, 420, 360, 120) // Goal ledge
    ],
    spikes: [
      // Pit spikes encourage flipping UP to the ceiling
      spike(306, 474, 288, 22, 'up', { count: 12 }),
      // Ceiling spike hurdle (jump over with Jump #3 — normal hop!)
      spike(448, 46, 44, 22, 'down', { count: 2 }),
      // Small playful spike after the swap-control coin!
      spike(786, 396, 24, 24, 'up')
    ],
    swapCoins: [
      { id: 'c1', x: 678, y: 388, r: 14, collected: false }
    ],
    hiddenGem: { id: 'gem-3', x: 112, y: 92, color: '#4cd98e', name: 'Emerald' },
    doors: [
      { id: 'exit', x: 874, y: 360, w: 38, h: 60, real: true, mode: 'normal' }
    ]
  },

  // ============================================================
  // LEVEL 4 — DON'T STOP
  // Teaches:
  //  - Lone Spike (4/5: still motionless)
  //  - Standing still is deadly! (floor spikes erupt beneath your feet if you stop)
  //  - The door runs away, and you catch it ONLY by walking away from it!
  // ============================================================
  {
    id: 4,
    name: "DON'T STOP",
    hint: 'KEEP MOVING',
    palette: {
      bgTop: '#e38373',
      bgBottom: '#b85a53',
      fg: '#261719',
      fgHighlight: '#472c30',
      accent: '#ffeae4',
      doorInner: '#ffd1c4',
      subtle: 'rgba(38, 23, 25, 0.24)'
    },
    spawn: { x: 58, y: 388 },
    loneSpike: { ...LONE_SPIKE_BASE, wakesUp: false, index: 4 },
    stillnessKills: {
      grace: 0.68 // seconds standing still before floor spikes erupt
    },
    solids: [
      rect(0, 0, 26, WORLD_H, 'wall'),
      rect(WORLD_W - 26, 0, 26, WORLD_H, 'wall'),
      rect(0, 420, 290, 120),
      rect(290, 420, 180, 120),
      rect(470, 420, 490, 120)
    ],
    spikes: [
      spike(262, 396, 24, 24, 'up'),
      spike(408, 396, 24, 24, 'up')
    ],
    hiddenGem: { id: 'gem-4', x: 340, y: 318, color: '#4da6ff', name: 'Sapphire' },
    doors: [
      {
        id: 'runaway',
        x: 748,
        y: 360,
        w: 38,
        h: 60,
        real: true,
        mode: 'runaway',
        minX: 500,
        maxX: 882
      }
    ]
  },

  // ============================================================
  // LEVEL 5 — FREEZE
  // Teaches:
  //  - Lone Spike (5/5: still motionless for its 5th straight level!)
  //  - Moving is deadly! (direct reversal of Level 4 — ferry + Red/Green Eye)
  //  - You reach the door and IT FALLS ON YOU!
  // ============================================================
  {
    id: 5,
    name: 'FREEZE',
    hint: '',
    palette: {
      bgTop: '#9bbd8c',
      bgBottom: '#5e8257',
      fg: '#1a2418',
      fgHighlight: '#31442d',
      accent: '#f4f9ea',
      doorInner: '#e4f0c9',
      subtle: 'rgba(26, 36, 24, 0.22)'
    },
    spawn: { x: 84, y: 388 },
    loneSpike: { ...LONE_SPIKE_BASE, wakesUp: false, index: 5 },
    movingKills: {
      safeDuration: 1.65,
      warnDuration: 0.48,
      freezeDuration: 1.15,
      safeZoneX: 730 // Past x=730 the eye stays shut so you can focus on the falling door!
    },
    ferryPlatform: {
      x: 42,
      y: 420,
      w: 88,
      h: 20,
      minX: 42,
      maxX: 318,
      speed: 128
    },
    solids: [
      rect(0, 0, 26, WORLD_H, 'wall'),
      rect(WORLD_W - 26, 0, 26, WORLD_H, 'wall'),
      rect(0, 420, 46, 120), // Tiny left lip
      rect(406, 420, 554, 120) // Right bridge + door ledge
    ],
    spikes: [
      // Under-ferry hazard strip (safe while riding ferry!)
      spike(50, 498, 352, 22, 'up', { count: 16 }),
      // Floor spikes between ferry and right bridge — just sit on ferry & drop cleanly at end!
      spike(520, 420, 24, 24, 'up', { hiddenSafe: true })
    ],
    hiddenGem: { id: 'gem-5', x: 372, y: 326, color: '#ffe066', name: 'Topaz' },
    doors: [
      {
        id: 'falling',
        x: 822,
        y: 360,
        w: 38,
        h: 60,
        real: true,
        mode: 'falling-door',
        triggerDist: 72
      }
    ]
  },

  // ============================================================
  // LEVEL 6 — META
  // Teaches:
  //  - THE LONE SPIKE FINALLY MOVES! (after 5 levels of stillness!)
  //  - The Pause button is part of the level, drops to crush you, and becomes a stepping stone!
  //  - Spikes copy your jumps with a 1-second delay, chasing your own path!
  // ============================================================
  {
    id: 6,
    name: 'META',
    hint: '',
    palette: {
      bgTop: '#8aa0b5',
      bgBottom: '#52687e',
      fg: '#16202a',
      fgHighlight: '#2c3d4e',
      accent: '#fff1d6',
      doorInner: '#ffe0a8',
      subtle: 'rgba(22, 32, 42, 0.22)'
    },
    spawn: { x: 58, y: 388 },
    // FINALLY moves after 5 straight levels sitting completely still!
    loneSpike: { ...LONE_SPIKE_BASE, wakesUp: true, index: 6 },
    pauseCrush: {
      x: 462,
      y: 16,
      w: 50,
      h: 44,
      triggerX: 398,
      landY: 376 // rests solidly on floor y=420 (420 - 44 = 376) -> stepping stone to ledge y=300!
    },
    echoSpikes: {
      delay: 1.0, // 1.0 second delay mirroring your jumps!
      startX: 525, // activates once you climb onto upper deck
      count: 2
    },
    solids: [
      rect(0, 0, 26, WORLD_H, 'wall'),
      rect(WORLD_W - 26, 0, 26, WORLD_H, 'wall'),
      rect(0, 420, 540, 120), // Lower deck
      rect(540, 300, 420, 240) // High upper deck (120px up -> jump on fallen Pause button!)
    ],
    spikes: [
      // Gentle upper deck hurdle spikes to make echo-jump spikes hilarious
      spike(666, 276, 24, 24, 'up'),
      spike(786, 276, 24, 24, 'up')
    ],
    hiddenGem: { id: 'gem-6', x: 726, y: 204, color: '#f597da', name: 'Prism' },
    doors: [
      { id: 'exit', x: 874, y: 240, w: 38, h: 60, real: true, mode: 'normal' }
    ]
  },

  // ============================================================
  // LEVEL 7 — LEVEL 7
  // ============================================================
  {
    id: 7,
    name: 'LEVEL 7',
    hint: '',
    palette: {
      bgTop: '#e69754',
      bgBottom: '#b9494a',
      fg: '#1e1517',
      fgHighlight: '#3b282c',
      accent: '#fff3d6',
      doorInner: '#ffe082',
      subtle: 'rgba(30, 21, 23, 0.24)'
    },
    spawn: { x: 64, y: 356 },
    levelBadgePlatform: {
      startX: 24,
      startY: 22,
      targetX: 304,
      targetY: 388,
      w: 132,
      h: 34,
      triggerX: 148
    },
    fakeCompleteBanner: true,
    echoSpikes: {
      delay: 1.0,
      startX: 560,
      stopOnBanner: true,
      count: 1
    },
    solids: [
      rect(0, 0, 26, WORLD_H, 'wall'),
      rect(WORLD_W - 26, 0, 26, WORLD_H, 'wall'),
      rect(0, 388, 224, 152), // Left cliff
      rect(516, 388, 444, 152) // Right victory deck (292px gap bridged by LEVEL 7!)
    ],
    spikes: [],
    swapCoins: [
      // Cheeky optional floating coin
      { id: 'c7', x: 632, y: 302, r: 14, collected: false }
    ],
    doors: [
      { id: 'fake-win', x: 846, y: 328, w: 38, h: 60, real: true, mode: 'fake-complete' }
    ]
  },

  // ============================================================
  // LEVEL 8 — TRUST ISSUES
  // The fake pit from earlier levels is NOW REAL!
  // ============================================================
  {
    id: 8,
    name: 'TRUST ISSUES',
    hint: '',
    palette: {
      bgTop: '#d97a54',
      bgBottom: '#9e4736',
      fg: '#231614',
      fgHighlight: '#472d28',
      accent: '#ffedd6',
      doorInner: '#ffd4a3',
      subtle: 'rgba(35, 22, 20, 0.24)'
    },
    spawn: { x: 58, y: 388 },
    solids: [
      rect(0, 0, 26, WORLD_H, 'wall'),
      rect(WORLD_W - 26, 0, 26, WORLD_H, 'wall'),
      rect(0, 420, 224, 120),
      rect(310, 420, 148, 120),
      rect(548, 420, 142, 120),
      rect(784, 420, 176, 120)
    ],
    // Visually identical dashed fake-gap markings — except ALL THREE are real pits!
    decoyGapLines: [
      { x: 224, y: 420, w: 86 },
      { x: 458, y: 420, w: 90 },
      { x: 690, y: 420, w: 94 }
    ],
    spikes: [
      spike(372, 396, 24, 24, 'up')
    ],
    doors: [
      { id: 'exit', x: 874, y: 360, w: 38, h: 60, real: true, mode: 'normal' }
    ]
  },

  // ============================================================
  // LEVEL 9 — COPYCAT
  // Spikes repeat your moves 1.0 second later!
  // ============================================================
  {
    id: 9,
    name: 'COPYCAT',
    hint: '1.0s BEHIND YOU',
    palette: {
      bgTop: '#c9886b',
      bgBottom: '#7e4e4a',
      fg: '#1e1616',
      fgHighlight: '#3d2c2c',
      accent: '#fff0e0',
      doorInner: '#ffd9b8',
      subtle: 'rgba(30, 22, 22, 0.24)'
    },
    spawn: { x: 54, y: 388 },
    echoSpikes: {
      delay: 1.0,
      startX: 108,
      count: 2
    },
    solids: [
      rect(0, 0, 26, WORLD_H, 'wall'),
      rect(WORLD_W - 26, 0, 26, WORLD_H, 'wall'),
      rect(0, 420, 960, 120),
      rect(356, 344, 118, 22, 'platform'),
      rect(550, 286, 118, 22, 'platform'),
      rect(746, 344, 214, 196)
    ],
    spikes: [
      spike(238, 396, 24, 24, 'up'),
      spike(402, 396, 24, 24, 'up'),
      spike(612, 396, 24, 24, 'up')
    ],
    doors: [
      { id: 'exit', x: 874, y: 284, w: 38, h: 60, real: true, mode: 'normal' }
    ]
  },

  // ============================================================
  // LEVEL 10 — MIRROR
  // Left and right swap halfway across!
  // ============================================================
  {
    id: 10,
    name: 'MIRROR',
    hint: '',
    palette: {
      bgTop: '#7aaea8',
      bgBottom: '#436e73',
      fg: '#162124',
      fgHighlight: '#2c4146',
      accent: '#effbf8',
      doorInner: '#ccefe9',
      subtle: 'rgba(22, 33, 36, 0.24)'
    },
    spawn: { x: 58, y: 388 },
    mirrorLineX: 468,
    solids: [
      rect(0, 0, 26, WORLD_H, 'wall'),
      rect(WORLD_W - 26, 0, 26, WORLD_H, 'wall'),
      rect(0, 420, 560, 120),
      rect(646, 420, 314, 120)
    ],
    spikes: [
      spike(276, 396, 24, 24, 'up'),
      spike(748, 396, 24, 24, 'up')
    ],
    doors: [
      { id: 'exit', x: 874, y: 360, w: 38, h: 60, real: true, mode: 'normal' }
    ]
  },

  // ============================================================
  // LEVEL 11 — RUNAWAY DOOR
  // The door flees until you walk away from it!
  // ============================================================
  {
    id: 11,
    name: 'RUNAWAY DOOR',
    hint: '',
    palette: {
      bgTop: '#f0b857',
      bgBottom: '#bf6c34',
      fg: '#261910',
      fgHighlight: '#4a3221',
      accent: '#fff5de',
      doorInner: '#ffe29c',
      subtle: 'rgba(38, 25, 16, 0.24)'
    },
    spawn: { x: 58, y: 388 },
    solids: [
      rect(0, 0, 26, WORLD_H, 'wall'),
      rect(WORLD_W - 26, 0, 26, WORLD_H, 'wall'),
      rect(0, 420, 960, 120),
      rect(240, 346, 108, 20, 'platform'),
      rect(612, 346, 108, 20, 'platform')
    ],
    spikes: [
      spike(468, 396, 24, 24, 'up')
    ],
    doors: [
      {
        id: 'runaway-11',
        x: 760,
        y: 360,
        w: 38,
        h: 60,
        real: true,
        mode: 'runaway',
        minX: 110,
        maxX: 882
      }
    ]
  },

  // ============================================================
  // LEVEL 12 — UPSIDE DOWN
  // Your second jump flips gravity!
  // ============================================================
  {
    id: 12,
    name: 'UPSIDE DOWN',
    hint: '1: JUMP  ·  2: FLIP',
    palette: {
      bgTop: '#8e84a8',
      bgBottom: '#574e6e',
      fg: '#1c1826',
      fgHighlight: '#362e49',
      accent: '#fff3d6',
      doorInner: '#f0e2ff',
      subtle: 'rgba(255, 243, 214, 0.22)'
    },
    spawn: { x: 58, y: 388 },
    flipOnSecondJump: true,
    solids: [
      rect(0, 0, 26, WORLD_H, 'wall'),
      rect(WORLD_W - 26, 0, 26, WORLD_H, 'wall'),
      rect(0, 0, WORLD_W, 44, 'ceiling'),
      rect(0, 420, 224, 120),
      rect(224, 496, 236, 44), // Pit 1 bottom
      rect(460, 420, 136, 120), // Mid landing island
      rect(596, 496, 194, 44), // Pit 2 bottom
      rect(790, 420, 170, 120) // Goal ledge
    ],
    spikes: [
      spike(228, 474, 228, 22, 'up', { count: 9 }),
      spike(324, 44, 44, 22, 'down', { count: 2 }),
      spike(600, 474, 186, 22, 'up', { count: 8 }),
      spike(672, 44, 44, 22, 'down', { count: 2 })
    ],
    doors: [
      { id: 'exit', x: 874, y: 360, w: 38, h: 60, real: true, mode: 'normal' }
    ]
  },

  // ============================================================
  // LEVEL 13 — DON'T STOP
  // The floor crumbles beneath you if you stand still!
  // ============================================================
  {
    id: 13,
    name: "DON'T STOP",
    hint: 'KEEP MOVING',
    palette: {
      bgTop: '#df7b5b',
      bgBottom: '#8f392c',
      fg: '#231412',
      fgHighlight: '#472824',
      accent: '#ffedd6',
      doorInner: '#ffd1a8',
      subtle: 'rgba(35, 20, 18, 0.24)'
    },
    spawn: { x: 58, y: 388 },
    solids: [
      rect(0, 0, 26, WORLD_H, 'wall'),
      rect(WORLD_W - 26, 0, 26, WORLD_H, 'wall'),
      rect(808, 420, 152, 120) // Solid goal anchor
    ],
    // Entire run is crumbling floor tiles — standing still destroys the tile under you!
    crumblingTiles: Array.from({ length: 16 }, (_, i) => ({
      id: `ct-${i}`,
      x: 40 + i * 48,
      y: 420,
      w: 47,
      h: 28,
      standLimit: 0.46,
      walkLimit: 0.92
    })),
    spikes: [
      spike(340, 396, 24, 24, 'up'),
      spike(580, 396, 24, 24, 'up')
    ],
    doors: [
      { id: 'exit', x: 874, y: 360, w: 38, h: 60, real: true, mode: 'normal' }
    ]
  },

  // ============================================================
  // LEVEL 14 — FAKE VICTORY
  // "Level Complete" appears, then the letters fall on you!
  // ============================================================
  {
    id: 14,
    name: 'FAKE VICTORY',
    hint: '',
    palette: {
      bgTop: '#e89d58',
      bgBottom: '#b84c52',
      fg: '#211417',
      fgHighlight: '#42282e',
      accent: '#fff4dc',
      doorInner: '#ffe082',
      subtle: 'rgba(33, 20, 23, 0.22)'
    },
    spawn: { x: 58, y: 388 },
    fakeCompleteBanner: {
      floorY: 420,
      minX: 52,
      maxX: 908,
      portalX: 458,
      fullArena: true
    },
    solids: [
      rect(0, 0, 26, WORLD_H, 'wall'),
      rect(WORLD_W - 26, 0, 26, WORLD_H, 'wall'),
      rect(0, 420, 960, 120)
    ],
    spikes: [
      spike(330, 396, 24, 24, 'up')
    ],
    doors: [
      { id: 'fake-win-14', x: 856, y: 360, w: 38, h: 60, real: true, mode: 'fake-complete' }
    ]
  },

  // ============================================================
  // LEVEL 15 — FINAL EXAM
  // Gauntlet mixing earlier traps + ONE NEW TWIST AT THE DOOR (Mimic lunge!)
  // Beating it shows a fake "THE END" screen -> 3s -> SNAP -> Level 16!
  // ============================================================
  {
    id: 15,
    name: 'FINAL EXAM',
    hint: '',
    palette: {
      bgTop: '#b5564d',
      bgBottom: '#4a262a',
      fg: '#1a1112',
      fgHighlight: '#382426',
      accent: '#ffe8b0',
      doorInner: '#ffd166',
      subtle: 'rgba(255, 232, 176, 0.2)'
    },
    spawn: { x: 54, y: 388 },
    mirrorLineX: 468,
    echoSpikes: {
      delay: 1.0,
      startX: 484,
      count: 1
    },
    triggersFakeEnd: true,
    solids: [
      rect(0, 0, 26, WORLD_H, 'wall'),
      rect(WORLD_W - 26, 0, 26, WORLD_H, 'wall'),
      rect(0, 420, 130, 120),
      // 130..216 is a decoy real gap (Trust Issues!)
      // 216..360 are 3 crumbling tiles (Don't Stop!)
      rect(360, 420, 212, 120),
      // 572..658 is a real gap right after the Mirror seam!
      rect(658, 420, 302, 120)
    ],
    decoyGapLines: [
      { x: 130, y: 420, w: 86 }
    ],
    crumblingTiles: [
      { id: 'f15-1', x: 216, y: 420, w: 47, h: 28, standLimit: 0.48, walkLimit: 0.96 },
      { id: 'f15-2', x: 264, y: 420, w: 47, h: 28, standLimit: 0.48, walkLimit: 0.96 },
      { id: 'f15-3', x: 312, y: 420, w: 47, h: 28, standLimit: 0.48, walkLimit: 0.96 }
    ],
    spikes: [
      spike(420, 396, 24, 24, 'up')
    ],
    doors: [
      // NEW TWIST: Mimic Door lunges at you once when approached, then collapses open exhausted!
      {
        id: 'mimic-15',
        x: 864,
        y: 360,
        w: 38,
        h: 60,
        real: true,
        mode: 'mimic-lunge',
        triggerDist: 108,
        stopX: 702
      }
    ]
  },

  // ============================================================
  // LEVEL 16 — THE SNAP (Hidden Bonus Level!)
  // Stays hidden until Level 15 is beaten.
  // Trigger The Snap (tap LEVEL 16 badge 6x or collect all 6 gems) to dust half
  // the spikes and half the platforms — and hope your floor survives!
  // ============================================================
  {
    id: 16,
    name: 'THE SNAP',
    secret: true,
    hint: 'TAP "LEVEL 16" × 6',
    palette: {
      bgTop: '#2e2725',
      bgBottom: '#161212',
      fg: '#0f0c0c',
      fgHighlight: '#d9a441',
      accent: '#fff2cf',
      doorInner: '#ffe082',
      subtle: 'rgba(255, 224, 130, 0.24)'
    },
    spawn: { x: 56, y: 388 },
    solids: [
      rect(0, 0, 26, WORLD_H, 'wall'),
      rect(WORLD_W - 26, 0, 26, WORLD_H, 'wall'),
      // 11 modular snap-able floor segments spanning x = 26..836
      rect(26, 420, 74, 120, 'snap-floor'),
      rect(104, 420, 70, 120, 'snap-floor'),
      rect(178, 420, 70, 120, 'snap-floor'),
      rect(252, 420, 70, 120, 'snap-floor'),
      rect(326, 420, 70, 120, 'snap-floor'),
      rect(400, 420, 70, 120, 'snap-floor'),
      rect(474, 420, 70, 120, 'snap-floor'),
      rect(548, 420, 70, 120, 'snap-floor'),
      rect(622, 420, 70, 120, 'snap-floor'),
      rect(696, 420, 70, 120, 'snap-floor'),
      rect(770, 420, 70, 120, 'snap-floor'),
      // Upper backup stepping platforms
      rect(240, 326, 120, 20, 'snap-platform'),
      rect(510, 304, 120, 20, 'snap-platform'),
      // Safe goal ledge holding the final door
      rect(844, 420, 116, 120, 'goal-solid')
    ],
    spikes: [
      spike(130, 396, 24, 24, 'up'),
      spike(204, 396, 24, 24, 'up'),
      spike(278, 396, 24, 24, 'up'),
      spike(352, 396, 24, 24, 'up'),
      spike(426, 396, 24, 24, 'up'),
      spike(500, 396, 24, 24, 'up'),
      spike(574, 396, 24, 24, 'up'),
      spike(648, 396, 24, 24, 'up'),
      spike(722, 396, 24, 24, 'up'),
      spike(796, 396, 24, 24, 'up')
    ],
    doors: [
      { id: 'exit-16', x: 874, y: 360, w: 38, h: 60, real: true, mode: 'normal' }
    ]
  }
];
