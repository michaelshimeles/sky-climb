# Sound credits

## Narrator

Written for this game. Spoken by [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M) v1.0 (Apache License 2.0), running locally through
[kokoro-onnx](https://github.com/thewh1teagle/kokoro-onnx) 0.6.1 (MIT). The voice is a mix of two of the model's stock voices,
`bm_george` (60%) and `bm_fable` (40%). No real person was recorded or imitated.

Text: `src/audio/lines.json`. Script: `tools/audio/make-voice.py`. Recordings: `public/audio/voice`.

## Music and wind

Written for this game and computed in the browser while it runs (`src/audio/songs.ts`, `instruments.ts`, `wind.ts`). No samples.

## Effects

`public/audio/fx.bin` is built by `tools/audio/make-fx.py` from the recordings below and from synthesised parts. All sources are
[CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/), so credit is not required, but gladly given.

| Source | Author | Taken from | Used for |
|---|---|---|---|
| Impact Sounds | [Kenney](https://kenney.nl/assets/impact-sounds) | [kenney-impact-sounds-for-godot](https://github.com/Boyquotes/kenney-impact-sounds-for-godot), a repackaging that keeps the CC0 licence file | steps, landings, hands, interface |
| 50 RPG sound effects | [Kenney](https://kenney.nl) | [OpenGameArt](https://opengameart.org/content/50-rpg-sound-effects), uploaded by the author | shoes, cloth, leather, creaks, interface |
| Fantozzi's Footsteps (Grass/Sand & Stone) | Fantozzi, submitted by qubodup | [OpenGameArt](https://opengameart.org/content/fantozzis-footsteps-grasssand-stone) | steps on stone, dirt, grass, snow |

Breath, bed springs, the crystal ring, the low thump of a hard landing and the string notes of the interface are synthesised in the same script.
