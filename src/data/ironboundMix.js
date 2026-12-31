// ironboundMix.js — How many of the Ironbound march in each level (Nick, 2026-12-31): they
// take the PLACE of some of the ordinary foot soldiers in the waves, so no fight gets bigger,
// and there are more of them the nearer the king: a few in the village, half the grunts at
// the Black Keep.
//   share     of the level's plain grunts that are Ironbound instead
//   perHorde  how many of each horde of thralls are (the last two levels fight in hordes)
// Only the waves are touched. Men with a job ('grunt:horn', 'grunt:drummer'), a boss's
// escort and the men he calls, the stampede's, the hornblower's and the cutaways' are all as
// the level wrote them. Counted off in order, never by chance: the same on every machine.

export const IRONBOUND_MIX = {
  village: { share: 0.13 },
  gallowsWood: { share: 0.2 },
  hollowMountain: { share: 0.25 },
  shatteredAscent: { share: 0.3 },
  ironGates: { share: 0.4, perHorde: 3 },
  blackKeep: { share: 0.5, perHorde: 3 },
};

export function mixIronbound(stages, mix = IRONBOUND_MIX) {
  for (const [id, { share, perHorde = 0 }] of Object.entries(mix)) {
    let owed = 0.5; // (so the first comes part way in, not at the head of the level)
    for (const sec of stages[id]?.sections ?? []) {
      sec.waves = sec.waves?.map((wave) => {
        const thralls = wave.filter((w) => w === 'thrall').length;
        const every = perHorde ? Math.floor(thralls / perHorde) : 0;
        let t = 0;
        return wave.map((w) => {
          if (w === 'grunt') {
            owed += share;
            if (owed >= 1 - 1e-9) { owed -= 1; return 'ironbound'; }
          } else if (w === 'thrall' && every && ++t % every === 0 && t / every <= perHorde) return 'ironbound';
          return w;
        });
      });
    }
  }
}
