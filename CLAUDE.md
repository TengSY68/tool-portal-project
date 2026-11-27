# CLAUDE.md

## Tech Stack

- Plain HTML, CSS, and JavaScript only.
- No frameworks and no build step: files must open and work directly in a browser.

## Project Structure

- `index.html` — the portal home page, with one card per tool.
- `tools/` — one HTML page per tool (currently `shortest-path.html`).
- `css/styles.css` — shared styles, including both themes' colours.
- `js/theme.js` — light/dark toggle, shared by every page.
- `js/dijkstra.js` — shortest path logic (no drawing).
- `js/shortest-path.js` — canvas drawing and interaction for that tool.

Update this section whenever the layout changes.

## Key Requirements

1. Every page must be responsive and work on desktop, tablet, and phone.
2. Users can toggle between a light and a dark theme. The default is the light theme.
3. Text must stay easy to read, with good contrast, in both the light and the dark theme.

## Rules for Claude

- Explain technical terms in plain language.
- Ask before making big changes (new files or folders, restructuring, adding dependencies).
- Ask rather than guess when something is unclear.
