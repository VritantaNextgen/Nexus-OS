# NEXUS-CS lesson contract

Every skill node in `curriculum_graph.json` gets one interactive **How it works** lesson: an illustrated paper-craft scene that shows the real mechanism moving, step by step, with a hands-on control and a **Break it** switch that shows what fails and why.

`site/lessons/_example.js` (`dsa.hashing`) is the reference. Match its structure, quality and finish.

## Files
- `site/lessons/kit.js`: drawing helpers and the player. **Do not edit.** If you need more, write a local helper inside your own file.
- `site/lessons/<domain>.js`: your file. One `NX.register({...})` per skill node of your domain, ids exactly as in the curriculum.
- `site/lessons/harness.html` and `tools/check_lessons.py`: the test bench (see QA).

## Shape of a lesson
```js
NX.register({
  id: 'os.sync',                       // a skill node id from curriculum_graph.json
  title: 'How a mutex keeps two threads from colliding',   // says what you'll understand, <= 60 chars
  hook: 'A one-lane bridge with a single key...',          // the imaginative picture, 1-2 sentences
  steps: [ { t: 'Step title', x: '2-3 plain sentences.' }, ... ],   // 4 to 6 steps that build up
  brk: { label: 'remove the lock', x: '2-3 sentences: what fails, and why that is the real-world bug.' },
  mount(ctx) {                         // called once; build state + controls here
    // ctx.input / ctx.button / ctx.slider add controls under the stage
    return {
      render() { /* draw the picture for ctx.step, ctx.broken, ctx.w; call ctx.setH(h) then ctx.draw(svgMarkup); ctx.say(liveCaption) */ },
      onStep(i) {},     // optional: start a tween when a step opens
      onBreak(b) {},    // optional
      destroy() {},     // optional
    };
  },
});
```

## ctx
| member | what it is |
|---|---|
| `ctx.w` | stage width in **real pixels**. Draw in pixel coordinates (the SVG viewBox is `0 0 w h`). |
| `ctx.setH(h)` | set the stage height in pixels (call in render, before `draw`). |
| `ctx.draw(markup)` | replace the stage SVG content with your markup string. |
| `ctx.step`, `ctx.broken` | current step (0-based) and whether Break it is on. |
| `ctx.color` | the domain colour (hex). Use it for the star of the picture. |
| `ctx.say(text)` | live caption under the stage. Use concrete values: "P2 waits 7 ms", "bucket 6, 2 comparisons". |
| `ctx.input(label, placeholder, fn, {button})`, `ctx.button(label, fn, {primary, pressed})`, `ctx.slider(label, min, max, value, fn, {step, fmt})` | controls (44px targets, already styled). |
| `ctx.tween(ms, t => ...)` | animate 0→1, returns a promise; instant under reduced motion; cancelled on step change. |
| `ctx.wait(ms)`, `ctx.go(i)`, `ctx.next()`, `ctx.redraw()`, `ctx.reduced` | helpers. |

## Drawing helpers (return SVG strings)
`NX.sheet(x,y,w,h,{fill,stroke,r,dash,shadow,op})`, `NX.box(x,y,w,h,text,{fill,size,font})`, `NX.label(x,y,text,{size,weight,anchor,fill,font:'d'|'t'|'m',halo})`, `NX.para(x,y,text,chars,o)`, `NX.arrow(x1,y1,x2,y2,{color,width,dash,curve,head})`, `NX.token(x,y,label,{r,fill,size})`, `NX.bubble(x,y,w,text,{px,py})`, `NX.crane(x,y,{scale,flip})` (the mascot), `NX.cloud(x,y,k)`, `NX.zone(x,y,w,h,label,{color,fill})`, `NX.crack(x,y,s)`, `NX.tick(x,y,s)`, plus `NX.mix`, `NX.onCol`, `NX.wrap`, `NX.rng(seed)`, `NX.clamp`, `NX.lerp`, `NX.ease`, `NX.esc`, `NX.PALETTE`.

Colours: always theme variables so dark mode works: `var(--ink)`, `var(--sheet)`, `var(--tint)`, `var(--line)`, `var(--mute)`, `var(--shade)`, `var(--red)`, `var(--good)`, `var(--kraft)`, `var(--cloud)`, `var(--sun)`, plus `ctx.color` and `NX.PALETTE` for distinct items. Text on a hex fill uses `NX.onCol(hex)`.

## What makes a lesson great (this is the bar)
1. **The picture IS the mechanism.** Draw the real moving parts as recognisable things: frames on a stack, packets with headers, rows flowing through operators, a page table translating an address. A reader should understand by watching, then read the narration to confirm.
2. **One imaginative metaphor, kept honest.** The hook sets a picture (cloakroom hooks, a one-lane bridge, nested envelopes). Weave it into the drawing, but keep real names, numbers and units on screen so nothing is lost in translation.
3. **Steps build.** Each step adds one idea to the same scene, so the picture grows rather than resets.
4. **Hands on.** At least one control changes the picture meaningfully (add a key, change a quantum, send a packet, drag a slider). Captions report concrete results live.
5. **Break it teaches a real failure.** Tie it to one of the node's misconceptions in the curriculum. The broken picture must visibly fail (pile-up, collision, wrong answer, leak, crack) and the caption says exactly what went wrong.
6. **Accurate at senior-engineer level.** Compute numbers in code, never hand-wave them. No invented statistics.
7. **Words:** narration is plain and short (2-3 sentences per step), written in your own words, sentence case, no jargon without explanation, no emoji, no exclamation marks.

## Layout rules (the audit enforces some of these)
- Must work from a **358px** stage (phone) to **1068px** (laptop). Branch on `ctx.w` with the shared threshold: a wide layout when `ctx.w >= NX.WIDE` (980) and a narrow one below it (usually vertical). The narrow layout must read well from 358px up to 979px, because the skill room gives the stage about 750px on a laptop beside its side panel. `tools/check_lessons.py` audits 1100, 1012, 780, 560 and 390 px viewports. Stage heights roughly 220-640px; no huge empty areas.
- Text **>= 13px** at real size, never overlapping other text, never leaving the stage. Long labels: shorten or wrap with `NX.wrap`.
- No external anything: no images, fonts, fetch, storage, globals (keep state inside `mount`), timers that run forever. Animations only through `ctx.tween`.
- Must never throw; a lesson that errors shows a "snag" caption.
- Keep each lesson's code tight (about 80-160 lines). Your whole file ideally under 90 KB.
- Brand neutral: no universities, exam boards, certification bodies, real people or company logos.

## QA (required before you report done)
1. `python3 tools/check_lessons.py <domain>` must end with `PROBLEMS: 0` (console errors and audit warnings both count). Add `--only <id>` while iterating.
2. **Look** at the screenshots in `.shots/lessons/<domain>/` with your image-reading tool: at least step 1, the last step and the `_break` shot for every lesson, at both 1100 and 390. Fix cramped, empty, confusing or ugly frames. The audit cannot judge whether a picture teaches; you must.
3. Run once with `--dark` and look at a few dark shots.
