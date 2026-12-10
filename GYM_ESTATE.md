# BaseMon v0.1.5 — gym estate and training

Training starts with zero XP per individual owned bobblehead, including legacy saves. No XP is awarded for previously recorded games. Each actual participant earns one XP after each newly simulated gym, League, wager or defense game, regardless of result. Fielders are counted when fielding, batters when batting, and pitchers when facing a batter. Unused relievers and unplayed collection members do not gain XP. XP threshold for level L is 20*(L-1)+(L-1)*(L-2)/2. Level 1000 requires 518481 XP. Each 100 levels increases batting/contact, defensive, running and pitching ratings by one point, up to +10. Existing Shiny bonus is applied with its original 100 ceiling before training; trained ratings can reach 110. No roster-cost increase. XP belongs to the individual copy, not the player or season. A fusion creates a fresh copy; a Mythical Shiny conversion preserves that copy's XP. Ability bars and numbers are red 1–29, yellow 30–49, green 50–69, blue 70–100 inclusive, and white 101–110. The scale of the bars is 110.

After first League title and eight badges, open a personal gym for free. It uses the active lineup, with an independent timer and AI challengers drawn from existing advanced gyms/League teams. Gym level 1–10. Defense interval decreases from 30 to 12 seconds. BP per defense scales with level: win 100*level, draw 50*level, loss 25*level. Gym upgrades cost 10000, 25000, 50000, 100000, 250000, 500000, 1000000, 2000000, 5000000 BP. Defense record is separate from main wins/losses. The normal factory unlocks six exact-tier production options in order, for 25000, 100000, 350000, 1000000, 3000000, 10000000 BP. One item every 2min, 10min, 30min, 2h, 6h, 24h respectively. One tier active at a time; switching restarts unfinished cycle. Normal factory retains normal Shiny odds.

Separate Shiny Factory costs 1,000,000 BP, yields one guaranteed Shiny every 7 days, tier odds 85% Common, 12% Uncommon, 2.5% Rare, 0.45% Hall Rare, 0.045% Legendary, 0.005% Mythical. No per-item fee. Weekly clock preserves saved deadline even if app is closed for weeks. Overdue items settle once in bounded batches. Existing gym, League, defense and ordinary factory catch-up use the 24-hour offline limit. All five clocks settle in chronological order, deterministic ties: gym, League, defense, normal factory, Shiny factory. Changing lineup restarts unfinished battle clocks, not factories. Import pauses battle automation while retaining factory deadlines.

100 League championships (not individual match wins) retroactively increase the maximum roster allowance to 1500; existing win-based growth still determines the actual allowance. No reset of collections, progress or BP. Facility investment costs, XP curve, training bonus, challenger selection and exact Shiny rarity weights are provisional balancing choices. No physical device testing is implied by CI success.

## v0.1.15 update
The personal gym now supports levels 1–100 with a challenger interval of (121 − level) seconds (120s at level 1, 21s at level 100). Existing levels and BP remain intact, and an already scheduled challenger keeps its saved deadline; subsequent cycles use the new interval. Original upgrade prices through level 10 are unchanged. Level 11 costs 5.5 million BP and subsequent upgrades increase by 500,000 BP per level, reaching 50 million at level 100. Defense rewards and factory mechanics are unchanged.

## v0.1.18 update
Ordinary factory production intervals by tier are now 2 min, 5 min, 15 min, 45 min, 3 h and 12 h. Existing scheduled production keeps its saved deadline; subsequent cycles use the new interval. Upgrade costs, exact-tier production, the 24-hour offline limit, normal Shiny odds and the independent weekly Shiny Factory are unchanged.

## v0.1.19 update
Personal gym defenses end after nine innings, with tied scores recorded as draws. Win/draw/loss BP rewards remain 100/50/25 times gym level. Competitive gym, League and wager games retain the 18-inning limit. Existing defense records and saved deadlines remain unchanged.

## v0.1.21 update
The independent Shiny Factory now produces one guaranteed Shiny every 24 hours rather than every seven days. Existing scheduled deadlines are retained; subsequent cycles use the daily interval. Unlimited offline catch-up in bounded batches, rarity odds, construction price and notification behavior are unchanged.

## v0.1.24 update
Legacy future Shiny deadlines beyond 24 hours are corrected automatically, retaining elapsed production progress up to one completed daily cycle. Existing daily/overdue deadlines and queued notifications are preserved. The reward popup shows the actual Shiny for every production completion and must be acknowledged.
