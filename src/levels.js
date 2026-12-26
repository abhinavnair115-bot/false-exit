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
    ]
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
    doors: [
      { id: 'exit', x: 874, y: 240, w: 38, h: 60, real: true, mode: 'normal' }
    ]
  },

  // ============================================================
  // LEVEL 7 — LEVEL 7 (GRAND FINALE)
  // Teaches:
  //  - The "LEVEL 7" corner text becomes a solid bridge platform you need!
  //  - Cameo optional swap coin + brief 1-second echo spike on right deck
  //  - Reaching the door triggers a fake "LEVEL COMPLETE" banner whose letters drop as hazards!
  //  - Survive the letter rain -> real golden Victory Portal opens!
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
  }
];
