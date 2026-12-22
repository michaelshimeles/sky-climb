# Interface credits

| What | Where | From | Licence |
|---|---|---|---|
| Sky Climb Poster (Black, Light) | `public/fonts/sky-climb-poster-*.woff2` | Londrina Solid by Marcelo Magalhães, [google/fonts](https://github.com/google/fonts/tree/main/ofl/londrinasolid). Changed here: Latin subset, digits set to equal widths, renamed because "Londrina Solid" is a reserved font name | SIL Open Font License 1.1, `public/fonts/OFL-Londrina.txt` |
| Alegreya Sans (Medium, Bold) | `public/fonts/alegreya-sans-*.woff2` | Alegreya Sans by Juan Pablo del Peral (Huerta Tipográfica), [google/fonts](https://github.com/google/fonts/tree/main/ofl/alegreyasans). Changed here: Latin subset | SIL Open Font License 1.1, `public/fonts/OFL-AlegreyaSans.txt` |
| Title lettering | `src/ui/art.ts` | Outlines of Londrina Solid Black, with the lower line stretched into steps | SIL Open Font License 1.1 applies to the font; the drawing is made for this game |
| Courier, kite, bow, raincoat, tower, town, paper grain | `src/ui/art.ts`, `src/ui/ui.css` | Drawn for this game as SVG | Original |

To make the font files again, subset the two families with fontTools to Basic Latin, Latin-1, Latin Extended-A and common punctuation, keep
`kern mark liga tnum lnum`, and rename the Londrina files.
