# BaseMon

A standalone, offline Android baseball collectible-bobblehead RPG and autobattler. The repository is public with the creator's approval.

## Android build

Open GitHub Actions → **Build BaseMon Android APK** → successful run → **BaseMon-v0.1.44-Android**. Download the ZIP, extract app-debug.apk, and install it. The game has its own package identifier and does not replace Inside the Park Baseball. The data importer runs only during compilation; the phone requires no server, Pydroid, sign-in or internet.

The CI build downloads historical data, validates the catalog, runs Node regression tests, compiles the APK and verifies that the generated catalog and interface are present inside the actual APK.

## Implemented first playable version

- Historical season-specific bobbleheads sourced from the SABR Lahman 1871–2025 release, identity-based rarity, and Shiny variants.
- 1970s starter set: eleven distinct historical player identities in eligible positions, no minimum rarity, no post-1979 season forms.
- Eleven assignments (C, 1B, 2B, 3B, SS, LF, CF, RF, DH, SP, RP); ten batting slots, with the reliever inheriting the pitcher's slot.
- Seeded automated games, batting order, automatic relief, replay, progression, themed gym challenges (three challengers and a leader, full circuit resets on victory) and single-bobblehead packs.
- Persistent inventory, BP, lineup, RNG state and results, saved atomically to the application's private storage.
- Wager battles against AI opponents with spare/comparable-replacement restrictions and explicit confirmation.
- 2014 Madison Bumgarner Historic Feat: Game 7 Relief, granting RP eligibility.

## Scope and provisional decisions

This is an initial implementation, not a fully balanced release of the original design. The complete Legendary identity list and precise original balancing tables were not recovered. See DESIGN.md for provisional numbers. There is no online multiplayer, trading between collectors, extensive Historic Feat library, authentic player likeness artwork, or PED system yet. Generic animated bobblehead figures are original UI graphics, not official merchandise. The game is not affiliated with MLB.

## Data attribution

Derived historical catalog: SABR Lahman Baseball Database, 2025 release, created by Sean Lahman, copyright SABR / Sean Lahman. Source: https://sabr.org/lahman-database. CSV mirror: https://github.com/cbwinslow/lahman-database-csv. Database and adapted catalog are distributed under CC BY-SA 3.0 (https://creativecommons.org/licenses/by-sa/3.0/). The catalog is transformed by tools/catalog.py into game ratings, eligible positions and rarity labels; these adaptations are not official scouting ratings. See DATA_LICENSE.md. The application source is public; no separate software license has been assigned.

## v0.1.1 balance update
See BALANCE.md for revised rarity odds, season weighting, cost floors, gym progression, and legacy save handling.

## v0.1.2
Timed gym battles, optional highest-gym auto-challenge, cleared-gym farming, offline catch-up and a manual BaseMon League. See IDLE_LEAGUE.md.

## v0.1.3
Duplicate exchange, Shiny Mythical upgrades, BP sales, League Challenge again, continued gym automation during League battles, and Android save export/import. See INVENTORY_SAVE.md.

## v0.1.4
Faster 25–40 second gym runs, wager rarity upgrades, recurring League title rewards and independent League automation. See LEAGUE_REWARDS.md.

## v0.1.5
Player-specific training (levels 1–1,000), gym ownership, defensive challengers, BP-funded normal and weekly Shiny factories, color-coded abilities, and 1,500 maximum roster allowance after 100 League titles. See GYM_ESTATE.md.

## v0.1.6
Automatic duplicate exchanges, persistent mandatory merge notifications, and legal active-slot replacement. See AUTO_MERGE.md.

## v0.1.7
Tap a player's name in the lineup or batting order to open their owned bobblehead profile. Both pitchers have separate links. No save format changes.
Change Player sorts by descending roster cost by default, with ascending cost, effective ability, rarity, level and name options. Forty results per page. Sort choice is retained while the app is open. No gameplay or save schema changes.

## v0.1.8
Collection position sorting in lineup-slot order, with cost descending within each group. Exact eligibility position filter includes multi-position players and combines with existing search and sorting. No save format changes.

## v0.1.9
Wager stakes are grouped by descending rarity with existing rarity colors, then sorted by cost. Explicit stake selection and confirmation remain mandatory. Collection can exclude active lineup copies independently of other filters. No rules or save schema changes.

## v0.1.10
View the full owned bobblehead profile from each wager candidate and the selected stake. Profile inspection does not select or confirm a wager. Existing page and selection are retained when closing the profile. No save schema changes.

## v0.1.11
Weekly Shiny Factory outputs join the persistent mandatory reward popup queue. Each completion displays the new Shiny's name, season, rarity and positions. Existing merge notifications are retained, and offline completions are acknowledged individually. Previously produced Shinies are not re-announced. No production balance changes.

## v0.1.12
Independent Display only duplicates filters in Collection and Wagers. Counts all owned season forms sharing the same historical identity, includes all copies of repeated identities, and combines with existing filters and wager eligibility. Turning on the wager filter clears a hidden stake. No gameplay or save format changes.

## v0.1.13
Manual Shiny fusion recipes (1/2/3/4/5/6 Shinies plus 4/8/12/16/20/24 ordinary duplicates). Six Shiny Mythicals plus 24 normal Mythical duplicates create a fusion-exclusive Brilliant Mythical, with 120–130 base abilities and a maximum trained rating of 140. Reserve ordinary ingredients per tier on Merge. Brilliant cost is base +40; sale value 200,000 BP; excluded from wagers and further fusion. Normal automation and existing saves remain compatible. Shiny ingredients may be any same-tier owned non-Brilliant Shiny; normal ingredients must be spare untrained duplicates after retaining one identity copy. Preview and confirm exact consumed figures; at most one active Shiny may be replaced if the result fits its position and cap. Outputs are random season forms starting at level 1. Balance is provisional.

## v0.1.14
Selecting a navigation tab near either horizontal edge smoothly reveals up to two adjacent tabs while keeping the selected tab visible. Automated updates retain the existing tab nodes and scroll position. No save or gameplay changes.

## v0.1.15
Personal gym level cap increased to 100. Challenger intervals range from 120 to 21 seconds; existing upgrade prices through level 10 remain intact, and later upgrades increase by 500,000 BP per level. Existing gym levels and progress are preserved.

## v0.1.16
Promoted Rogers Hornsby, Eddie Collins and Nap Lajoie (2B), and Cal Ripken Jr. and Ozzie Smith (SS), from Legendary to Mythical for every season form. The Mythical catalog now contains 28 distinct identities, up from 23; no other players were demoted. Existing form IDs and individual performance grades are unchanged. Standard Mythical roster-cost rules apply to the promoted players, including already owned copies.

## v0.1.17
Corrected the case-sensitive Lahman IPouts import, restored real pitching workloads, HP, rate estimates and roster-cost calculations, and added required-column validation for all imported tables. Missing batters faced are estimated per stint from recorded outs, hits, walks and hit batters; missing event rates use neutral priors rather than invented zero counts. Stamina retains the existing 22–92 observed-workload scale; missing workload is neutral. Defense is now relative to season, league and position (season-position fallback for sparse leagues), with small-sample shrinkage and a range-factor proxy for positions with adequate recorded innings. The 1–100 scale can reward outstanding defense; missing usable fielding data defaults to 50. Range factor is not equivalent to modern tracking metrics and historical data can be incomplete. All 28 Mythical identities, form IDs and save structure remain unchanged. Recalculated roster prices may put existing lineups above the cap; the existing lineup-management workflow applies. Batting formulas and pack odds are unchanged.

## v0.1.18
Ordinary factory intervals are now Common 2 min, Uncommon 5 min, Rare 15 min, Hall Rare 45 min, Legendary 3 h and Mythical 12 h. Existing saved deadlines are preserved; subsequent cycles use the revised timing. Factory prices and weekly Shiny production are unchanged.

## v0.1.19
Personal gym defenses are limited to nine innings and tied scores count as draws. Competitive matches retain their 18-inning limit. Rewards, saved records, and automation intervals are unchanged.

## v0.1.20
All four automated League matches now take 10 seconds instead of 15. The automation status displays BP/h based on cumulative League BP earned divided by recorded completed-battle duration, just like gym automation. Existing elapsed totals and scheduled deadlines are retained; newly scheduled cycles use ten seconds. Rewards, match rules and other automation intervals are unchanged.

## v0.1.21
Shiny Factory production increased to one guaranteed Shiny every 24 hours. Rarity odds, cost, offline catch-up and mandatory reward notifications are unchanged. Existing saved deadlines are preserved before daily cycles begin.

## v0.1.22
Collection includes a combined Display only Shiny / Brilliant players filter. It applies immediately, resets pagination, and combines with search, position, duplicate and reserve filters. The preference is retained during the open app session. No gameplay or save format changes.

## v0.1.23
Automatic substitutes for C, 1B, 2B, 3B, SS, LF, CF, RF and DH. For each position, owned reserves are ranked by effective hitting/fielding ability (including Shiny, Brilliant and training bonuses), excluding all starting identities and any wagered copy. Multi-position players can cover multiple positions but may enter only once; the next eligible reserve is used if needed. Each position can be substituted once per game. Position-player workload accumulates from fielding innings and plate appearances; HP delays fatigue. Fatigue reduces batting/fielding/running abilities and triggers substitutions at inning/plate-appearance boundaries. Both teams experience fatigue; only the human collection supplies extra reserves. SP/RP behavior is unchanged. Substitutes receive XP only if they actually participate; lineups reset each game. Starting roster allowance remains unchanged and automatically selected reserves are not charged against it. Bench selections are derived, not stored, and can change after inventory changes. Existing saves require no migration. Fatigue thresholds and AI balance are provisional.

## v0.1.24
Repair legacy Shiny Factory deadlines on load, save import and timer processing. If an active factory has more than 24 hours remaining, shorten the old weekly deadline by six days (bounded between now and now + 24 hours), retaining progress without granting retroactive items for the unfinished cycle. A valid daily or already-due deadline remains unchanged. Existing persistent Shiny reward dialogs continue to show each produced figure individually; obsolete seven-day popup wording removed. Rarity, costs and unlimited offline catch-up are unchanged.

## v0.1.25
Wagers now offers a random eligible duplicate option for each of the six rarity tiers, with counts and exact stake confirmation. Duplicate identity may span season forms; standard wager eligibility applies and Shiny duplicates may be selected, but active starters and Brilliant Mythicals cannot be risked. The completed wager screen offers Repeat wager at the original tier: reuse a retained eligible stake after a win or draw, otherwise choose another random eligible duplicate of that tier. Each new stake requires explicit confirmation. Empty tiers are disabled; no tier fallback or automatic repeat loop. Seeded selection is non-mutating until confirmed. Existing wager rules, automation and save format are unchanged.

## v0.1.26
Random duplicate wagers and random replacement stakes after a loss now exclude all Shinies and Brilliant Mythicals. Only ordinary eligible duplicate copies count toward random tier availability. Explicitly selected manual Shiny wagers and repeats of a retained, explicitly confirmed stake remain unchanged. No save-format changes.

## v0.1.27
Battle play-by-play no longer auto-scrolls; users can scroll manually. Repeat Wager sits beside Skip to result and enables once the result is revealed and an eligible stake remains. Skip is disabled once the result is revealed. Repeat Wager immediately begins the next match without a confirmation dialog; initial wagers still require confirmation. Random stake protections and same-tier repeat rules remain unchanged.

## v0.1.28
Automatic substitutes are now uniquely assigned by player identity across all nine position slots. A maximum-coverage, maximum-total-effective-ability assignment uses at most one copy or season form of any player, excluding starter identities and a wagered copy. The displayed bench is the actual designated substitution roster; no duplicate assignments or unassigned fallback reserves. Empty slots are allowed if there are insufficient distinct eligible players. Existing fatigue, XP, roster allowance and saves are unchanged.

## v0.1.29
All six pack tiers now support purchases of 1, 10, 100 or 1,000 packs at the normal per-pack price, with the original tier/identity/season distribution and 1-in-128 Shiny odds. Bulk purchases save atomically and show one summary with only Shiny pulls and Shiny automatic-merge rewards. Ordinary bulk-generated automatic merges are counted rather than individually announced; existing reward notices are preserved. Single-pack results and ordinary automatic merge rules are unchanged. No save-format changes.

## v0.1.30
Auto wagers select random eligible ordinary duplicates of one selected rarity, without replay or match timers. The foreground session runs small yielding batches indefinitely until stopped or no eligible duplicates remain. Active starters, Shinies and Brilliant Mythicals cannot be automatically risked. A single initial confirmation covers the run. Win/loss/draw/Shiny counters and Stop controls appear in the Wagers screen and global automation panel. Ordinary wager and auto-exchange results are silent; Shiny prizes and Shiny exchanges use persistent reward notices and resume the run after acknowledgement. Other existing notification rules remain unchanged. No offline auto wagers or automatic restart on loading/importing. Existing wager outcomes, XP and other automation remain unchanged.

## v0.1.31
Collection includes Sell all on this page, with the eligible count and total sale value. The action uses the exact currently rendered filtered/sorted page (up to 20 owned copies), never the entire filtered collection. Active starters, Shinies and Brilliant Mythicals are protected from bulk sale; individual sale rules remain unchanged. A confirmation is required, stale page IDs are rejected, and BP is credited atomically. Pagination refreshes after sale. Existing auto-merging rules and save format are unchanged.

## v0.1.32
Appearance settings on Home offer Green (original default), Dark (charcoal) and Light (off-white) themes. Game screens, cards, buttons, dialogs, stat bands and Android system bars follow the selected palette; rarity colors and special variants remain identifiable. The preference is stored independently of the collection save using Android SharedPreferences (browser localStorage fallback). No gameplay or save-format changes.

## v0.1.33
Collection now has Sell all by rarity, a six-tier dropdown with an eligible count and total BP preview. The action sells eligible ordinary non-starting copies of exactly the selected rarity across all pages and filters after one confirmation. Shinies, Brilliant Mythicals and active starters are protected, but ordinary substitutes may be sold and are recalculated. Existing page and individual sales are unchanged. No save-format changes.

## v0.1.34
Automatic wagers now resolve one match every 15 seconds (240/hour theoretical maximum), with a live countdown and progress bar. First match waits 15 seconds; returning from the background starts a fresh cycle, with no catch-up. Manual wagers and Repeat Wager are unchanged. All rewards produced by auto wagers, including Shiny prizes and Shiny automatic exchanges, are silent and counted in the session statistics. Other existing reward notices are unchanged. Existing saves remain compatible.

## v0.1.35
Natural Shiny chance is now 1 in 2,000 (0.05%), down from 1 in 128. The shared grant function applies this chance to pack pulls, ordinary factory production, wager prizes, title rewards and random ordinary merge outputs. Guaranteed Shiny Factory production, guaranteed Shiny fusion and Mythical Shiny upgrades remain unchanged. Existing owned Shinies and Brilliants are unaffected.

## v0.1.36
Expanded campaign: 20 gyms (original eight unchanged, twelve new gyms at leader caps 940–1,490 and 42–64 second full runs), 14 League opponents (caps 1,540–1,800; ten-second automated matches). Base maximum roster allowance is 1,500, rising to 1,800 at 100 total League titles; ordinary win/badge growth still determines actual allowance. Advanced AI teams use budgeted Shiny/Brilliant variants and trained ratings. New gym first clears award Legendary-or-higher (first five) or Mythical (last seven) plus 2,000–7,500 BP; repeat BP scales with difficulty. League win/draw/loss BP ranges 750–2,050 / 75–205 / 150–410, first title bonus 15,000 BP. Title milestones now 1/3/7/14/28/84, exact-tier rewards stack. Existing badges, title counts, stage, rewards, collection, BP, XP and facilities are preserved; old gym progress extends with twelve zeros. Existing League automation pauses until all twenty badges are earned, while gym owners retain facility access. Previously unclaimed old titles retain their original reward schedule. No new save version. Balancing is provisional.


## v0.1.37
League entry restored after the original eight badges, including automation after 20 League wins. Additional gyms are optional for League access. Previously paused automation can be restarted manually.

## v0.1.38
Natural Shiny chance is now 1 in 1,000 (0.1%). Automatic wagers resolve one match every 10 seconds, with silent rewards, no offline catch-up and no change to manual wagers. Guaranteed Shiny sources remain unchanged.

## v0.1.39
Offline settlement performance: one working save copy per 24-event engine chunk, cached lineups and benches invalidated on new rewards or training-bonus thresholds, direct participant XP updates, fielding calculation once per half-inning, and no full copy for a no-op automatic merge. The UI combines up to eight 24-event chunks into a single atomic disk checkpoint, yielding after a time budget; merges still settle between the same logical chunks. Catch-up shows processed events and defers new reward popups until settlement completes. No change to battle RNG, scores, BP, XP, reward odds, saved deadlines, 24-hour offline limit, or save format.

## v0.1.40
Fix the outdated Shiny notification regression assertion after the offline settlement scheduler change. Add a behavioral pump test to ensure queued notifications are shown once catch-up completes. No gameplay or performance changes relative to v0.1.39.

## v0.1.41
Automatic wagers are now saved alongside the other idle clocks. They resolve every ten seconds in chronological order, including up to 24 hours offline. Selected rarity, deadline, wins/losses/draws and Shiny totals persist across launches; ordinary duplicates only, active starters and special variants protected. Wager rewards remain silent; unrelated notices are preserved. Stops automatically on exhaustion, or manually via Stop auto wagers. Old saves have inactive wager automation until explicitly started; importing a backup pauses the wager clock like other battle clocks. No background Android service is required; elapsed matches are settled when the app returns.

## v0.1.42
Natural Shiny chance is 1 in 512 (0.1953125%). Guaranteed Shiny sources, wager intervals, offline settlement and existing saves are unchanged. Shop odds update automatically from the shared constant.

## v0.1.43 — Heritage visual redesign
New emerald/gold baseball heritage identity with offline original stadium SVG, illustrated generic bobbleheads, distinct six-tier frames and Shiny/Brilliant foil treatments. Bottom horizontal icon navigation retains every existing screen. Clubhouse dashboard shows live collection, record, badges, six automation states, measured active gym/League BP per hour, Shiny countdown, personal gym and title totals. Collection, Wagers, Gyms, League and Packs receive themed headers and controls. Dark and Light themes remain selectable. This is a functional vector/CSS interpretation of the visual concept, not a pixel-identical rendering or individually licensed player portrait set. Gameplay rules and save format are unchanged.

## v0.1.44
Removed the cosmetic match History screen and its navigation tab. Gym, League, personal gym defense and wager matches no longer append a rolling 100-match log. Existing saves discard the obsolete history array on migration, while cumulative records, BP, XP, title and badge progression, automation, latest match/replay data and separate inventory bookkeeping remain intact. This reduces redundant save serialization and per-match bookkeeping; no simulation rule or reward changes.
