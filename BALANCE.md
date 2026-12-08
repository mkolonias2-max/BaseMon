# BaseMon v0.1.1 — grind and rarity balance

Explicit user requirements: Mythical pack 100,000 BP; rarity cost floors Rare 60, Hall Rare 70, Legendary 80, Mythical 100; low packs have sharply reduced premium pulls; gym runs include challengers and leader, challenge again always advances or retries the active stage and a cleared gym resets to challenger 1.

Provisional balancing choices: Common floor 25, Uncommon floor 40. Hitter quality weighted by contact (.25), HR power (.19), gap power (.15), fielding (.14), awareness (.12), speed (.08), durability (.07). Pitcher quality uses stuff (.35), command (.28), movement (.22), stamina (.15). For two-way forms use higher quality. Common/Uncommon cost max(floor, round(.85*quality+5)); upper tiers cost floor + max(0, round(.9*(quality-45))). Shiny adds 5 cost. No upper player-cost clamp. All costs apply to user and AI rosters. Starter budget remains 550; a complete legal low-cost suffix is reserved before each draw, allowing valuable pulls only when affordable. Rarity and game performance remain separate concepts.

Pack rarity weights per million:
Common: 985000,13000,1800,180,19,1
Uncommon: 0,980000,18000,1800,190,10
Rare: 0,0,970000,28000,1900,100
Hall Rare: 0,0,0,970000,29000,1000
Legendary: 0,0,0,0,990000,10000
Mythical: 0,0,0,0,0,1000000.
Weights normalize over available tiers for themed/starter subsets. Within rarity, identities equally likely, then season weights exp(-(5-minTier)*.012*max(0,quality-35)), reducing premium season probability in lower packs. Mythical pack season selection uniform. Shiny probability unchanged.

All eight gyms have three challengers then leader. Stage budget is gym cap minus 90, 60, 30, or 0 respectively. Stage opponent rosters are deterministic and cached, with no player duplicate identity and cost cap enforced. Winning advances one stage, defeat/draw retries same stage. Completion resets stage to zero even for replay; first clear alone earns badge and themed prize. Every victory counts toward allowance growth. Challenger BP = 40 + 12*gymIndex + min(60, runs*3); leader and loss/draw BP retain prior formula. No direct leader rematches. The Challenge again button follows saved progression. Wager battles remain separate.

Existing v1 saves retain collection, BP, badges and history and initialize gym stages to zero. Cost increases may render old lineups over budget; battle commands enforce the new cap. The player can make cheaper replacements or explicitly opt into a one-time legacy roster rebuild, using owned figures where possible, and adding low-cost pre-1980 Commons only if needed. No earned bobblehead is deleted. This avoids soft-locking older starter-only saves. New saves do not have this option. Old badges are preserved rather than revoked. Android signing compatibility across CI builds remains a separate concern.
