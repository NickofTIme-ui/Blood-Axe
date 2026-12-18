// settings.js — Global game settings: screen size, arena size, "game feel" timings,
// gore level and debug toggle. Tweak numbers here; no other file needs to change.
//
// NOTE ON UNITS: all combat timing is in FRAMES at a fixed 60 frames per second.
// 1 frame = ~16.7 ms, 6 frames = 100 ms, 60 frames = 1 second.
// Speeds are in pixels per second.

// The scenes between levels (scenes/CutawayScene.js, scenes/EpilogueScene.js) and the held
// story scenes (stage/Story.js) take no skip for their first 5 seconds: a button still being
// mashed from the fight kept skipping them (Nick, 2026-11-28).
export const SKIP_LOCK_MS = 5000;

// The canvas multiple for this screen: its real pixel height / 540, between 2 (1080p and
// smaller) and 3 (2880 x 1620: all of a 1440p screen, most of 4K; 4K at a full 4x costs too
// much frame rate). ?rs=2 (or 2.5, 3...) in the address forces one, for testing.
function autoRenderScale() {
  try {
    const forced = parseFloat(new URLSearchParams(location.search).get('rs'));
    if (forced >= 1 && forced <= 4) return forced;
    const dpr = window.devicePixelRatio || 1;
    const h = Math.min(window.screen?.height || 1080, (window.screen?.width || 1920) * 9 / 16) * dpr; // (16:9 fit: an ultrawide is limited by its height)
    // (rounded down to quarters, never past the screen, so text and HUD art land on whole pixels more often)
    return Math.min(3, Math.max(2, Math.floor((h / 540) * 4) / 4));
  } catch { return 2; }
}

export const SETTINGS = {
  title: 'The Oathkeepers',
  width: 960,
  height: 540,
  // The game world is 960 x 540 "units", but it's DRAWN at this multiple (2 = 1920 x 1080),
  // so art, text and effects stay sharp on big screens. Gameplay is unaffected.
  // Picked from the screen (autoRenderScale below): 2 on 1080p, up to 3 on 1440p / 4K, so a
  // big monitor gets real pixels instead of a stretched 1080p picture (Nick, 2026-12-11).
  renderScale: autoRenderScale(),
  fps: 60,

  // The test arena. The "floor lane" is the band of ground you can walk up/down in.
  world: {
    width: 5600,       // total stage width in pixels (camera scrolls across it; data/stage.js)
    floorTop: 282,     // where the floor art is laid (it begins 50 above); the lane itself runs back to 250 (stage/Stage.js LANE_TOP)
    floorBottom: 530,  // lowest (closest to camera) point you can walk to (was 520; Nick, 2026-11-03: more room)
    edgePadding: 30,   // keep fighters this far from the arena's left/right edges
  },

  // "Game feel" — the numbers that make combat snappy.
  feel: {
    inputBufferFrames: 8,   // ~133 ms: a button pressed this early still counts
    jumpBufferFrames: 8,    // jump pressed this long before landing still jumps
    coyoteFrames: 6,        // can still jump this long after leaving the ground
    jumpCut: 0.45,          // let go of jump while rising: keep this share of the speed (short hop)
    depthTolerance: 22,     // default: how close in depth (up/down) a hit must be to connect
    maxHitstop: 20,         // cap on freeze frames for any single hit
    killHitstop: 8,         // freeze on a non-blade killing blow (was 16: read as a pause, Nick 2026-12-18)
    bladeKillHitstop: 3,    // a blade kill: tiny catch on the victim (he flies apart almost at once)
    bladeKillSwingHitstop: 1, // ...and the swing barely catches: hot knife through butter
    parryHitstop: 12,       // freeze when a parry lands
    guardBreakFrames: 55,   // how long a guard-broken fighter is stunned
    counterMultiplier: 1.5, // damage bonus when hitting a staggered / guard-broken enemy
    critChance: 0.12,       // chance a hero's clean hit is a CRITICAL (a hero can set stats.critChance)
    critMultiplier: 1.75,   // damage on a critical hit
  },

  // Gore: 0 = OFF, 1 = LOW, 2 = FULL. Press G in game to cycle.
  gore: {
    level: 2,
    names: ['OFF', 'LOW', 'FULL'],
    maxDrops: 1800,         // bounded pool for the increased graphic-novel sprays
    guts: 3,                // how many times the guts: every gut rope and every loose loop of gut or organ
                            // spilled from a cut-open body comes this many times over (effects/Dismember.js)
  },

  shake: { enabled: true, scale: 1 },

  // High-res ground art (view/envArt.js). pick: 'cathedral' | 'village' | 'castle'.
  // F3 in the arena cycles through them.
  ground: { pick: 'cathedral', brightness: 0.85 },

  // Music volume 0..1. Press M in game to mute/unmute.
  audio: { music: 0.5, muted: false, sfx: 0.8, fireAmbience: 1, ambience: 1 },

  // Online co-op: the servers that help two browsers find a path to each other.
  // STUN finds a direct line, which works for many home networks. When the two networks
  // won't allow one (most mobile hotspots and carriers, many routers, offices) the only way
  // through is a TURN relay that passes the game's messages along. PeerJS runs a free one
  // (turn.peerjs.com): it must stay in this list, since giving PeerJS our own list replaces
  // its built-in one. A paid or self-hosted relay can be added beside it, e.g.
  //   { urls: 'turn:<host>:443?transport=tcp', username: '<user>', credential: '<pass>' }
  // broker: the matchmaking server (null = PeerJS's free public one, 0.peerjs.com), or
  //   { host, port, path, secure } for a self-hosted PeerJS server.
  net: {
    iceServers: [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun.cloudflare.com:3478' },
      { urls: ['turn:eu-0.turn.peerjs.com:3478', 'turn:us-0.turn.peerjs.com:3478'], username: 'peerjs', credential: 'peerjsp' },
    ],
    broker: null,
  },

  // Debug overlay (hitboxes, hurtboxes, state names, frame counts). Toggle in game with F2 or `.
  debug: false,
};
