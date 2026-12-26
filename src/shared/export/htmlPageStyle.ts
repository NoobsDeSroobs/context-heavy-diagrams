// The style of the HTML export's page. The page's own colours follow the theme the drawing was made
// in; the drawing carries its own colours. Written with String.raw so nothing in it is an escape.
export const PAGE_STYLE = String.raw`
:root { --bg:#fff; --panel:#f6f6f8; --text:#1b1b1f; --muted:#6b6b76; --line:#d9d9e0; --hit:#2f6fed; --link:#1a56c4; }
:root[data-theme="dark"] { --bg:#1b1b1f; --panel:#25252b; --text:#f2f2f5; --muted:#a0a0ad; --line:#3a3a44; --hit:#7aa2ff; --link:#a9c8ff; }
* { box-sizing: border-box; }
html, body { height: 100%; margin: 0; }
body { background: var(--bg); color: var(--text); font: 14px/1.45 system-ui, -apple-system, "Segoe UI", sans-serif; display: grid; grid-template-rows: auto 1fr auto; }
header { display: flex; gap: 12px; align-items: center; padding: 8px 14px; border-bottom: 1px solid var(--line); }
header .crumbs { font-weight: 600; flex: 1; }
header input[type=search] { background: var(--panel); color: var(--text); border: 1px solid var(--line); border-radius: 6px; padding: 5px 9px; width: 190px; }
.tool { background: var(--panel); color: var(--text); border: 1px solid var(--line); border-radius: 6px; padding: 5px 10px; cursor: pointer; display: inline-flex; gap: 6px; align-items: center; font: inherit; }
.tool:has(input:disabled) { opacity: .5; cursor: default; }
main { display: grid; grid-template-columns: 190px 1fr 320px; min-height: 0; }
main.no-left { grid-template-columns: 1fr 320px; }
aside { background: var(--panel); overflow: auto; padding: 12px 14px; }
aside.left { border-right: 1px solid var(--line); }
aside.right { border-left: 1px solid var(--line); }
aside h2 { margin: 0 0 4px; font-size: 17px; }
aside h3 { margin: 0 0 4px; font-size: 11px; letter-spacing: .06em; text-transform: uppercase; color: var(--muted); }
.muted { color: var(--muted); }
.kind { margin: 0 0 8px; color: var(--muted); text-transform: capitalize; }
#stage { overflow: hidden; touch-action: none; cursor: grab; min-height: 0; }
#stage.panning { cursor: grabbing; }
#stage svg { width: 100%; height: 100%; display: block; }
#stage [data-q] { cursor: pointer; }
#stage .dim { opacity: .18; }
#stage .chd-body.hl-on > * { stroke: var(--hl); stroke-width: 3; }
#stage .chd-edge.hl-one > path:not(.chd-pulse) { stroke: var(--hl); stroke-width: 3; }
#stage .selected > .chd-body > * { stroke: var(--hit); stroke-width: 3; }
#stage .chd-edge.selected > path:not(.chd-pulse) { stroke: var(--hit); stroke-width: 3; }
#stage .chd-edge:hover > path:not(.chd-pulse):not(.chd-hit) { stroke: var(--hit); }
#stage .chd-hit { pointer-events: stroke; }
#stage .chd-edge-label.selected > rect { stroke: var(--hit); stroke-width: 2; }
#stage .chd-crossing-gate { display: none; }
#stage.gates .chd-crossing-gate { display: inline; }
#stage .chd-pulse { display: none; }
@keyframes chd-flow { to { stroke-dashoffset: calc(var(--period) * -1px); } }
@media (prefers-reduced-motion: no-preference) {
  #stage.anim .chd-flow { stroke-dasharray: var(--flow-dash); animation: chd-flow var(--dur) linear infinite var(--dir, normal); }
  #stage.anim .chd-pulse { display: inline; animation: chd-flow var(--dur) linear infinite var(--dir, normal); }
}
details { margin: 0 0 6px; }
summary { display: flex; align-items: center; gap: 6px; cursor: pointer; font-size: 11px; letter-spacing: .06em; text-transform: uppercase; color: var(--muted); padding: 4px 0; }
summary input { margin: 0; }
label.hl, label.set { display: flex; align-items: center; gap: 6px; padding: 2px 0; cursor: pointer; }
.sets { margin-bottom: 14px; }
#stage .off { display: none !important; }
.swatch { display: inline-block; width: 11px; height: 11px; border-radius: 3px; border: 1px solid rgba(128,128,128,.5); }
.chips { display: flex; flex-wrap: wrap; gap: 6px; margin: 4px 0 10px; }
.chip { display: inline-flex; align-items: center; gap: 5px; border: 1px solid var(--line); border-radius: 999px; padding: 1px 9px; font-size: 12px; }
.note { border-top: 1px solid var(--line); padding-top: 8px; }
.note h4 { margin: 10px 0 2px; font-size: 14px; }
.note p { margin: 6px 0; }
.note ul, .note ol { margin: 6px 0; padding-left: 20px; }
.note li { margin: 2px 0; }
.note code { background: var(--bg); border: 1px solid var(--line); border-radius: 4px; padding: 0 4px; }
.note pre { background: var(--bg); border: 1px solid var(--line); border-radius: 6px; padding: 8px; overflow: auto; }
.note pre code { border: 0; padding: 0; }
.note blockquote { margin: 6px 0; padding-left: 10px; border-left: 3px solid var(--line); color: var(--muted); }
.note table { border-collapse: collapse; }
.note th, .note td { border: 1px solid var(--line); padding: 2px 8px; }
.url { color: var(--muted); font-size: 12px; word-break: break-all; }
.go { font: inherit; color: var(--link); background: none; border: 0; padding: 0; text-align: left; text-decoration: underline; cursor: pointer; }
#stage g.linked { filter: drop-shadow(0 0 5px var(--hit)); }
#tip { position: fixed; z-index: 10; max-width: 280px; pointer-events: none; background: var(--panel); color: var(--text); border: 1px solid var(--line); border-radius: 8px; padding: 7px 10px; box-shadow: 0 4px 16px rgba(0,0,0,.25); font-size: 13px; }
#tip[hidden] { display: none; }
#tip h2 { font-size: 14px; margin: 0; }
#tip .kind { margin: 0; }
#tip .chips { margin: 6px 0 0; }
footer { padding: 5px 14px; border-top: 1px solid var(--line); color: var(--muted); font-size: 12px; display: flex; justify-content: space-between; gap: 12px; }
@media (max-width: 860px) { main, main.no-left { grid-template-columns: 1fr; grid-template-rows: 1fr auto; } aside.left { display: none; } aside.right { border-left: 0; border-top: 1px solid var(--line); max-height: 40vh; } }
`
