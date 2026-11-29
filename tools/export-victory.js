/* Victory / results exports: CHARACTER_VICTORY_PROFILES.json, MATCH_AWARDS_CONFIG.json, MATCH_RESULTS_SCHEMA.json, CAREER_STATISTICS_SCHEMA.json
   usage: node tools/export-victory.js */
const fs = require('fs'), path = require('path');
const { load } = require('../tests/harness.js');
const ROOT = path.join(__dirname, '..');
function build() {
  const LR = load(), V = LR.victory, plain = o => JSON.parse(JSON.stringify(o));
  const profiles = { schema: 'llama-royale.victory-profiles/1', note: 'final = production reaction (Unreal DA_CharacterVictoryProfile); proto = the browser stand-in; line = voice only (never on-screen text).',
    reactionRule: '1st -> first; 2nd -> second; last placement -> last; everyone else -> respectable. Two fighters: first + last. Ties share the placement (and its reaction).',
    vocabulary: { ult: 'the character’s ultimate cutscene animation', taunt: 'taunt animation + sound', idle: 'stands', sleep: 'idle doze (Black) / daze', dazed: 'shield-break daze', hop: 'jump + double jump', absent: 'not present, a sign stands in', late: 'appears after a pause', vanish: 'appears then teleports away', smash: 'their own placement block is wrecked (cosmetic)' },
    characters: LR.matchSetup.playable.map(id => Object.assign({ id, name: LR.characters.get(id).name, asset: 'DA_CharacterVictoryProfile_' + LR.characters.get(id).name.replace(/\s/g, '') }, plain(V.profiles[id]))) };
  const awards = { schema: 'llama-royale.match-awards/1', rules: 'An award needs a unique leader and the minimum value; nothing is given when the statistic is not tracked. A fighter may win several.', awards: plain(V.awards), notAvailable: plain(V.unavailableAwards), lastPlaceCaptions: V.lastCaptions };
  const statProps = { kos: 'integer', falls: 'integer', selfFalls: 'integer', envFalls: 'integer', dealt: 'number', taken: 'number', ults: 'integer', maxKnockback: 'number', airFrames: 'integer', survivalFrames: 'integer', maxDeficit: 'integer' };
  const results = { $schema: 'https://json-schema.org/draft/2020-12/schema', $id: 'llama-royale.match-results/1', title: 'Final match results (authoritative; sim/results.js)', type: 'object',
    required: ['schema', 'frame', 'durationFrames', 'reason', 'timeUp', 'suddenDeath', 'draw', 'winnerIds', 'winnerTeam', 'mode', 'fighters', 'placements'],
    properties: { schema: { const: 'llama-royale.match-results/1' }, frame: { type: 'integer' }, durationFrames: { type: 'integer', description: '60 per second' },
      reason: { enum: ['last_standing', 'time', 'draw', 'humans_out', 'unknown'] }, timeUp: { type: 'boolean' }, suddenDeath: { type: 'boolean' }, draw: { type: 'boolean' },
      winnerIds: { type: 'array', items: { type: 'integer' }, description: 'every fighter placed 1st (several for a team win or a shared first place)' }, winnerTeam: { type: ['integer', 'null'] }, mode: { enum: ['ffa', 'team'] }, fighters: { type: 'integer', minimum: 2, maximum: 8 },
      placements: { type: 'array', minItems: 2, maxItems: 8, items: { type: 'object', required: ['id', 'place', 'tied', 'character', 'controller', 'team', 'lives', 'eliminated', 'stats'], properties: {
        id: { type: 'integer' }, place: { type: 'integer', minimum: 1, maximum: 8, description: 'competition ranking: ties share a place (1, 2, 2, 4)' }, tied: { type: 'boolean' }, character: { type: 'string' }, controller: { enum: ['human', 'bot'] }, team: { type: 'integer' }, difficulty: { type: ['string', 'null'] },
        lives: { type: ['integer', 'null'], description: 'null = unlimited lives' }, eliminated: { type: 'boolean' }, outFrame: { type: ['integer', 'null'] },
        stats: { type: 'object', properties: Object.fromEntries(Object.entries(statProps).map(([k, t]) => [k, { type: t }])) } } } },
      teams: { type: ['array', 'null'], items: { type: 'object', properties: { team: { type: 'integer' }, place: { type: 'integer' }, members: { type: 'array', items: { type: 'integer' } } } } },
      decisive: { type: ['object', 'null'], description: 'the last knock-out: id, by, env, x, y, z, frame' } },
    rankingRules: ['Fighters still standing rank above eliminated fighters.', 'Standing fighters: more lives left, then lower damage % (time-limit tiebreak); the declared winner is always first.', 'Eliminated fighters: later elimination ranks higher; the first eliminated finishes last.',
      'Fighters removed when time ran out into sudden death are ordered by the lives / damage they had at that moment.', 'Equal keys tie (same-frame eliminations, equal lives + damage): competition ranking.', 'A sudden death nobody finishes: the established rule (most damage dealt) names the winner; if equal, everyone standing shares first.',
      'Time limit without sudden death and a tie: the tied leaders share first.', 'Teams: rank teams (winner, then members standing, total lives, damage, last elimination); every member takes the team place.', 'Damage dealt and eliminations never change placements.', 'Results are final once the match ends: the simulation stops.'] };
  const lineProps = { played: 'integer', wins: 'integer', first: 'integer', second: 'integer', third: 'integer', last: 'integer', placeSum: 'integer', kos: 'integer', falls: 'integer', dealt: 'integer', taken: 'integer', ults: 'integer', streak: 'integer', bestStreak: 'integer' };
  const line = { type: 'object', properties: Object.fromEntries(Object.entries(lineProps).map(([k, t]) => [k, { type: t, minimum: 0 }])) };
  const side = { type: 'object', properties: { all: line, byCharacter: { type: 'object', additionalProperties: line, description: 'keyed by character id' } } };
  const career = { $schema: 'https://json-schema.org/draft/2020-12/schema', $id: 'llama-royale.career/1', title: 'Local career statistics (saved in the profile; no online data)', type: 'object',
    properties: { schema: { const: 'llama-royale.career/1' }, version: { const: 1 }, matches: { type: 'integer' }, profiles: { type: 'object', description: 'keyed by local profile id; today only "local". Future player profiles add keys.', properties: { local: { type: 'object', properties: { human: side, ai: side } } } } },
    derived: { winPct: 'wins / played', avgPlace: 'placeSum / played', mostPlayed: 'character with most played', mostSuccessful: 'best win rate with at least 3 matches', longestStreak: 'bestStreak' },
    notRecorded: ['training matches'], futureOnline: 'Upload the same per-character lines to a leaderboard service keyed by an account id; nothing online exists today.' };
  return { profiles, awards, results, career };
}
module.exports = { build };
if (require.main === module) { const b = build(); const w = (f, o) => fs.writeFileSync(path.join(ROOT, f), JSON.stringify(o, null, 2));
  w('CHARACTER_VICTORY_PROFILES.json', b.profiles); w('MATCH_AWARDS_CONFIG.json', b.awards); w('MATCH_RESULTS_SCHEMA.json', b.results); w('CAREER_STATISTICS_SCHEMA.json', b.career); console.log('wrote CHARACTER_VICTORY_PROFILES.json, MATCH_AWARDS_CONFIG.json, MATCH_RESULTS_SCHEMA.json, CAREER_STATISTICS_SCHEMA.json'); }
