/* ==== config/matchSetup.js — who plays this match (PURE data) ====
   This is the object the future lobby / character-select screen will fill in.
   `controller` is 'human' (local input, or a network peer later) or 'bot'. */
(function () {
  const LR = globalThis.LR;
  LR.matchSetup = {
    arena: 'kahler_farms',
    ruleset: 'ffa',
    roster: [
      { character: 'neon_llama', controller: 'human' },
      { character: 'blue_llama', controller: 'bot' },
      { character: 'green_llama', controller: 'bot' },
      { character: 'gold_llama', controller: 'bot' }
    ]
  };
  /* Temporary character select (until the real lobby): playable main characters, and the roster built around the choice.
     The human plays `choice`; bots are the other main character plus placeholders, always 3 bots, always 4 fighters. */
  LR.matchSetup.playable = ['neon_llama', 'black_llama', 'blue_llama', 'orange_llama', 'gold_llama', 'red_llama', 'green_llama', 'white_llama', 'aqua_llama', 'ice_llama', 'grey_llama', 'blank_llama', 'fall_llama'];
  LR.matchSetup.rosterFor = function (choice) {
    const me = LR.matchSetup.playable.indexOf(choice) >= 0 ? choice : 'neon_llama';
    /* the 3 bots: the reference main (Neon, or Black when you are Neon), then the next mains after your pick cyclically (so every main gets used
       as a bot in some match-up), padded with the placeholders */
    const P = LR.matchSetup.playable, at = P.indexOf(me), first = me === 'neon_llama' ? 'black_llama' : 'neon_llama', others = [first];
    for (let i = 1; i < P.length && others.length < 3; i++) { const id = P[(at + i) % P.length]; if (others.indexOf(id) < 0) others.push(id); }
    for (const id of ['training_dummy']) if (others.length < 3) others.push(id);
    return [{ character: me, controller: 'human' }].concat(others.map(id => ({ character: id, controller: 'bot' })));
  };
})();
