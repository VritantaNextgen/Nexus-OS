# NEXUS-CS Paper World: Style Bible

The portal looks like a hand-cut paper diorama: floating paper islands in a paper sky, with study sheets taped to a kraft workbench. Warm and storybook-soft, never cute at the expense of clarity.

## Paper rules
- **Every shape is a cut sheet.** Flat fill, a thin white cut edge (1.4px at 50% opacity), and a shadow plane on the right half (black at 18%). Light always comes from the upper left.
- **Shadows are hard offsets, not blurs.** Sheets cast `5px 6px 0` in the shade colour. Cards never get soft drop shadows.
- **Texture is fibre grain.** Use a fractal-noise overlay at about 11% alpha, warm brown. It goes on sheets and the desk only, never on text.
- **Tape, folds and punch holes are the only ornaments.** Tape strips sit on sheets that hold important info. A folded corner marks a detail card. A punch hole marks a skill tag.
- **Motion is ambient and slow.** Clouds and paper cranes drift. The Gantt strips unroll when the clock runs. All motion is off under reduced-motion.

## Colour
| Role | Light | Dark (night sky) |
|---|---|---|
| Sky top / horizon | #7cc3df / #d5f1f1 | #111a33 / #2c3866 |
| Kraft desk | #e4d3b2 | #1d1b19 |
| Sheet | #fffdf8 | #2a2d3a |
| Ink | #2b2420 | #f2ede4 |
| Island rock (kraft / shadow) | #c9a46c / #a6814c | #7d6141 / #5e4830 |
| Clouds | #ffffff | #9aa5cf |
| Sun (moon at night) | #ffcd57 | #f2e9cc |
| Origami red (stamps, cranes, flags) | #c8202f | #ff6b78 |

### Domain papers
| Domain | Colour | Landmark |
|---|---|---|
| Programming | #e07a5f terracotta | Arena (Heap & Pointer Arena) |
| Algorithms | #f0b43c marigold | Forge with chimney and anvil |
| Databases | #3a9e98 teal | Two-tower castle with keyhole gate |
| Operating systems | #5a7ec8 cornflower | Clock tower |
| Networks | #8e6cc2 violet | Radio mast with signal arcs |
| Security | #c94b5f raspberry | Fortress with shield |
| Software & web | #e88cb0 rose | Server blocks joined by pipes, CI loop |
| Automation | #a8794c caramel | Workshop with meshing gears |

Island tops use the domain colour lightened 30%. The rim uses it darkened 22%. Landmarks use the full colour.

## Type
- Display: **Fredoka 600**, fallback Trebuchet MS.
- Text: **Nunito 400/700/800**, fallback system UI.
- Pencil notes (aha moments only): **Caveat 600**, 23–27px.
- Code and telemetry ids: system monospace.

## Game language
- Practice earns **folds**: two folds make one mastery level (Seen, Practised, Proficient, Mastered).
- Islands **grow a tree** for each practised skill. Mastered skills get blossoms.
- Mock exams are **boss gates** with scalloped stamp badges, I to VII.
- Simulations live in the **workshop**.

## OpenArt prompt tokens (for optional raster art)
- Shared positive: `layered cut paper diorama, papercraft, handmade construction paper, soft studio light from upper left, visible paper fibre texture, crisp cut edges with thin white rim, subtle hard drop shadows, isometric three-quarter view, storybook warmth, clean background`
- Shared negative: `photo, 3d render, plastic, glossy, neon, cyberpunk, text, letters, watermark, logo, people, faces, gradient mesh, blur`
- Keep one seed per asset family so a set matches. Banners are 16:9. Icons and badges are 1:1 on a transparent or flat sky background.
