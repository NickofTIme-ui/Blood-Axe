// The Iron Gates: Vincent, the scorpion, and the Iron Marshal.
export const STAGE_GATES = {
  // THE TRAVELLING TRADER waits here at the start (data/shop.js; Nick 2026-12-27)
  "trader": { "x": 380, "z": 300 },
  "id": "ironGates",
  "name": "THE IRON GATES",
  "chapter": "V",
  "next": {
    "id": "blackKeep",
    "name": "THE BLACK KEEP",
    "chapter": "VI"
  },
  "doneTitle": "THE GATES HAVE FALLEN",
  "width": 10400,
  "theme": "gates",
  "music": "gates",
  "tall": true,
  "castle": {
    "x": 1150,
    "scale": 0.95,
    "detail": 1
  },
  "companions": {
    "leaveAfter": "opening",
    "meet": 9600,
    "farewell": "keep"
  },
  "sections": [
    {
      "id": "field",
      "name": "THE KILLING GROUND",
      "x0": 0,
      "x1": 1500,
      "spawn": {
        "x": 150,
        "z": 440
      },
      "objective": "Reach the gates",
      "hint": "Stones from the wall: watch for the shadow. A pavise: break it open, or get round it",
      "fightAt": 980,
      "waves": [
        [
          "thrall",
          "thrall",
          "thrall",
          "thrall",
          "thrall",
          "thrall",
          "thrall"
        ],
        [
          "warden5"
        ],
        [
          "warden5",
          "warden5",
          "arbalest"
        ]
      ],
      "props": [
        {
          "kind": "barrel",
          "x": 460,
          "z": 300,
          "drop": null
        },
        {
          "kind": "crate",
          "x": 1400,
          "z": 480,
          "drop": "health"
        }
      ],
      "hazards": [
        {
          "type": "bombard",
          "period": 250,
          "warn": 90,
          "shots": 1,
          "damage": 16
        }
      ]
    },
    {
      "id": "gatehouse",
      "name": "THE GATEHOUSE",
      "x0": 1500,
      "x1": 3200,
      "spawn": {
        "x": 1560,
        "z": 440
      },
      "objective": "Climb the gatehouse. Free the Gatewright",
      "hint": "Climb the gatehouse and free the Gatewright",
      "fightAt": 2500,
      "frees": "vincent",
      "spawns": [
        [
          {
            "x": 2580,
            "z": 380,
            "inPlace": true
          },
          {
            "x": 2640,
            "z": 440,
            "inPlace": true
          },
          {
            "x": 2660,
            "z": 370,
            "inPlace": true
          }
        ],
        [
          {
            "x": 2660,
            "z": 380
          },
          {
            "x": 2660,
            "z": 470
          }
        ]
      ],
      "waves": [
        [
          "grunt",
          "arbalest",
          "stalker"
        ],
        [
          "butcher",
          "penitent",
          "bowman"
        ]
      ],
      "props": [ { "kind": "chest", "x": 2020, "z": 264, "drop": null },
        {
          "kind": "crate",
          "x": 3000,
          "z": 480,
          "drop": "mana"
        },
        {
          "kind": "barrel",
          "x": 1720,
          "z": 300,
          "drop": "health"
        }
      ],
      "hazards": [
        {
          "type": "beam",
          "look": "rock",
          "x": 1900,
          "z": 440,
          "w": 80,
          "d": 80,
          "period": 230,
          "warn": 80,
          "phase": 90
        }
      ],
      "rest": {
        "x": 3060,
        "z": 320,
        "kind": "oath"
      }
    },
    {
      "id": "winch",
      "name": "THE WINCH ROOM",
      "x0": 3200,
      "x1": 4800,
      "spawn": {
        "x": 3260,
        "z": 440
      },
      "objective": "Kill the twins. Break the winch",
      "hint": "Falling cages: the ratchet clicks, the shadows darken, they drop. Take the open lane, or wait in the gaps and sprint. The last ones catch half way: trust them at your peril. Lure the Ashen under them",
      "fightAt": 4130,
      "needs": "winch",
      // (the passage gates winch up and stay up while the twins stand: the whole room to fight in)
      "gatesUpForBoss": true,
      "waves": [
        [
          "grunt",
          "grunt",
          "stalker",
          "bowman"
        ],
        [
          "butcher",
          "arbalest"
        ]
      ],
      "props": [
        {
          "kind": "winch",
          "tag": "winch",
          "x": 4380,
          "z": 300,
          "opens": "gate",
          "drop": null
        },
        {
          "kind": "winch",
          "tag": "winch",
          "x": 4600,
          "z": 300,
          "opens": "gate",
          "drop": "health"
        },
        {
          "kind": "barrel",
          "x": 4200,
          "z": 490,
          "drop": null
        }
      ],
      "hazards": [
        {
          "type": "dropgate",
          "x": 3320,
          "period": 240,
          "warn": 80,
          "down": 60,
          "rise": 40,
          "first": 150,
          "note": "the first: all three cages, slow, loud, long tell: wait, then go"
        },
        {
          "type": "dropgate",
          "x": 3560,
          "period": 160,
          "warn": 42,
          "down": 50,
          "rise": 26,
          "first": 100,
          "rows": [[0, 1], [1, 2], [0, 2]],
          "note": "the pair, on opposite beats: two cages of three drop, and the lane left open moves each time"
        },
        {
          "type": "dropgate",
          "x": 3790,
          "period": 160,
          "warn": 42,
          "down": 50,
          "rise": 26,
          "first": 180,
          "rows": [[1, 2], [0, 2], [0, 1]]
        },
        {
          "type": "dropgate",
          "x": 4020,
          "period": 200,
          "warn": 40,
          "fall": 4,
          "down": 64,
          "rise": 22,
          "stutter": 0.5,
          "first": 130,
          "note": "the liar: all three, fast, and it catches half way, then slams or goes back up"
        }
      ],
      "boss": {
        "type": "gladiator",
        "look": "twin",
        "name": "Hask of the Gate",
        // (Nick 2027-01-01 "so easy": 1.8 -> 3.0 health each, and a brain of their own:
        // they press together from both sides, shield up far more, rush often. Fight as the
        // 'twin' profile, ai/aiProfiles.js)
        "health": 3.0,
        "damage": 1.15,
        "ai": { "attackCooldown": [24, 52], "comboChance": 0.75, "heavyChance": 0.35, "blockChance": 0.7, "blockHold": [30, 60], "threatRange": 170, "specialEvery": 20, "specials": [{ "press": "special1", "min": 140, "max": 300, "chance": 0.7 }] },
        "twin": {
          "type": "gladiator",
          "look": "twin",
          "name": "Hrolf of the Gate",
          "health": 3.0,
          "damage": 1.15,
          "ai": { "attackCooldown": [24, 52], "comboChance": 0.75, "heavyChance": 0.35, "blockChance": 0.7, "blockHold": [30, 60], "threatRange": 170, "specialEvery": 20, "specials": [{ "press": "special1", "min": 140, "max": 300, "chance": 0.7 }] }
        },
        // (the one left: harder, faster, and no more waiting between blows)
        "grief": {
          "damage": 1.3,
          "speed": 1.2,
          "ai": { "attackCooldown": [14, 34], "comboChance": 0.9, "blockChance": 0.5, "specialEvery": 14 }
        },
        "sentence": {
          "crimes": [
            "You held this gate while your king left his own people outside it to die.",
            "You threw them at our blades to slow us down."
          ],
          "last": "Brother... wait for me."
        },
        "phases": []
      }
    },
    {
      "id": "yard",
      "name": "THE GATE YARD",
      "x0": 4800,
      "x1": 6400,
      "spawn": {
        "x": 4900,
        "z": 440
      },
      "objective": "Hold the gate",
      "hint": "They want the gate back. Light cuts glance off plate: hit the Iron Guard hard",
      "fightAt": 5300,
      "entranceSide": 1,
      "waves": [
        [
          "thrall",
          "thrall",
          "thrall",
          "thrall",
          "thrall",
          "thrall",
          "thrall",
          "thrall"
        ],
        [
          "warden5",
          "warden5",
          "arbalest",
          "arbalest"
        ],
        [
          "ironclad",
          "grunt",
          "penitent"
        ]
      ],
      "props": [
        {
          "kind": "crate",
          "x": 5780,
          "z": 300,
          "drop": "health"
        },
        {
          "kind": "barrel",
          "x": 6300,
          "z": 480,
          "drop": "health"
        }
      ],
      "hazards": [
        {
          "type": "bombard",
          "friendly": true,
          "if": "saved:shelter",
          "period": 150,
          "warn": 50,
          "shots": 2,
          "damage": 22,
          "radius": 52
        },
        {
          "type": "bombard",
          "friendly": true,
          "if": "saved:convoy",
          "period": 210,
          "warn": 50,
          "shots": 1,
          "damage": 22,
          "radius": 52,
          "phase": 70
        },
        {
          "type": "ballista",
          "crew": "vincent",
          "if": "saved:vincent",
          "x": 4960,
          "z": 400,
          "first": 170,
          "follow": true,
          "park": true,
          "upto": "town"
        },
        {
          "type": "caltrops",
          "x": 5620,
          "w": 150,
          "z0": 330,
          "z1": 430
        }
      ],
      "ground": "g-yard",
      "groundFade": 160
    },
    {
      "id": "town",
      "name": "THE LOWER TOWN",
      "x0": 6400,
      "x1": 7900,
      "fireBed": 1,
      "spawn": {
        "x": 6460,
        "z": 440
      },
      "objective": "Save the townsfolk",
      "hint": "Break the bar on the granary door. Wreck the catapult up the street",
      "fightAt": 6900,
      "entranceSide": 1,
      "waves": [
        [
          "grunt",
          "arbalest",
          "stalker",
          "butcher"
        ],
        [
          "penitent",
          "ironclad",
          "grunt",
          "bowman"
        ]
      ],
      "props": [ { "kind": "chest", "x": 7050, "z": 496, "drop": null },
        {
          "kind": "wreckage",
          "tag": "granary",
          "x": 7380,
          "z": 300,
          "drop": null
        },
        {
          "kind": "crate",
          "x": 7800,
          "z": 480,
          "drop": "mana"
        },
        {
          "kind": "catapult",
          "tag": "townCatapult",
          "x": 7700,
          "z": 300,
          "drop": "health"
        }
      ],
      "hazards": [
        {
          "type": "bombard",
          "silence": "townCatapult",
          "period": 220,
          "warn": 75,
          "shots": 1,
          "damage": 18
        },
        {
          "type": "caltrops",
          "x": 7180,
          "w": 130,
          "z0": 400,
          "z1": 500
        }
      ],
      "rest": {
        "x": 7820,
        "z": 320,
        "kind": "oath"
      },
      "ground": "g-town",
      "groundFade": 160
    },
    {
      "id": "marshal",
      "name": "THE MARSHAL'S YARD",
      "x0": 7900,
      "x1": 9400,
      "spawn": {
        "x": 7960,
        "z": 440
      },
      "objective": "Kill Malgor, the Iron Marshal",
      "hint": "When the archers loose, watch the shadows. Jump his Earthbreaker",
      "fightAt": 8260,
      "entranceSide": 1,
      "waves": [
        [
          "ironclad",
          "warden5",
          "arbalest"
        ]
      ],
      "props": [
        {
          "kind": "barrel",
          "x": 8100,
          "z": 300,
          "drop": "health"
        },
        {
          "kind": "crate",
          "x": 9300,
          "z": 490,
          "drop": "health"
        }
      ],
      "hazards": [
        {
          "type": "bombard",
          "when": "phase:walls",
          "period": 180,
          "warn": 70,
          "shots": 2,
          "damage": 16
        },
        {
          "type": "bombard",
          "friendly": true,
          "if": "saved:shelter",
          "when": "phase:walls",
          "period": 160,
          "warn": 50,
          "shots": 1,
          "damage": 22,
          "radius": 52
        },
        {
          "type": "ballista",
          "crew": "vincent",
          "if": "saved:vincent",
          "x": 7700,
          "z": 400,
          "follow": true,
          "noIntro": true,
          "when": "phase:walls",
          "bossShot": "iron"
        }
      ],
      "boss": {
        "type": "warlord",
        "name": "Malgor, the Iron Marshal",
        "health": 4,
        "damage": 1.1,
        "escort": [
          "ironclad",
          "arbalest"
        ],
        "entrance": {
          "from": 160,
          "to": 340,
          "speed": 58,
          "stepEvery": 34,
          "awe": 30
        },
        "sentence": {
          "speaker": "MALGOR",
          "raise": 54,
          "after": 155,
          "lines": [
            [
              "$HERO",
              "You heard them at the gate."
            ],
            [
              "MALGOR",
              "I had my orders."
            ],
            [
              "$HERO",
              "And you kept it shut."
            ],
            [
              "MALGOR",
              "Get on with it."
            ],
            [
              "$HERO",
              "For everyone outside."
            ]
          ],
          "crimes": [
            "Three times you begged your king for our heads.",
            "You loosed his archers on your own men to reach us.",
            "You held his gates while he burned his own town behind them."
          ],
          "last": "I asked him for one thing. To face you. Make it clean."
        },
        "phases": [
          {
            "id": "walls",
            "at": 0.66,
            "adds": [
              "thrall",
              "thrall",
              "thrall",
              "thrall"
            ],
            "callout": "ARCHERS ON THE WALLS!"
          },
          {
            "id": "iron",
            "at": 0.33,
            "rage": true,
            "adds": [
              "gladiator"
            ],
            "damage": 1.2,
            "speed": 1.15,
            "callout": "HE WILL NOT FALL!",
            "ai": {
              "attackCooldown": [
                25,
                55
              ],
              "specialEvery": 18
            }
          }
        ]
      }
    },
    {
      "id": "keep",
      "name": "THE KEEP ROAD",
      "x0": 9400,
      "x1": 10400,
      "spawn": {
        "x": 9460,
        "z": 440
      },
      "objective": "On to the Black Keep",
      "hint": "",
      "waves": [],
      "props": [],
      "hazards": []
    }
  ],
  "exit": {
    "x": 10200,
    "after": "keep"
  },
  // the gatehouse steps and the murder pit as ONE painting (tools/cut-gatehouse-climb.py; how it works: data/stageMine.js `climbs`)
  "climbs": [
    { "art": "climb_gatehouse", "x0": 1630, "x1": 2970, "y0": 40, "y1": 580 }
  ],
  "terrain": [
    {
      "kind": "block",
      "x0": 1750,
      "x1": 1950,
      "z0": 282,
      "z1": 520,
      "top": 70
    },
    {
      "kind": "block",
      "x0": 1950,
      "x1": 2150,
      "z0": 282,
      "z1": 520,
      "top": 140
    },
    {
      "kind": "pit",
      "x0": 2150,
      "x1": 2360,
      "z0": 282,
      "z1": 520
    },
    {
      "kind": "crumble",
      "x0": 2190,
      "x1": 2250,
      "z0": 350,
      "z1": 480,
      "top": 140,
      "fall": 40,
      "back": 200
    },
    {
      "kind": "crumble",
      "x0": 2295,
      "x1": 2360,
      "z0": 350,
      "z1": 480,
      "top": 140,
      "fall": 40,
      "back": 200
    },
    {
      "kind": "block",
      "x0": 2360,
      "x1": 2700,
      "z0": 282,
      "z1": 520,
      "top": 140
    },
    {
      "kind": "block",
      "x0": 2700,
      "x1": 2850,
      "z0": 282,
      "z1": 520,
      "top": 70
    },
    {
      "kind": "block",
      "tag": "gate",
      "mat": "iron",
      "x0": 4740,
      "x1": 4775,
      "z0": 282,
      "z1": 520,
      "top": 300
    },
    {
      "kind": "block",
      "x0": 6640,
      "x1": 6740,
      "z0": 400,
      "z1": 480,
      "top": 40,
      "look": "cart"
    }
  ],
  // lantern posts standing about as scenery (data/lanternPosts.js, view/LanternView.js; ChatGPT
  // 2026-12-08, Nick: "add a few more ... for each map"): the garrison's iron lantern standards
  // and gibbet lamps
  "decor": [
    { "kind": "rack", "x": 5205, "z": 286, "w": 200 },
    { "kind": "banner", "x": 5670, "z": 284, "w": 165, "foot": 0.35 },
    { "kind": "tent", "x": 6215, "z": 286, "w": 350 }
  ],
  "lanternPosts": [
    { "look": "gatesStandard", "x": 800, "z": 300 },
    { "look": "gatesGibbet", "x": 2560, "z": 300 },
    { "look": "gatesStandard", "x": 5500, "z": 300, "flip": true },
    { "look": "gatesGibbet", "x": 6800, "z": 490 },
    { "look": "gatesStandard", "x": 8600, "z": 300 },
    { "look": "gatesGibbet", "x": 10100, "z": 300, "flip": true }
  ],
  "lanterns": [
    {
      "x": 400,
      "z": 290
    },
    {
      "x": 1300,
      "z": 290
    },
    {
      "x": 1600,
      "z": 290
    },
    {
      "x": 3000,
      "z": 290
    },
    {
      "x": 3400,
      "z": 290
    },
    {
      "x": 4300,
      "z": 290
    },
    {
      "x": 5000,
      "z": 290
    },
    {
      "x": 6000,
      "z": 290
    },
    {
      "x": 7100,
      "z": 290
    },
    {
      "x": 8000,
      "z": 290
    },
    {
      "x": 9200,
      "z": 290
    },
    {
      "x": 9800,
      "z": 290
    }
  ],
  "bodies": [
    {
      "x": 300,
      "z": 480,
      "pose": 1
    },
    {
      "x": 860,
      "z": 470,
      "pose": 0
    },
    {
      "x": 1180,
      "z": 330,
      "pose": 2
    },
    {
      "x": 5600,
      "z": 480,
      "pose": 1
    },
    {
      "x": 6600,
      "z": 330,
      "pose": 0
    },
    {
      "x": 7200,
      "z": 490,
      "pose": 2
    }
  ],
  // (at the end, everyone you saved stands as one crowd on the Keep road, all looking at the Keep,
  // each their own person: Bram, Hilde and Joren on their own sheets, not three of the same
  // bearded villager; the groups each their own folk. Nick 2027-01-01, "same thing here at end of level")
  "npcs": [
    {
      "id": "vincent",
      "name": "Vincent",
      "x": 2470,
      "z": 330,
      "pose": "gatewright",
      "rescue": "cage",
      "stay": 105,
      "section": "gatehouse",
      "hold": 70,
      "gather": {
        "x": 4900,
        "z": 400
      },
      "posts": [
        {
          "section": "yard",
          "x": 4900,
          "z": 400
        },
        {
          "section": "marshal",
          "x": 8000,
          "z": 400
        },
        {
          "section": "keep",
          "x": 10000,
          "z": 370
        }
      ]
    },
    {
      "id": "townsfolk",
      "name": "the townsfolk",
      "x": 7100,
      "z": 320,
      "pose": "group",
      "rescue": "defend",
      "section": "town",
      "wave": 1,
      "flee": {
        "x": 6500,
        "z": 330
      },
      "gather": {
        "x": 9950,
        "z": 306
      },
      "folk": ["folk-weaver", "folk-miller", "folk-goodwife"],
      "gatherDir": 1,
      "gatherPose": ["stand", "thanks", "stand"]
    },
    {
      "id": "granary",
      "name": "the reeve's family",
      "x": 7380,
      "z": 296,
      "pose": "family",
      "rescue": "wreckage",
      "tag": "granary",
      "flee": {
        "x": 6500,
        "z": 470
      },
      "gather": {
        "x": 9930,
        "z": 420
      },
      "gatherDir": 1,
      "speaker": "REEVE"
    },
    {
      "id": "minersBack",
      "name": "the miners",
      "x": 10300,
      "z": 380,
      "pose": "group",
      "if": "saved:shelter",
      "folk": ["folk-apprentice", "folk-farmer", "folk-oneeye"],
      "gatherDir": 1,
      "gatherPose": ["stand", "stand", "thanks"]
    },
    {
      "id": "bramBack",
      "name": "Bram",
      "art": "prisoner-bram",
      "x": 9878,
      "z": 352,
      "if": "saved:bram",
      "gatherDir": 1,
      "gatherPose": ["wave"]
    },
    {
      "id": "hildeBack",
      "name": "Hilde",
      "art": "prisoner-hilde",
      "x": 9840,
      "z": 330,
      "if": "saved:hilde",
      "gatherDir": 1
    },
    {
      "id": "jorenBack",
      "name": "Joren",
      "art": "joren",
      "x": 9800,
      "z": 410,
      "if": "saved:joren",
      "gatherDir": 1
    },
    {
      "id": "convoyBack",
      "name": "the convoy's prisoners",
      "x": 10230,
      "z": 312,
      "pose": "group",
      "if": "saved:convoy",
      "folk": ["folk-shepherd", "folk-lass", "folk-greybeard"],
      "gatherDir": 1
    }
  ],
  "story": [
    {
      "id": "opening",
      "on": "start",
      "hold": true,
      "delay": 150,
      "lines": [["VEXA", "He shut the gates on his own men."]]
    },
    {
      "id": "stones",
      "at": 420,
      "lines": [
        [
          "ORYN",
          "(from the ditch) Stones from the wall! Watch for the shadow!"
        ]
      ]
    },
    {
      "id": "thralls",
      "at": 900,
      "lines": [
        [
          "VOICE",
          "(at the gates) Open up! Open up, they are coming! OPEN THE GATES!"
        ]
      ]
    },
    {
      "id": "shut",
      "on": "clear:field",
      "calm": true,
      "lines": [["VEXA", "He left them out here to die. Let's grant his wish."]]
    },
    {
      "id": "floor",
      "at": 2100,
      "calm": true,
      "lines": [
        [
          "VEXA",
          "(from below) Rotten floor, and an oubliette under it. Stay off it."
        ]
      ]
    },
    {
      "id": "caged",
      "at": 2380,
      "lines": [
        [
          "VINCENT",
          "Here! In the cage!"
        ]
      ]
    },
    {
      "id": "cageAgain",
      "on": "clear:gatehouse",
      "unless": "rescued:vincent",
      "lines": [
        [
          "VINCENT",
          "The lock. Keep pulling."
        ]
      ]
    },
    {
      "id": "vincent",
      "on": "rescued:vincent",
      "hold": true,
      "lines": [["VINCENT", "My name's Vincent. They locked me up for trying to open these gates to the villagers they marched past."], ["VINCENT", "I built the scorpions for the old royal house. The Ashen butchered them, took the castle, and turned my engines on your villages."], ["VINCENT", "Time I turned one back on those savages!"], ["RURIK", "Can you open them now?"], ["VINCENT", "The winch is inside. Cut both chains. I'll cover you."]]
    },
    {
      "id": "winchRoom",
      "on": "enter:winch",
      "lines": [
        [
          "ORYN",
          "(from the stair) The winch room. Break the chains on the drums and the gate goes up."
        ]
      ]
    },
    {
      "id": "twins",
      "on": "boss:winch",
      "lines": [
        [
          "HASK",
          "The Marshal said you'd come up the stair."
        ],
        [
          "HROLF",
          "Nobody touches the winch, brother. Nobody."
        ]
      ]
    },
    {
      "id": "grief",
      "on": "twin:winch",
      "lines": [
        [
          "VOICE",
          "(a roar, the twin over his brother) BROTHER! I'll tear you apart!"
        ]
      ]
    },
    {
      "id": "gateUp",
      "on": "broken:winch",
      "lines": [
        [
          "VOICE",
          "(iron grinding, chains running, the great gate rising)"
        ],
        [
          "RURIK",
          "The gate's up! Down to the yard!"
        ]
      ]
    },
    {
      "id": "tower",
      "on": "broken:winch",
      "if": "rescued:vincent",
      "lines": [
        [
          "VINCENT",
          "It's open. Move!"
        ]
      ]
    },
    {
      "id": "answer",
      "at": 5000,
      "lines": [
        [
          "VOICE",
          "(behind you, through the open gate) OATHKEEPERS!"
        ]
      ]
    },
    {
      "id": "miners",
      "at": 5060,
      "if": "saved:shelter",
      "lines": [
        [
          "MINER",
          "Followed you down from the pass! On the wall, lads! Slings!"
        ]
      ]
    },
    {
      "id": "convoy",
      "at": 5120,
      "if": "saved:convoy",
      "lines": [
        [
          "PRISONER",
          "You broke our cage on the wood road. We kept the stones!"
        ]
      ]
    },
    {
      "id": "joren",
      "at": 5180,
      "if": "saved:joren",
      "lines": [
        [
          "JOREN",
          "Mira sent me. I wasn't sitting this one out."
        ]
      ]
    },
    {
      "id": "alone",
      "at": 5060,
      "unless": "saved:shelter",
      "lines": [
        [
          "RURIK",
          "No one's coming. Then we hold it ourselves."
        ]
      ]
    },
    {
      "id": "retake",
      "on": "enter:yard",
      "lines": [
        [
          "VOICE",
          "(drums from the town) Take back the gate! Take it back!"
        ]
      ]
    },
    {
      "id": "scorpion",
      "on": "enter:yard",
      "if": "rescued:vincent",
      "lines": [
        [
          "VINCENT",
          "Push on, I'll roll her up right behind you. I built her: every bolt flies past you and into them. You have my word."
        ]
      ]
    },
    {
      "id": "skewer",
      "on": "bolt:many",
      "lines": [
        [
          "VOICE",
          "",
          {
            "autoAdvance": true,
            "minFrames": 1
          }
        ]
      ]
    },
    {
      "id": "held",
      "on": "clear:yard",
      "calm": true,
      "lines": [
        [
          "RURIK",
          "The gate is ours. Now the town."
        ]
      ]
    },
    {
      "id": "drag",
      "on": "clear:yard",
      "calm": true,
      "if": "rescued:vincent",
      "lines": [
        [
          "VOICE",
          "",
          {
            "autoAdvance": true,
            "minFrames": 1
          }
        ]
      ]
    },
    {
      "id": "fires",
      "at": 6560,
      "lines": [
        [
          "ORYN",
          "(from the rooftops) He's burning his own town to slow us. There's a catapult up the street!"
        ]
      ]
    },
    {
      "id": "townCatapult",
      "on": "broken:townCatapult",
      "lines": [
        [
          "RURIK",
          "No more fire on these streets."
        ]
      ]
    },
    {
      "id": "granaryCry",
      "at": 6900,
      "lines": [
        [
          "VOICE",
          "The granary! They barred the door! My children are in there!"
        ]
      ]
    },
    {
      "id": "townsfolk",
      "on": "rescued:townsfolk",
      "lines": []
    },
    {
      "id": "granary",
      "on": "rescued:granary",
      "lines": []
    },
    {
      "id": "oath",
      "on": "clear:town",
      "calm": true,
      "unless": "lost:townsfolk",
      "lines": [["RURIK", "He will answer to us..."]]
    },
    {
      "id": "shrine",
      "at": 7700,
      "calm": true,
      "lines": [
        [
          "VEXA",
          "(from the wall) The Marshal waits in the yard. Alone. He sent his men away. Kneel first."
        ]
      ]
    },
    {
      "id": "malgor",
      "on": "boss:marshal",
      "lines": [["MALGOR", "I've waited for this moment, Oathkeepers. To put your heads on a stake!"], ["MALGOR", "Today, I'm afraid, is your last. Come. Nothing passes me."], ["RURIK", "Today, Malgor, you meet the gods!"]]
    },
    {
      "id": "walls",
      "on": "phase:marshal:walls",
      "lines": [
        [
          "MALGOR",
          "Archers! Loose on the yard! On me too! I'll stand in it!"
        ]
      ]
    },
    {
      "id": "slings",
      "on": "phase:marshal:walls",
      "if": "saved:shelter",
      "lines": [
        [
          "MINER",
          "(from the outer wall) Their archers! Slings on the inner wall!"
        ]
      ]
    },
    {
      "id": "iron",
      "on": "phase:marshal:iron",
      "lines": [
        [
          "MALGOR",
          "I have never fallen under this banner. Never!"
        ]
      ]
    },
    {
      "id": "everyone",
      "on": "phase:marshal:iron",
      "if": "rescued:vincent",
      "lines": [
        [
          "VINCENT",
          "I've got a shot."
        ]
      ]
    },
    {
      "id": "felled",
      "on": "bolt:boss",
      "lines": [
        [
          "VINCENT",
          "Now!"
        ]
      ]
    },
    {
      "id": "fallen",
      "on": "clear:marshal",
      "calm": true,
      "lines": [
        [
          "RURIK",
          "The best man he had. Dead at a door, for a king who never once rode out."
        ],
        [
          "VEXA",
          "(from the wall) Listen. No drums. No horns. Nothing."
        ]
      ]
    },
    {
      "id": "reeve",
      "at": 9800,
      "calm": true,
      "if": "rescued:granary",
      "lines": [
        [
          "REEVE",
          "The Keep has a prison wing on its east side. Our sons are in there. We can't walk another step... bring them home."
        ]
      ]
    },
    {
      "id": "postern",
      "at": 9700,
      "calm": true,
      "if": "rescued:vincent",
      "lines": [
        [
          "VINCENT",
          "I built that place's doors too. There's a service door below the old well. I'll meet you there."
        ]
      ]
    },
    {
      "id": "keep",
      "at": 10000,
      "calm": true,
      "hold": true,
      "lines": [
        [
          "ORYN",
          "There it is. The Black Keep. And nothing between us and him now."
        ],
        [
          "VEXA",
          "No one left to send. Only walls."
        ],
        [
          "RURIK",
          "Then we go through them. For the ones still inside. Now we end it."
        ]
      ]
    },
    {
      "id": "pavise",
      "on": "wave:field:2",
      "lines": [
        [
          "ORYN",
          "(from the ditch) Pavises! Iron-bound oak. A blade into the face of that just rings."
        ],
        [
          "VEXA",
          "So go round. Or over. Or kick it out of his hands."
        ]
      ]
    },
    {
      "id": "crossbows",
      "on": "wave:field:3",
      "lines": [
        [
          "VEXA",
          "Crossbow behind them! See the red line? Get off it before he looses."
        ]
      ]
    },
    {
      "id": "dropgate",
      "at": 3200,
      "calm": true,
      "lines": [
        [
          "ORYN",
          "(from the stair) Killing cages. Hear the ratchet click? Look at the floor: the shadows show where they land. Take the open lane, or wait and run. The last ones lie. And drag the Ashen under them."
        ]
      ]
    },
    {
      "id": "ironGuard",
      "on": "wave:yard:3",
      "lines": [
        [
          "RURIK",
          "The Marshal's Iron Guard. Small cuts won't bite that plate."
        ],
        [
          "ORYN",
          "Then crack it. Hit hard, lift them, burn them. Iron falls heavy."
        ]
      ]
    },
    {
      "id": "caltrops",
      "at": 5480,
      "lines": [
        [
          "VEXA",
          "Caltrops on the stones! Jump them, or drive them through."
        ]
      ]
    }
  ],
  "cutaway": "fear"
};
