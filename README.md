# SP Color Studio

Pick any colour, convert HEX, RGB and HSL, generate five-colour palettes, build gradients, check WCAG contrast and simulate colour blindness — free in your browser.

**Live site:** https://spiamahmed69.github.io/sp-color-studio/

Project 13 of the **SP Siam Ahmed Projects** collection (30 independent websites).

## Features

- **Colour picker** — colour input plus HEX, RGB and HSL fields that stay in sync, with correct conversion maths.
- **Palette generator** — monochromatic, analogous, complementary, triadic and split-complementary palettes from real HSL hue arithmetic. Click any swatch to copy its HEX.
- **Gradient builder** — 2–3 colours and an angle, live preview, copy the `linear-gradient` CSS.
- **Contrast checker** — WCAG contrast ratio with the official relative-luminance formula, ratio to two decimals, AA / AAA pass or fail for normal and large text.
- **Colour blindness simulator** — protanopia, deuteranopia and tritanopia views using standard matrices (Machado et al. 2009), labelled as approximations.
- **Saved palettes** — save named palettes in local storage, load, delete, export/import as JSON.

## How it works

Everything runs locally in the browser. No account, no upload, no server. Colour maths lives in `js/modules/color.js` (pure functions, no DOM); `js/app.js` wires it to the page.

## Tech

HTML5 + CSS3 + Vanilla JavaScript (ES6+). No frameworks, no build step, no external dependencies.

## Developer

Developed by **SP Siam Ahmed** — Full Stack Web Developer, CEO Nlith Agency.
Project by Nlith Agency — https://nlith-agency.netlify.app/
