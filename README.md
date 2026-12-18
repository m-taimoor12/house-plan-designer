# 🏠 Naksha: House Plan Designer

Design a floor plan for your Pakistani plot (3 marla to 2 kanal) right in the browser: draw rooms, doors and windows, drop in furniture, plan several floors, and get a rough construction cost in rupees.

**[Live demo](https://m-taimoor12.github.io/house-plan-designer/)**

![Naksha screenshot](docs/screenshot.png)

## Features

- **Plot sizes people actually use:** 3, 5, 7 and 10 marla, 1 and 2 kanal, or a custom size. Areas are shown in sq ft, marla/kanal (225 or 272.25 sq ft marla) and m².
- **6 ready-made templates:** 3 marla house, 5 marla double storey, 10 marla house, 1 kanal house with servant quarter, 2-bed apartment, shop with office.
- **Canvas editor with drawing tools:** room, wall, door, window, text label and measuring tape, with select, move, corner resize, rotate, duplicate, bring to front and delete.
- **Smart snapping:** grid snap (3", 6" or 1 ft), room edges stick to nearby walls, and doors and windows lock onto the nearest wall and swing into the room you click in. Hold `Alt` to turn snapping off.
- **Moving a room carries its furniture with it.**
- **36 furniture symbols** drawn as vectors, including local ones like a charpai, floor seating (gaddi), prayer mat, Indian WC, geyser, motorbike and water tank. The library is searchable.
- **Multiple floors:** ground, first, second, roof. The floor below shows as a dashed guide so walls line up. You can add, duplicate, rename and delete floors.
- **Construction cost estimate in PKR:** grey structure and finishing rates (economy, standard, premium or your own), totals in lakh/crore, cost per floor, ground coverage %, and rough material quantities (bricks, cement bags, steel, sand, crush).
- **Room schedule:** every room with its size and area.
- **Undo/redo** (120 steps), autosave, and a **My plans** library in localStorage.
- **Export:** PNG image of all floors, a print / PDF sheet (plans, room schedule and estimate), and a `.json` plan file you can import again.
- **Works on phones:** pinch to zoom, drag to pan, and a bottom-sheet panel.
- **Accessible:** keyboard shortcuts, labelled controls, focus styles, and a "Quick add room" form plus an object list so you can edit without a mouse.
- **Dark and light themes.**

## Keyboard shortcuts

| Key | Action |
| --- | --- |
| `V` `H` | Select, pan (or hold `Space`) |
| `R` `W` `D` `N` `T` `M` | Room, wall, door, window, text, measure |
| `Shift+R` / `F` | Rotate / flip door hinge |
| Arrow keys | Nudge 6" (`Shift` = 5 ft) |
| `Ctrl+D` / `Delete` | Duplicate / delete |
| `Ctrl+Z` / `Ctrl+Y` | Undo / redo |
| `Ctrl+S` | Save to My plans |
| `+` `-` `0` | Zoom in, out, fit |

## Tech stack

- HTML5 Canvas 2D: custom renderer, hit testing, snapping and pinch zoom
- Vanilla JavaScript ES modules, no framework and no build step
- CSS custom properties for theming, `<dialog>` modals, print stylesheet
- localStorage for autosave and saved plans
- GitHub Pages hosting

## Run locally

```bash
git clone https://github.com/m-taimoor12/house-plan-designer.git
cd house-plan-designer
python -m http.server 8000
# open http://localhost:8000
```

ES modules need to be served over HTTP, so opening `index.html` straight from disk won't work.

## Project structure

```
house-plan-designer/
├── index.html          # layout, toolbar, panels, dialogs
├── css/styles.css      # theme, responsive layout, print sheet
├── js/
│   ├── app.js          # editor state, pointer and keyboard input, panels, export
│   ├── model.js        # plan data, room types, plot presets, unit formatting
│   ├── render.js       # canvas renderer (rooms, walls, openings, labels, dimensions)
│   ├── geometry.js     # hit testing, handles, wall and edge snapping
│   ├── furniture.js    # vector furniture symbols
│   ├── templates.js    # ready-made house layouts
│   ├── estimate.js     # area summary, PKR cost and material estimate
│   └── storage.js      # localStorage helpers
└── docs/screenshot.png
```

## Disclaimer

Naksha is for sketching ideas. Its plans are not structural drawings, and the cost figures come from rough thumb rules. Get your design checked by an architect and approved by your housing authority before you build.

## License

[MIT](LICENSE) © 2026 Muhammad Taimoor
