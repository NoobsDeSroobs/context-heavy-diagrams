// What the diff page adds to the HTML export's style (htmlPageStyle.ts): the legend and notices of
// the compare window, its changes list, and the selected change on the drawing. Each status sets
// --cmp (compareHtml.ts). Written with String.raw so nothing in it is an escape.
export const COMPARE_STYLE = String.raw`
body { display: flex; flex-direction: column; }
header .brush { display: inline-block; width: 14px; height: 14px; border-radius: 50%; }
.legend, .level, .churn { display: flex; flex-wrap: wrap; gap: 4px 16px; align-items: center; padding: 8px 14px; border-bottom: 1px solid var(--line); font-size: 13px; }
.legend { background: var(--panel); }
.legend .item { display: inline-flex; align-items: center; gap: 6px; }
.key { width: 14px; height: 14px; border-radius: 3px; background: var(--cmp); }
.key.cmp-row-removed { background: transparent; border: 2px dashed var(--cmp); }
.key.dimmed { background: var(--text); opacity: .25; }
.level { border-bottom: 2px solid #f97316; background: color-mix(in srgb, #f97316 18%, transparent); }
.churn { background: color-mix(in srgb, #facc15 16%, transparent); }
.churn.matched { background: color-mix(in srgb, #2da44e 14%, transparent); }
main { flex: 1; display: grid; grid-template-columns: 1fr 320px; }
.no-list main { grid-template-columns: 1fr; }
.no-list aside.list { display: none; }
aside.list { border-left: 1px solid var(--line); padding: 0; font-size: 12px; }
.list-head { display: flex; gap: 4px; align-items: center; padding: 8px 10px 4px; }
.list-head > div { flex: 1; display: flex; flex-direction: column; }
.progress { display: flex; flex-direction: column; gap: 3px; padding: 2px 10px 8px; color: var(--muted); }
.progress progress { width: 100%; height: 6px; }
.empty { padding: 10px; color: var(--muted); }
.rows, .row ul { margin: 0; padding: 0; list-style: none; }
.row { border-top: 1px solid var(--line); }
.row .line { display: flex; gap: 6px; align-items: flex-start; padding: 6px 10px; }
.row input { margin-top: 3px; }
.target { flex: 1; display: flex; flex-direction: column; gap: 2px; min-width: 0; padding: 0; border: 0; background: none; color: var(--text); font: inherit; text-align: left; cursor: pointer; }
.target .head { display: flex; gap: 6px; align-items: center; }
.dot { flex: 0 0 auto; width: 10px; height: 10px; border-radius: 50%; background: var(--cmp); }
.what { flex: 0 0 auto; color: var(--muted); font-size: 10px; letter-spacing: .03em; text-transform: uppercase; }
.security { flex: 0 0 auto; padding: 0 5px; border-radius: 3px; background: #e5484d; color: #fff; font-size: 10px; text-transform: uppercase; }
.target .label { overflow: hidden; font-weight: 600; text-overflow: ellipsis; white-space: nowrap; }
.lines { display: flex; flex-direction: column; color: var(--muted); overflow-wrap: anywhere; }
.colour { display: inline-block; width: 10px; height: 10px; margin-right: 3px; border: 1px solid var(--text); border-radius: 2px; vertical-align: -1px; }
li.current { background: color-mix(in srgb, var(--cmp) 18%, transparent); box-shadow: inset 3px 0 0 var(--cmp); }
.row.reviewed .label, .row.reviewed .lines { opacity: .5; text-decoration: line-through; }
.row details { padding: 0 10px 6px 30px; color: var(--muted); }
.row summary { display: list-item; font-size: inherit; letter-spacing: normal; text-transform: none; padding: 0; }
.row details li { padding: 1px 4px; border-radius: 3px; }
.row details li.current { box-shadow: none; }
.row details .target { color: var(--muted); font-size: 11px; }
#stage [data-id] { cursor: pointer; }
#stage.no-brush .chd-cmp-brush { display: none; }
#stage .chd-cmp.current > .chd-cmp-outline { stroke-width: 9; }
#stage .chd-edge.current > path:not(.chd-pulse):not(.chd-hit):not(.chd-cmp-glow) { stroke-width: 8; filter: drop-shadow(0 0 6px var(--cmp)); }
#stage .chd-edge-label.current > rect { stroke: var(--cmp); stroke-width: 3; }
#tip p { margin: 4px 0 0; }
#tip { max-width: 320px; overflow-wrap: anywhere; }
@media (max-width: 860px) { main, .no-list main { grid-template-columns: 1fr; grid-template-rows: 1fr auto; } aside.list { border-left: 0; border-top: 1px solid var(--line); max-height: 40vh; } }
`
