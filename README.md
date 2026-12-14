# Popcorn Picker Integration for Home Assistant

This custom integration provides information about current in-theater movies (currently only from **NOS Cinemas**) and their Rotten Tomatoes ratings in your Home Assistant dashboard. The integration creates entities for each movie, which can then be displayed in your Lovelace dashboard using custom cards.

---

## Installation

### HACS (recommended)
1. In HACS, open the menu (⋮) → **Custom repositories**.
2. Add `https://github.com/Xkynar/popcorn-picker` with type **Integration**.
3. Install **Popcorn Picker** and restart Home Assistant.

### Manual
1. Copy `custom_components/popcorn_picker` into your Home Assistant `custom_components` directory.
2. Restart Home Assistant.

Requires Home Assistant 2025.2 or newer.

---

## Configuration

Go to **Settings → Devices & services → Add integration** and pick **Popcorn Picker**. There is nothing to fill in.

This creates a **NOS Cinemas** device with one sensor per movie currently in theaters. The sensor's state is the Rotten Tomatoes critics score, and its attributes hold the movie details (title, dates, genre, poster, synopsis, scores, …). Data is refreshed once a day; movies that leave theaters are removed automatically.

### Troubleshooting

If movies or ratings look wrong, open the integration in **Devices & services**, choose **Download diagnostics** from its menu, and attach the file to an issue. It lists every movie, its rating, and the last error from the cinema catalog.

### Upgrading from 1.x

Version 2.0 renames the integration's domain from `popcorn-picker` to `popcorn_picker` (Home Assistant doesn't allow hyphens in domains). After updating:

1. Remove the old **Popcorn Picker** entry from **Devices & services** (and delete `custom_components/popcorn-picker` if you installed manually).
2. Restart Home Assistant and add the integration again.

Sensor entity IDs now start with `sensor.nos_cinemas_`. The dashboard example below filters by device, so it keeps working.

---

## Displaying the Data in Lovelace

To display the movie data in your Lovelace dashboard, you can use custom cards like **Auto Entities** and **Flex Table Card**. Below is an example configuration:

### Step 1: Install Required Custom Cards
This integration recommends the following custom cards:
1. **[Auto Entities](https://github.com/thomasloven/lovelace-auto-entities)**
2. **[Flex Table Card](https://github.com/custom-cards/flex-table-card)**

Install them via **HACS (Home Assistant Community Store)** or [see this guide](https://github.com/thomasloven/hass-config/wiki/Lovelace-Plugins).

### Step 2: Add the Lovelace Card
Add the following to your Lovelace dashboard to display the movie table:

```yaml
type: custom:auto-entities
filter:
  include:
    - device: NOS Cinemas
sort:
  method: state
  numeric: true
  reverse: true
card:
  type: custom:flex-table-card
  title: NOS Cinemas
  clickable: true
  columns:
    - name: Poster
      data: portraitimage
      modify: "'<img src=\"' + x + '\"style=\"width: 50px\">'"
    - name: Title
      data: title
    - name: Critics
      data: criticsscore
    - name: Audience
      data: audiencescore
    - name: Genre
      data: genre
    - name: Dates
      data: releasedate,enddate
      multi_delimiter: " - "
  css:
    table+: >-
      padding: 10px 0; border-collapse: collapse; background-color: #1e1e1e;
      color: #e0e0e0; width: 100%;
    thead th: >-
      text-align: left; font-weight: bold; padding: 8px; border-bottom: 2px
      solid #444; color: #ffffff;
    tbody tr:nth-child(even): "background-color: rgba(50, 50, 50, 0.8);"
    tbody tr:nth-child(odd): "background-color: rgba(40, 40, 40, 0.8);"
    td: >-
      padding: 12px; text-align: left; border-bottom: 1px solid #333; color:
      #cccccc; white-space: nowrap;  # Prevent text wrapping
    th: "padding: 12px; text-align: left; font-size: 1.1rem; white-space: nowrap;"
    th:nth-child(1): "width: 20%;"
    th:nth-child(2): "width: 25%;"
    th:nth-child(3): "width: 10%;"
    th:nth-child(4): "width: 10%;"
    th:nth-child(5): "width: 15%;"
    th:nth-child(6): "width: 10%;"
    th:nth-child(7): "width: 10%;"
    td:first-child: "font-weight: bold; color: #ffffff;"
    td:last-child: "text-align: right;"
grid_options:
  rows: auto
  columns: full
```

---

## Development

```bash
python3.13 -m venv .venv && . .venv/bin/activate
pip install -r requirements.test.txt
pytest            # tests + coverage
ruff check . && ruff format --check .
```

---

### Releasing

1. Bump `version` in `custom_components/popcorn_picker/manifest.json`.
2. Optionally add release notes as `.github/release-notes/vX.Y.Z.md` (otherwise they are generated from the merged PRs).
3. Run the **Release** workflow from the Actions tab with the version number. It creates the tag and the GitHub release that HACS picks up.

---

## Support
For support, please open an issue or visit the [Home Assistant Community Forum](https://community.home-assistant.io/).

---

## License
This integration is released under the **MIT License**. See the [LICENSE](LICENSE) file for details.

---

Enjoy your **Popcorn Picker** dashboard! 🍿