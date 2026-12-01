# Fridge Status Card

A Home Assistant Lovelace card that puts all your fridges in one place. Each fridge gets a row with a drawing whose door swings open when the door sensor trips, its freezer and fridge temperatures with − / + buttons, express freeze, power draw and any filter that needs replacing. It suits connected fridges such as LG ThinQ, but any door sensor, number or sensor entities will do.

| All closed | Door open | Narrow column |
| --- | --- | --- |
| ![Fridges](images/fridges.png) | ![Door open](images/fridges-door-open.png) | ![Narrow](images/fridges-narrow.png) |

## Features

- **Door at a glance.** The drawing's door opens and the row turns orange while the door is open, with how long it's been open. The header shows how many doors are open.
- **Temperatures with steppers.** Freezer and fridge tiles show the current value. If the entities are `number` entities (as LG ThinQ exposes its set temperatures), − and + change them within the entity's own min, max and step. Turn the buttons off with `controls: false`.
- **Express freeze.** An Express chip shows and toggles the express freeze switch.
- **Filters due.** An amber chip appears when a filter sensor reports `replace` (or a similar state, or a percentage at or below `filter_low`). Several due filters share one chip ("2 filters due"); hover or tap it for which ones. Express and filter chips stay on one line.
- **Power.** Add a smart plug's power sensor and the row shows the fridge's draw.
- **Tap for detail.** The drawing opens the door sensor, the temperatures open their entities, and the filter chip opens the filter that's due.
- **GUI editor** with add and remove buttons for each fridge.

## Installation

### HACS (custom repository)

1. In HACS, open the menu and choose **Custom repositories**.
2. Add `https://github.com/mycrouch/fridge-status-card` with the type **Dashboard**.
3. Install **Fridge Status Card** and reload your browser.

### Manual

Copy `fridge-status-card.js` to `/config/www/` and add it as a dashboard resource (`/local/fridge-status-card.js`, type **JavaScript module**).

## Configuration

```yaml
type: custom:fridge-status-card
title: Fridges
controls: true            # show − / + on the temperature tiles
filter_low: 5             # %, for filter sensors that report remaining life
fridges:
  - name: Kitchen
    door: binary_sensor.kitchen_fridge_door
    freezer: number.kitchen_fridge_freezer_temperature
    fridge: number.kitchen_fridge_fridge_temperature
    express: switch.kitchen_fridge_express_mode
    power: sensor.kitchen_fridge_power_point_power
    filters:
      - sensor.kitchen_fridge_water_filter
      - sensor.kitchen_fridge_fresh_air_filter
  - name: Garage
    door: binary_sensor.garage_fridge_door
    freezer: number.garage_fridge_freezer_temperature
    fridge: number.garage_fridge_fridge_temperature
```

Every key in a fridge is optional apart from having something to show; leave out what your fridge doesn't have and that part of the row disappears.

## Related projects

| Project | What it is |
| --- | --- |
| [water-tank-card](https://github.com/mycrouch/water-tank-card) | Connected rainwater tanks with litres, level trend, rain and soil moisture |
| [house-energy-card](https://github.com/mycrouch/house-energy-card) | Isometric house view of solar, grid and home power, plus day graph and solar panel cards |
| [weather-overview-card](https://github.com/mycrouch/weather-overview-card) | Weather station overview with forecast range bars |
| [alarm-mode-card](https://github.com/mycrouch/alarm-mode-card) | Alarm panel card with your own icons and labels per mode |

## Licence

MIT © Jason Crouch
