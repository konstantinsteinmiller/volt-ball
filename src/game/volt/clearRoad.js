// The road the stage-clear banner draws (StageClearBanner.vue): from the first stage to the next boss, which stages are done, which
// is next, and the skill the next stage brings. Pure: tested.
import { LEVELS } from './levels.js';

/** The painted icon of each skill a stage introduces, by its id (Gap Run: the dash and the burst; Generator Yard: the robot). */
export const STAGE_SKILLS = { 14: ['ui/ctl-dash', 'ui/ctl-burst'], 15: ['ui/sign-mech'] };

/**
 * `next` is the index of the stage about to load. Returns null past the first boss's run-up (nothing to show), else
 * `{ nodes: ('done'|'next'|'todo'|'boss')[], left, boss, skills }`: `left` the stages still to play before the boss (0: the boss is next).
 */
export const clearRoad = (next) => {
  const bi = LEVELS.findIndex((l, i) => i >= next && l.boss);
  if (bi < 0) return null;
  const from = LEVELS.slice(0, next).reduce((at, l, i) => (l.boss ? i + 1 : at), 0); // the road starts after the last boss beaten
  const nodes = [];
  for (let i = from; i < bi; i++) nodes.push(i < next ? 'done' : i === next ? 'next' : 'todo');
  nodes.push('boss');
  return { nodes, left: bi - next, boss: LEVELS[bi].boss?.archetype || null, skills: STAGE_SKILLS[LEVELS[next]?.id] || [] };
};
