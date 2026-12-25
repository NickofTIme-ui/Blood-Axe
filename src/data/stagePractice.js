// stagePractice.js — THE TRAINING YARD: the tutorial's own space (title menu: TRAINING).
// One small walled yard with men to hit who don't hit back; a card at the top names the
// move to try and its buttons (data/tutorial.js, stage/Tutorial.js, view/TutorialCard.js).
//
// It is not a level: it's kept out of STAGES (no checkpoints, no campaign, no test-mode
// level skipping), earns no blood or skill points, and the hero fights with no skill-tree
// picks or trophies: just his base kit.

export const STAGE_PRACTICE = {
  id: 'practice',
  practice: true,
  name: 'THE TRAINING YARD',
  width: 1500,
  // calm, not the Oath Road's red hell (Nick 2026-12-25 "the art for the tutorial level hurts
  // my eyes"): the Iron Gates' plain yard floor, the backdrop drained and dimmed (ArenaScene.calmDown)
  ground: 'g-yard',
  calm: { saturate: -0.75, brightness: 0.78 },
  // its own painted yard (ChatGPT; prompt: docs/training-yard-art-prompts.md): one opaque
  // panorama behind the lane, sliding slowly. Until the picture exists, the calm look above.
  backdrop: { key: 'yard-backdrop', scroll: 0.3 },
  sections: [
    {
      id: 'yard', name: 'THE TRAINING YARD', x0: 0, x1: 1500, ground: 'g-yard',
      light: 0xe8e4dc, mood: 0,
      objective: 'Learn every move',
      // (its fight never starts, so the yard never "clears": stage/Tutorial.js brings the men)
      fightAt: Infinity,
      spawn: { x: 420, z: 420 },
      waves: [],
      // a crate and a barrel to kick down the lane
      props: [
        { kind: 'crate', x: 1180, z: 320, drop: null },
        { kind: 'barrel', x: 1240, z: 490, drop: null },
      ],
      hazards: [],
    },
  ],
};
