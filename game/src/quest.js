// quest.js — the seed's one quest: which it is, where its clue and target live,
// and whether it is done. One job: the quest, nothing else.

import { QUESTS } from './config.js';

/** The quest a seed sets. Exactly one of relic / curse / beast, by seed. */
export function questForSeed(seed) {
  const keys = ['relic', 'curse', 'beast'];
  return QUESTS[keys[((seed % 3) + 3) % 3]];
}

/** Where the quest's target sits: region index (0-based) and what it is. */
export function questTarget(quest) {
  if (quest.key === 'relic') return { region: 8, kind: 'relic', label: 'the Sun Relic' };
  if (quest.key === 'curse') return { region: 5, kind: 'shrine', label: 'the Old Shrine' };
  return { region: 8, kind: 'beast', label: 'the Grey Beast' };
}

/** The true clue, readable in the game: it names the target region and the gear it needs. */
export function clueText(quest) {
  return quest.clue;
}

/** A fresh quest state for a run. */
export function createQuestState(quest) {
  return {
    quest,
    target: questTarget(quest),
    clueFound: false,
    done: false,
    doneTurn: 0,
  };
}

/** Short status line for the quest panel. */
export function questStatusLine(qs) {
  if (qs.done) return 'QUEST DONE — walk home to the Trailhead (Region 1).';
  if (qs.clueFound) return 'Clue read. Follow it.';
  return 'No clue yet — seek the carved stone (?) in Pine Hollow (Region 2).';
}
