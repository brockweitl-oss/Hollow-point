# Build 0.39 economy verification

## Combined campaign and sandbox

The paced campaign has 46 contracts, including 32 side jobs. Its first base fee is 400 gold and its first clean fee is 640. The fourteen-contract sandbox uses the original payout table below. Existing operatives keep their balances and equipment. A fresh paced operative starts at zero and a fresh sandbox operative starts with 1,500 gold.

| Paced measurement | Before combining the price and purse rules | Combined build |
|---|---:|---:|
| Largest normal opening guard drop, gold | 73 | 40 |
| Total proceeds from Tower's seven guards, gold | 266 | 166 |
| Contracts with a clean fee at least 20% above all projected corpse proceeds | 25/46 | 46/46 |
| Clean runs for each purchase tier | 3, 7, 10, 13, 17 | 2, 4, 6, 8, 10 |
| Clean runs for each upgrade tier | 3, 6, 9, 13 | 2, 4, 6, 8 |

The price comparison counts repeatable clean fees and approach awards, using representative tiers 0, 2, 4, 6 and 8. First-clear rewards and chapter or level gates affect actual unlock dates. Five workbench purchases add up to each upgrade price. The paced opening guard also stayed at or below 40 gold on Nightmare.

## Sandbox comparison

Each column uses the same seeded roster simulation. For each contract, the fixture rolls 2,000 guard drops weighted by actual roster slots and 2,000 independent drops from the first guard. It includes siege waves, loose coins, searchable items and the resale value of all dropped weapons. The projected roster total assumes every item can be extracted and sold. It excludes boxes, placed gear, fence orders and one-time challenge rewards.

| Contract | Roster | Corpse gold before | Corpse gold after | Clean fee | Fee plus approach |
|---|---:|---:|---:|---:|---:|
| tower | 14 | 2,530 | 760 | 1,600 | 2,200 |
| docks | 16 | 2,961 | 960 | 1,800 | 2,490 |
| audit | 14 | 2,734 | 928 | 2,000 | 2,780 |
| metro | 21 | 2,118 | 1,119 | 2,200 | 3,070 |
| club | 16 | 3,448 | 1,291 | 2,400 | 3,360 |
| burn | 16 | 2,278 | 1,465 | 2,600 | 3,650 |
| hospital | 22 | 4,121 | 1,483 | 2,800 | 3,940 |
| casino | 25 | 3,391 | 1,604 | 3,000 | 4,230 |
| villa | 16 | 3,918 | 1,635 | 3,200 | 4,520 |
| yacht | 26 | 5,539 | 1,883 | 3,400 | 4,810 |
| raid | 25 | 5,405 | 1,919 | 3,600 | 4,350 |
| gala | 30 | 3,216 | 1,860 | 3,800 | 5,390 |
| grid | 12 | 1,601 | 1,399 | 4,000 | 5,680 |
| tenement | 33 | 6,746 | 2,167 | 4,000 | 5,770 |

The clean fee uses zero sightings, alarms and firefights. The last column adds the repeatable Ghost award, or the siege approach award on raid. The siege fee is a formula comparison, since a siege requires combat.

| Tower opening rifleman | Before | After |
|---|---:|---:|
| Largest sampled item, normal | 90 | 60 |
| Largest sampled whole drop, normal | 260 | 91 |
| Largest sampled item, Nightmare | 350 | 56 |
| Largest sampled whole drop, Nightmare | 528 | 91 |

The opening fee is 1,000 gold. The shared purse caps newly generated coins and fence proceeds at 100 gold or less on Tower, including the whole drop. Recovered weapons retain their combat stats and named effects. Older stash entries retain their sale prices.

| Rarity | Clean runs for purchase, before → after | Clean runs for upgrade, before → after |
|---|---:|---:|
| 1 | 1 → 1 | 1 → 1 |
| 2 | 2 → 3 | 2 → 3 |
| 3 | 4 → 4 | 3 → 4 |
| 4 | 6 → 6 | 4 → 6 |
| 5 | 6 → 7 | — |

Each price is measured from zero available funds against the recurring clean payout and salvage at campaign indices 0, 2, 4, 6 and 8 respectively. These are earnings for one purchase or one upgrade. A fresh sandbox profile receives the 1,500-gold starter grant once.

Run `node run.cjs economy` in `tools/playtest` to reproduce the current measurements.
