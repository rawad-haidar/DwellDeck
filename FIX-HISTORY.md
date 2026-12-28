# Fix history

Every change to DwellDeck, newest first: what it was, who made it, what triggered it, and where it stands.

- **Who:** every pull request was written by Claude (an AI assistant) working in chat with Youssef Bilal, and opened under the `rawad-haidar` GitHub account. It was merged only after Youssef said so ("merge it"), except #58, which he asked to go straight onto GitHub.
- **Trigger:** the message, screenshot or request that started the change, in Youssef's words where they were recorded. Pull requests #1–#28 come from before this record was kept, so their trigger is not recorded.
- **Status:** merged, closed without merging, open, or undone by a later pull request. On 5 December 2026 the code went back to 0.9.72 (#72), which undid #65–#70.

When a new change is made, add a row at the top of the table.

| PR | Date (UTC) | Change | Trigger | Status |
|---|---|---|---|---|
| [#73](https://github.com/rawad-haidar/DwellDeck/pull/73) | 2026-12-05 | Fix history (this file) | "Set history: each fixed issue, done by who and on what trigger" | Merged |
| [#72](https://github.com/rawad-haidar/DwellDeck/pull/72) | 2026-12-05 | Back to 0.9.72 | "Remove all the beta versions after 0.9.72" (Youssef chose: code back to 0.9.72) | Merged |
| [#71](https://github.com/rawad-haidar/DwellDeck/pull/71) | 2026-12-05 | Undo #70: back to beta.4 (0.9.73-beta.7) | "Undo the last update" (replaced by #72) | Closed without merging |
| [#70](https://github.com/rawad-haidar/DwellDeck/pull/70) | 2026-12-05 | Limited users: a friendly board per person (0.9.73-beta.6, includes #69) | "build the edit board for permissions … friendly and easy to fix for the admin" | Merged, undone by #72 |
| [#69](https://github.com/rawad-haidar/DwellDeck/pull/69) | 2026-12-05 | Climate now: floor valves, open or closed (0.9.73-beta.5) | "show me which valve is open on Climate now" (came in with #70) | Closed without merging |
| [#68](https://github.com/rawad-haidar/DwellDeck/pull/68) | 2026-12-05 | Water tank card; boiler and valve buttons hidden (0.9.73-beta.4) | "make a card for the water tank heater … hide the chedier and the valve buttons" | Merged, undone by #72 |
| [#67](https://github.com/rawad-haidar/DwellDeck/pull/67) | 2026-12-04 | Heating thermostats show their floor's average temperature (0.9.73-beta.3) | "replace the current temperature in the Nature card with the floor's" | Merged, undone by #72 |
| [#66](https://github.com/rawad-haidar/DwellDeck/pull/66) | 2026-12-04 | Climate page: floor average temperatures (0.9.73-beta.2) | "show the average in the climate in DwellDeck" / "add every floor average" | Merged, undone by #72 |
| [#65](https://github.com/rawad-haidar/DwellDeck/pull/65) | 2026-11-29 | Energy page: history above, generator at the bottom (0.9.73-beta.1) | "put the generator control at the bottom and solar history above it" — "keep merge as beta" | Merged, undone by #72 |
| [#64](https://github.com/rawad-haidar/DwellDeck/pull/64) | 2026-11-29 | Say Marketplace instead of HACS (0.9.72) | "HACS in HA is Marketplace now" | Merged |
| [#63](https://github.com/rawad-haidar/DwellDeck/pull/63) | 2026-11-29 | Releases with dwelldeck.js, for HACS download counts (0.9.71) | "Where can I see how many downloads?" | Merged |
| [#62](https://github.com/rawad-haidar/DwellDeck/pull/62) | 2026-11-29 | Graph intervals in their own Graphs section (0.9.70) | "I didn't find them" | Merged |
| [#61](https://github.com/rawad-haidar/DwellDeck/pull/61) | 2026-11-29 | Choose the graph intervals in setup (0.9.69) | "add the graph interval in edit … and the line history interval" | Merged |
| [#60](https://github.com/rawad-haidar/DwellDeck/pull/60) | 2026-11-29 | Power by the minute: Energy power chart and generator graph dots (0.9.68) | "I didn't see one point on the graph every minute" (Youssef chose: both graphs) | Merged |
| [#59](https://github.com/rawad-haidar/DwellDeck/pull/59) | 2026-11-29 | Energy power chart: grid and smart load, battery level off at first (0.9.67) | "battery percentage off by default … add the graph of grid and smart load" | Merged |
| [#58](https://github.com/rawad-haidar/DwellDeck/pull/58) | 2026-11-29 | Generator history by the minute and the half hour (0.9.66, includes 0.9.65) | "make the graph every minute … a line every 30 minutes … do it directly on GitHub" (also brought in #57) | Merged |
| [#57](https://github.com/rawad-haidar/DwellDeck/pull/57) | 2026-11-29 | Generator card: DSE flag codes aren't readings (0.9.65) | "Why does the generator temperature show 32765" | Closed without merging |
| [#56](https://github.com/rawad-haidar/DwellDeck/pull/56) | 2026-11-27 | TV volume slider that presses the volume keys (0.9.64) | "you removed the slider again" | Merged |
| [#55](https://github.com/rawad-haidar/DwellDeck/pull/55) | 2026-11-27 | TV volume: steps with mute when ADB can't set the level (0.9.63) | "still not working" | Merged |
| [#54](https://github.com/rawad-haidar/DwellDeck/pull/54) | 2026-11-27 | TV volume moves the TV, not its DLNA renderer (0.9.62) | "volume on the Saloon TV is not working" | Merged |
| [#53](https://github.com/rawad-haidar/DwellDeck/pull/53) | 2026-11-27 | Generator load from the controller's own power (0.9.61) | "in the DeepSea app I can read the power" | Merged |
| [#52](https://github.com/rawad-haidar/DwellDeck/pull/52) | 2026-11-27 | Generator: DSE status code, and live state on Home (0.9.60) | "add the generator status with the energy on the Home tab" | Merged |
| [#51](https://github.com/rawad-haidar/DwellDeck/pull/51) | 2026-11-27 | Generator card shows the engine stage (0.9.58) | "add the state: cooling down, warming up, cranking, starting" | Merged |
| [#50](https://github.com/rawad-haidar/DwellDeck/pull/50) | 2026-11-27 | Readable generator tiles while running (0.9.57) | Screenshot: "when I start the engine the icons don't show what is written" | Merged |
| [#49](https://github.com/rawad-haidar/DwellDeck/pull/49) | 2026-11-27 | 0.9.56: Cards catch up straight after a press; compact generator card | "it's a very big card … and the state takes time to update, on the TVs too" | Merged |
| [#48](https://github.com/rawad-haidar/DwellDeck/pull/48) | 2026-11-27 | 0.9.55: Generator card and history | Your DSE controller screenshot: "create a card like this for my generator", with load, rpm, temperature and history on Energy | Merged |
| [#47](https://github.com/rawad-haidar/DwellDeck/pull/47) | 2026-11-27 | 0.9.54: Rooms left out stay out everywhere; shared cards survive new devices | "if a room is excluded, exclude all its entities by default from the other tabs" | Merged |
| [#46](https://github.com/rawad-haidar/DwellDeck/pull/46) | 2026-11-27 | 0.9.53: Home follows a limited user's other tabs | "close this tree by default … in Home exclude everything excluded from other tabs" | Merged |
| [#45](https://github.com/rawad-haidar/DwellDeck/pull/45) | 2026-11-27 | 0.9.52: Dropdowns for limited users | "you have to keep scrolling … make them drop-down menus" | Merged |
| [#44](https://github.com/rawad-haidar/DwellDeck/pull/44) | 2026-11-27 | 0.9.51: Pick cards, not entities, for limited users | "set the target in the tabs to search what is inside the tab only … choose the cards" | Merged |
| [#43](https://github.com/rawad-haidar/DwellDeck/pull/43) | 2026-11-27 | 0.9.50: Choose what limited users see on each tab | "remove the rooms access and add it in the tabs … for all tabs" | Merged |
| [#42](https://github.com/rawad-haidar/DwellDeck/pull/42) | 2026-11-27 | 0.9.49: Choose tabs for limited users | "can you do the access limit on tabs too" | Merged |
| [#41](https://github.com/rawad-haidar/DwellDeck/pull/41) | 2026-11-27 | 0.9.48: Protection for limited users | "they are not allowed to work with the switches that control the boiler, the valves, … the pool filter" | Merged |
| [#40](https://github.com/rawad-haidar/DwellDeck/pull/40) | 2026-11-27 | 0.9.47: Limited users in the editor | "build it so I can give it to non-administrator users" | Merged |
| [#39](https://github.com/rawad-haidar/DwellDeck/pull/39) | 2026-11-27 | 0.9.46: Kids' mode | "I want to limit access for my kids on HA … their room lights, TV and AC" | Merged |
| [#38](https://github.com/rawad-haidar/DwellDeck/pull/38) | 2026-11-27 | 0.9.45: Every alarm mode on the alarm card | "Alarmo is not showing all the arm options in DwellDeck" | Merged |
| [#37](https://github.com/rawad-haidar/DwellDeck/pull/37) | 2026-11-27 | 0.9.44: Room popups on phones | Your Kitchen popup screenshot: "the cards are not aligned and the switch names don't show" | Merged |
| [#36](https://github.com/rawad-haidar/DwellDeck/pull/36) | 2026-11-27 | Tmp/profile2 | Speed testing for #34 (temporary branch) | Closed without merging |
| [#35](https://github.com/rawad-haidar/DwellDeck/pull/35) | 2026-11-27 | Tmp/profile generate | Speed testing for #34 (temporary branch) | Closed without merging |
| [#34](https://github.com/rawad-haidar/DwellDeck/pull/34) | 2026-11-27 | 0.9.43: Dashboard builds almost twice as fast | "dwelldeck is taking time to load in the iPhone app, Safari or MacBook app" | Merged |
| [#33](https://github.com/rawad-haidar/DwellDeck/pull/33) | 2026-11-26 | 0.9.42: All off right after All on is not an error | "still getting this message after all on all off in any room" | Merged |
| [#32](https://github.com/rawad-haidar/DwellDeck/pull/32) | 2026-11-25 | DwellDeck 0.9.41: room card lights button one light at a time | Same report: the room card's lights button | Merged |
| [#31](https://github.com/rawad-haidar/DwellDeck/pull/31) | 2026-11-25 | DwellDeck 0.9.40: All on / All off one light at a time (safe version) | Same report as #29, redone safely | Merged |
| [#30](https://github.com/rawad-haidar/DwellDeck/pull/30) | 2026-11-25 | Revert 0.9.39: opening a room switched its lights on and off | 0.9.39 switched a room's lights on and off just by opening the room | Merged |
| [#29](https://github.com/rawad-haidar/DwellDeck/pull/29) | 2026-11-25 | DwellDeck 0.9.39: All on / All off one light at a time | Your screenshot: "this shows every all on and all off" | Merged, undone by #30 |
| [#28](https://github.com/rawad-haidar/DwellDeck/pull/28) | 2026-11-25 | DwellDeck 0.9.38: faster on phones | Not recorded | Merged |
| [#27](https://github.com/rawad-haidar/DwellDeck/pull/27) | 2026-11-25 | DwellDeck 0.9.37: TV apps open again | Not recorded | Merged |
| [#26](https://github.com/rawad-haidar/DwellDeck/pull/26) | 2026-11-24 | DwellDeck 0.9.36: buttons work on phones; Music Assistant fills the screen | Not recorded | Merged |
| [#25](https://github.com/rawad-haidar/DwellDeck/pull/25) | 2026-11-24 | DwellDeck 0.9.35: page colours and the blur fix, for real | Not recorded | Merged |
| [#24](https://github.com/rawad-haidar/DwellDeck/pull/24) | 2026-11-24 | DwellDeck 0.9.34: smooth scrolling; centred button labels | Not recorded | Merged |
| [#23](https://github.com/rawad-haidar/DwellDeck/pull/23) | 2026-11-24 | DwellDeck 0.9.33: faster pages (shared card code) | Not recorded | Merged |
| [#22](https://github.com/rawad-haidar/DwellDeck/pull/22) | 2026-11-24 | DwellDeck 0.9.32: modern tabs | Not recorded | Merged |
| [#21](https://github.com/rawad-haidar/DwellDeck/pull/21) | 2026-11-24 | DwellDeck 0.9.31: one card per Android TV; Recently played on top; artwork fix | Not recorded | Merged |
| [#20](https://github.com/rawad-haidar/DwellDeck/pull/20) | 2026-11-24 | DwellDeck 0.9.30: what's playing, and what played | Not recorded | Merged |
| [#19](https://github.com/rawad-haidar/DwellDeck/pull/19) | 2026-11-24 | DwellDeck 0.9.29: sound system power goes straight to the amplifier | Not recorded | Merged |
| [#18](https://github.com/rawad-haidar/DwellDeck/pull/18) | 2026-11-24 | DwellDeck 0.9.28: curtain and media fixes | Not recorded | Merged |
| [#17](https://github.com/rawad-haidar/DwellDeck/pull/17) | 2026-11-24 | DwellDeck 0.9.27: Climate and Energy redesign, Security layout | Not recorded | Merged |
| [#16](https://github.com/rawad-haidar/DwellDeck/pull/16) | 2026-11-24 | DwellDeck 0.9.26: TV card, Rooms, Home and Security redesign, detection snapshots | Not recorded | Merged |
| [#15](https://github.com/rawad-haidar/DwellDeck/pull/15) | 2026-11-24 | TV status from the entry that is on, remote found by name, app and input fallbacks; version 0.9.7 | Not recorded | Merged |
| [#14](https://github.com/rawad-haidar/DwellDeck/pull/14) | 2026-11-24 | TV tabs in the card instead of popups, plus Now playing; version 0.9.6 | Not recorded | Merged |
| [#13](https://github.com/rawad-haidar/DwellDeck/pull/13) | 2026-11-24 | Compact TV card with live Apps and Sources popups, ADB support, one card per TV; version 0.9.5 | Not recorded | Merged |
| [#12](https://github.com/rawad-haidar/DwellDeck/pull/12) | 2026-11-24 | Compact TV card with live Apps and Sources popups, ADB support, one card per TV; version 0.9.5 | Not recorded | Closed without merging |
| [#11](https://github.com/rawad-haidar/DwellDeck/pull/11) | 2026-11-24 | One card per TV: remote, volume, keyboard, and apps and inputs; version 0.9.3 | Not recorded | Merged |
| [#10](https://github.com/rawad-haidar/DwellDeck/pull/10) | 2026-11-24 | Live weather hero, TV apps and remote in discovered rooms; version 0.9.2 | Not recorded | Merged |
| [#9](https://github.com/rawad-haidar/DwellDeck/pull/9) | — | Live weather hero, TV controls in discovered rooms; version 0.9.1 | Not recorded | Open, not merged |
| [#8](https://github.com/rawad-haidar/DwellDeck/pull/8) | — | Design refresh: Lamplight palette, full palette coverage, readable ty… | Not recorded | Open, not merged |
| [#7](https://github.com/rawad-haidar/DwellDeck/pull/7) | 2026-11-24 | Design refresh: Lamplight palette, full palette coverage, readable type | Not recorded | Merged |
| [#6](https://github.com/rawad-haidar/DwellDeck/pull/6) | 2026-11-24 | Show detection snapshots when a Security camera tile is tapped | Not recorded | Merged |
| [#5](https://github.com/rawad-haidar/DwellDeck/pull/5) | 2026-11-24 | Show camera human and vehicle detection on the Security page | Not recorded | Merged |
| [#4](https://github.com/rawad-haidar/DwellDeck/pull/4) | 2026-11-24 | Fix history and entity cards breaking when some entities are not selected | Not recorded | Merged |
| [#3](https://github.com/rawad-haidar/DwellDeck/pull/3) | 2026-11-24 | Restructure source into modules and stop the build reading its own output | Not recorded | Merged |
| [#2](https://github.com/rawad-haidar/DwellDeck/pull/2) | — | Fix room editor resets when changing names or entities | Not recorded | Open, not merged |
| [#1](https://github.com/rawad-haidar/DwellDeck/pull/1) | 2026-11-14 | Restore the original dashboard and simplify Home Assistant installation | Not recorded | Merged |
