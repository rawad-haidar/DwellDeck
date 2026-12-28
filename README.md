# DwellDeck

[![Downloads](https://img.shields.io/github/downloads/rawad-haidar/DwellDeck/total?label=downloads)](https://github.com/rawad-haidar/DwellDeck/releases)

**Your command center. Your entities. The original design.**

DwellDeck packages the original multi-view Home Assistant command center: its Home page, animated weather, dark navy styling, navigation tabs, status summaries, room controls, history graphs, security pages and popups. Version 0.8.1 builds on the original-design edition and replaces the simplified room-grid prototype.

## Camera detection on the Security page

The Security page shows live **human** and **vehicle** detection for your cameras: what is detected right now, the most recent activity, and a table with each camera's latest human and vehicle state. Active detections are listed first. Sensors are found by name, so no setup is needed: any binary sensor whose name contains *person*, *human*, *vehicle* or *car detection* is included, and the camera name is the sensor name without those words (for example *Front Gate Smart Motion Human* appears as *Front Gate*). Turn it off with **Show camera human and vehicle detection on the Security page** in **Edit dashboard**, or `camera_detection: false`.

Each camera appears as a tile that glows while something is detected. Tap a tile to see the latest **snapshot** of each human and vehicle detection and the live camera view. To save snapshots, open **Edit dashboard**, press **Set up detection snapshots**, then **Save**. This creates one automation, *DwellDeck · Detection snapshots*, that saves a picture from the sensor's camera each time a detection starts, replacing the previous one. Pictures are stored in `/media/dwelldeck/snapshots`, which needs a Home Assistant login to view. A sensor is linked to the camera on the same device, or else to a camera whose name starts with the camera name (for example *Front Gate Main* for *Front Gate Smart Motion Human*); main streams are preferred over sub streams. Press the button again after adding cameras or sensors. UI automations must be enabled (`automation: !include automations.yaml` in `configuration.yaml`, the default).

## New in 0.9.74

- **Generator maintenance.** The Energy page shows estimated diesel remaining and time until the next oil change. With the matching helpers, you can record litres added and reset the 200-hour service interval after changing the oil.
- **Permissions · who sees what** (Edit dashboard): put each non-administrator on a level (Family, Kids, Guest – rename or add your own) from a dropdown, then tick what each level sees in one table: a column per level, a row per tab, and under each tab a row per card.
- **Climate · floor temperatures**: pick each floor's temperature and the thermostat that heats it. That thermostat shows as a round dial with the floor temperature in the middle.
- **Card entities**: open any card in the editor to choose which entity it reads, or leave one out. Your choices stay when rooms and devices are discovered again.

## New in 0.9.72

Each TV is one compact card: its status and what is playing, power, volume, and tabs that open inside the card: **Remote**, **Apps**, **Sources** (HDMI, TV, home screen) and **Keyboard**. It works with the Android TV Remote, Android Debug Bridge and Apple TV integrations, and a TV added through more than one of them shows as one card. For the Android TV keyboard, turn on the integration's option for the current app name and keyboard input.

## New in 0.9.0

The Home page opens with a live weather hero: the sky follows the real sun, weather moves across it, and a 6-hour forecast, sunrise or sunset countdown, wind, humidity and solar output sit at the bottom. The new **Lamplight** palette is the default (see below). To check which version your browser loaded, open the browser console: it shows **DwellDeck 0.9.74**.

## New in 0.8.1

Use **Edit dashboard → Discover rooms and devices** to organize rooms from Home Assistant areas, floors and labels. The Rooms tab contains room controls; Lights keeps light-only popups with the names and count of lights currently on. Curtains, media and cameras have grouped layouts, and Climate history and activity stay together at the bottom.

Under **Edit dashboard → Theme colour**, select Lamplight (the default), Ocean Blue, Emerald, Amethyst, Rosewood or Graphite, then **Save**. Lamplight keeps the surfaces quiet and uses colour for state, with lamplight yellow for lights that are on; Ocean Blue is the original colour scheme. Every palette recolours all accents, not only the card backgrounds.

Text uses Atkinson Hyperlegible Next, a typeface designed to stay readable at a distance, which suits wall tablets. It is loaded from Google Fonts; turn off **Use the Atkinson Hyperlegible font** in **Edit dashboard** (or set `font: system`) to use the Home Assistant font instead.

DwellDeck is a dark design for wall displays, so it stays dark when Home Assistant is in light mode. Activity glows, gently animated icons and hover effects respond to entity states and respect reduced-motion preferences.

## What stays the same

The original 15 views and their card designs: Home, Lights, Curtains, Climate, Energy, Music Assistant, Media, Security, Pool & garden, Weather, Activity, Device directory, All cameras, Security sensors and the popup library. Some auxiliary views are subviews and are reached through cards rather than the top navigation.

## What is easier

- Configure the dashboard using Home Assistant’s **Edit dashboard** screen.
- Choose an area or individual lights and switches for each lighting room.
- Rename lighting rooms, exclude entities, or click **+ Add room**.
- Room summaries, popup tiles and bulk controls are generated from the same room list.
- Select climate, cover, media, security, weather and energy entities in grouped pickers. A central binding updates that entity everywhere in the original design.
- Change the dashboard URL without rewriting navigation links.

The shared JavaScript contains neutral entity placeholders, not a household’s working entity IDs. Unselected entities show setup hints. Some summaries remain empty until their entities are configured.

## Easy installation

[![Open DwellDeck in the Marketplace](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=rawad-haidar&repository=DwellDeck&category=plugin)

1. **Install:** click the button above, open your Home Assistant, add the repository if prompted and download DwellDeck. Refresh the browser.
2. **Create:** go to **Settings → Dashboards → Add dashboard → DwellDeck · Original design**.
3. **Configure:** the setup screen shows which dependencies are missing, with an **Install from the Marketplace** link for each. Install those items, refresh, then choose your rooms and entities and save.

**No theme file, no configuration.yaml changes and no YAML dashboard paste on the normal install path.** Colors are included, and the dashboard URL is detected automatically. Advanced overrides remain available.

DwellDeck installs from the **Marketplace** (Settings → Marketplace), built into Home Assistant since 2026.11; on older versions it's HACS. This is a guided installation: the Marketplace handles downloads, and users approve installation and configure Browser Mod. It does not silently install integrations or change server settings.

If the button cannot open your instance, add `https://github.com/rawad-haidar/DwellDeck` in **Settings → Marketplace** as a custom repository with category **Dashboard**, then download it (Home Assistant asks for a GitHub connection for repositories added by hand). See [the short install guide](INSTALL.md) for troubleshooting.

### Required dependencies

These preserve the original dashboard’s custom-card design. The setup screen checks for them and includes these direct install links:

| Component | Install |
| --- | --- |
| Button Card | [Open in the Marketplace](https://my.home-assistant.io/redirect/hacs_repository/?owner=custom-cards&repository=button-card&category=plugin) |
| card-mod | [Open in the Marketplace](https://my.home-assistant.io/redirect/hacs_repository/?owner=thomasloven&repository=lovelace-card-mod&category=plugin) |
| Mini Graph Card | [Open in the Marketplace](https://my.home-assistant.io/redirect/hacs_repository/?owner=kalkih&repository=mini-graph-card&category=plugin) |
| Browser Mod | [Open in the Marketplace](https://my.home-assistant.io/redirect/hacs_repository/?owner=thomasloven&repository=hass-browser_mod&category=integration) |

After installing Browser Mod, follow its instructions to add its integration in **Devices & services**. Its popup service must be available. A restart may be required by that integration. History charts also require retained Recorder data.

Music Assistant and [Add-on Iframe Card](https://github.com/azuwis/ha-addon-iframe-card) are optional. The Music Assistant page shows setup instructions until you configure its app path.

### Optional theme override

The built-in colors use card-mod and do not require a separately installed theme. Existing users who already selected **Villa Midnight** can keep that setting. For a whole-interface theme, the optional `themes/dwelldeck-midnight.yaml` file is still included; use Home Assistant’s normal theme installation instructions and enter its theme name in the advanced field.

### Manual fallback

Copy `dwelldeck.js` to Home Assistant’s `www` folder, register `/local/dwelldeck.js?v=0.9.74` as a JavaScript module in dashboard Resources, and refresh. Then create the community dashboard as above. If the picker is unavailable, create a blank dashboard and paste `examples/dashboard.yaml` into its raw configuration editor.

The Marketplace registers its own resource URL. Do not manually add a second URL with different capitalization; use the directory the Marketplace actually installed.

## Configure rooms

Open **DwellDeck → Edit dashboard → Lighting rooms**. Expand a room, then select:

- **Room title**: optional replacement name.
- **Discover lights and switches from area**: automatically include those domains from a Home Assistant area.
- **Lights and switches**: explicitly selected entities, combined with the area selection.
- **Excluded entities**: remove specific devices from the room.

Click **+ Add room** for another lighting room in the same original card/popup style. Save to regenerate the dashboard. Area assignments follow the entity’s area first, then its device’s area.

For the other original cards, expand the matching entity domain and choose replacements. These selectors map the original design’s roles; they do not create areas, devices, entities or automations. Use Home Assistant Settings to manage those.

## Strategy configuration

```yaml
strategy:
  type: custom:dwelldeck-original
  title: DwellDeck
```

The visual editor writes `rooms`, `extra_rooms` and `entities` for you. All configuration is saved with the Home Assistant dashboard; no settings are stored in the browser. Do not share your configured dashboard export without removing private entity IDs and room names.

For Music Assistant, enter the app’s path from your Home Assistant sidebar URL in **Music Assistant app path**. Leave it empty for an instruction card. Do not put credentials or access tokens in this field.

## Generator

With a generator controller in Home Assistant (for example a DSE on Modbus with sensors and scripts named `gen_…`), the Energy page gets a generator section. It shows tiles for every reading (load, engine speed, output, frequency, coolant, battery, oil and fuel), the controller's buttons (Auto, Manual, Mute, To mains, Start, Stop, On load and Reset; the ones that act ask first), and a history. Its live state (stage, load, speed, output, temperature) is also on Home under Energy and climate, and opens the Energy page. The history gives running time, kWh and number of starts, a load chart, and a log of each run, worked out from the recorder with no energy meter needed.

The Generator section also detects two optional Home Assistant helpers. With `input_number.generator_diesel_litres`, **Refill diesel** adds the litres you enter to the current estimate. The display assumes 3 L/h and flags 60 L or less. With `input_number.generator_oil_run_minutes`, **Reset oil hours** starts a new 200-hour interval after an oil change. Both actions ask for confirmation. Your Home Assistant automation must update the helpers while the engine runs.

The state chip shows what the engine is doing: cranking, starting, warming up, running on or off load, cooling down after the load comes off, and stopping. DwellDeck works this out from the engine speed, frequency and load. If your controller's engine operating state is in Home Assistant (DSE GenComm page 5, offset 128, register 1408), set it as `stage` and its warming-up and cooling-down states are used instead. DSE's status code (register 786, `sensor.gen_status_code`) gives pre-start, cranking and stopping straight from the controller; set `status_codes` if your model numbers them differently. To set it by hand:

```yaml
strategy:
  type: custom:dwelldeck-original
  generator:
    name: DSE 6110 MKIII
    mode: sensor.gen_control_mode      # DSE control mode: 0 Stop, 1 Auto, 2 Manual, …
    power: sensor.gen_total_power      # optional: the controller's output power (DSE 1536); an inverter-side generator_power sensor fills older history
    mains: sensor.gen_mains_voltage    # optional: only the controller's own mains reading
    home: false                        # optional: keep the live state off the Home page
    graph_interval: 5                  # optional: the history graph's point every 1, 2, 5, 10, 15, 30 or 60 minutes
    history_interval: 60               # optional: history lines under each run every 10, 15, 20, 30, 60 or 120 minutes
    stage: sensor.gen_engine_state     # optional: DSE engine operating state (0 stopped … 4 cooling down)
    status: sensor.gen_status_code     # optional: DSE status code, register 786 (9 pre-start, 5 cranking, 7 running, 11 stopping)
    warmup: 180                        # seconds shown as "Warming up" after a start (no stage sensor)
    cooldown: 300                      # seconds shown as "Cooling down" after the load comes off
    scripts: {auto: script.gen_auto_mode, start: script.gen_start, stop: script.gen_stop_mode}
```

## Limited users

In **Edit dashboard → Limited users**, DwellDeck lists your non-administrator users. Tick the tabs each one can see. Each ticked tab is a dropdown of its own cards, grouped under their headings: tick the cards they can see (everything else on that tab is left out), then open a ticked card to leave some of its lights or devices out. Tick no card for the whole tab. Rooms picked for the Rooms tab are the only rooms built for them, so Home and Lights list only those too. A picked tab brings along the sub-pages it opens (Weather from Home, say), except the Device directory, and the camera and security-sensor pages unless Security is picked.

```yaml
strategy:
  type: custom:dwelldeck-original
  kids:
    - user: Ali                 # Home Assistant user name, or user id
      tabs: [rooms, media]      # DwellDeck tabs they can see
      access:                   # optional, per tab: what they see there
        rooms: {area_id: [ali_room]}
        media: {entity_id: [media_player.ali_tv]}
```

On its own, this limits what DwellDeck shows; it is not a lock. Under **Protection**, press **Save protection**: DwellDeck creates an automation, “DwellDeck · Guard”, that sets back anything a limited user changes that wasn’t picked for them (boiler and pool switches, valves, other rooms’ air conditioners, curtains, locks, automations) and notifies you. A picked area gives them its lights, TVs, air conditioners and curtains. Also make their accounts non-administrators, and turn on **Admin only** for your other dashboards (Settings → Dashboards).

## Editing behavior

This is a generated dashboard. **Edit dashboard** opens the central setup editor rather than individual card layout editors. Saving regenerates the original layout. Custom per-card layout changes require editing the template source; this is intentional so bindings stay consistent across cards and popups.

Some original summaries discover additional entities from Home Assistant state domains. Device names in generated controls come from Home Assistant. The original household-specific bedroom labels have generic defaults in the public package.

## Verification and status

Version 0.8.1 includes live Home Assistant layout and editor checks. Automated tests cover the 15-view structure, central replacement, popup synchronization, area discovery, source immutability, navigation validation and strategy registration. A private round-trip comparison verifies that binding the source household’s entities reproduces every original card, template, style and action, apart from the requested dashboard title and URL prefix.

The restored Home page and central editor have been checked in Home Assistant. No device actions were invoked during validation. Full climate/media/camera control behavior and a fresh Marketplace installation remain to be tested before calling this a stable release.

## Development

Node.js 22 or newer; no npm dependencies.

```sh
npm run build
npm run check
npm test
```

Edit the sources in `src/`, never `dwelldeck.js` directly. `npm run build` bundles them into the single `dwelldeck.js` file the Marketplace installs. Each version is published as a GitHub release with `dwelldeck.js` attached, and the Marketplace installs from the newest release.

| Path | Contents |
| --- | --- |
| `src/data/*.json` | Sanitized layout template, entity slots, room templates, labels and built-in theme |
| `src/util.mjs` | Cloning, tree walking and entity-ID list rewriting |
| `src/dependencies.mjs` | Required custom cards and integrations, and their install status |
| `src/discovery.mjs` | Area, device and entity discovery from Home Assistant registries |
| `src/cards.mjs` | Room tiles, light popups, area room cards and entity sections |
| `src/views.mjs` | Rooms, lights, curtains, media, camera and climate view organisation |
| `src/detection.mjs` | Security page camera human and vehicle detection section |
| `src/theme.mjs` | Built-in colours, palettes and activity effects |
| `src/generator.mjs` | `generateOriginal`, which applies bindings to the template |
| `src/editor.mjs`, `src/strategy.mjs` | The Edit dashboard editor and the dashboard strategy |
| `src/index.mjs` | Public API; only these names stay exported from the bundle |

Golden tests in `tests/golden.test.mjs` hash the generated dashboard for many configurations. If you change output on purpose, review the change and regenerate them with `UPDATE_GOLDEN=1 npm test`. GitHub Actions checks syntax, runs the tests and fails if `dwelldeck.js` is out of date with `src/`.

## Publish and update

Upload this folder’s contents to the repository root. Keep `dwelldeck.js`, `hacs.json`, `README.md` and `LICENSE` at the root. Releases are published automatically: when the version in `package.json` changes on `main`, the Release workflow creates `v<version>` with `dwelldeck.js` attached. Include the theme folder in the repository. See `GITHUB_SETUP.md`.

Do not upload private dashboard backups, source household entity bindings, Home Assistant configuration files or unredacted screenshots. The supplied package has been checked separately for those files.

For manual updates, replace the JavaScript, update its resource URL version, and refresh. Keep a backup of your strategy settings. The 0.1 room-grid card is not used by this edition; replace its dashboard configuration with the strategy example.

MIT licensed. See `LICENSE`.


### Keeping 30 days of detection snapshots

Each detection saves a dated snapshot in `media/dwelldeck/snapshots/<camera>/`. To delete snapshots older than 30 days every night, add this to `configuration.yaml`, restart Home Assistant, then press **Update detection snapshots** in the dashboard editor:

```yaml
shell_command:
  dwelldeck_snapshot_cleanup: "find /media/dwelldeck/snapshots -mindepth 2 -type f -name '*.jpg' -mmin +43200 -delete"
```
