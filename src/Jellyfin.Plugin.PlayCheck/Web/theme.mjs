// Styles shared by the detail page strip and the dashboard. Colours come from the active Jellyfin
// theme (MUI CSS variables --jf-palette-*), with the default dark theme's values as fallback.
const css = `
.pc-root { --pc-ok: var(--jf-palette-primary-mainChannel, 0 164 220); --pc-warn: var(--jf-palette-warning-mainChannel, 255 167 38);
  --pc-error: var(--jf-palette-error-mainChannel, 198 40 40); --pc-fg: var(--jf-palette-text-primaryChannel, 255 255 255);
  color: var(--jf-palette-text-primary, #fff); }
.pc-label { font-size: .72em; font-weight: 600; letter-spacing: .12em; text-transform: uppercase; color: var(--jf-palette-text-secondary, rgba(255,255,255,.7)); }
.pc-muted { color: var(--jf-palette-text-secondary, rgba(255,255,255,.7)); }
.pc-ok { color: rgb(var(--pc-ok)); }
.pc-warn { color: rgb(var(--pc-warn)); }
.pc-error { color: rgb(var(--pc-error)); }
.pc-icon { font-size: 1.15em; }

.pc-strip { display: flex; flex-wrap: wrap; gap: 1.1em 1.8em; margin: 1.2em 0 .4em; padding: 1em 1.3em; border-radius: .5em;
  background: rgb(var(--pc-fg) / .05); transition: opacity .2s; }
.pc-strip.pc-loading { opacity: .5; }
.pc-verdict { flex: 0 0 14em; display: flex; flex-direction: column; gap: .15em; padding-right: 1.8em; border-right: 1px solid var(--jf-palette-divider, rgba(255,255,255,.12)); }
.pc-method { font-size: 1.55em; font-weight: 700; line-height: 1.3; }
.pc-summary { font-size: .87em; }
.pc-cell { flex: 1 1 9em; display: flex; flex-direction: column; gap: .35em; min-width: 9em; }
.pc-status { display: flex; align-items: center; gap: .35em; font-size: .87em; }
.pc-status.pc-warn { font-weight: 600; }
@media (max-width: 50em) {
  .pc-verdict { flex-basis: 100%; padding: 0 0 .9em; border-right: 0; border-bottom: 1px solid var(--jf-palette-divider, rgba(255,255,255,.12)); }
}
/* doubled class beats jellyfin-web's .mediaInfoItem { padding: 0 }, whichever stylesheet loads last */
.pc-pill.pc-pill { display: inline-flex; align-items: center; gap: .4em; padding: 0 .6em 0 .5em; border-radius: 1em; font-size: .87em; font-weight: 600;
  line-height: 1.6; color: rgb(var(--pc-tone)); background: rgb(var(--pc-tone) / .15); }
.pc-pill::before { content: ''; width: .45em; height: .45em; border-radius: 50%; background: currentColor; }

.pc-dashboard { display: flex; flex-direction: column; gap: 1.6em; }
.pc-head { display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: 1em; }
.pc-head h2 { margin: 0 0 .3em; font-size: 1.85em; font-weight: 600; }
.pc-head p { margin: 0; max-width: 42em; line-height: 1.5; }
.pc-legend { display: flex; gap: 1.2em; font-size: .87em; }
.pc-legend span { display: inline-flex; align-items: center; gap: .35em; }
.pc-body { display: flex; flex-wrap: wrap; gap: 1.8em; align-items: flex-start; }
.pc-matrix-wrap { overflow-x: auto; max-width: 100%; }
.pc-matrix { border-collapse: collapse; }
.pc-matrix th, .pc-matrix td { padding: 0 .6em; height: 2.55em; text-align: center; white-space: nowrap; }
.pc-matrix th:first-child, .pc-matrix td:first-child { text-align: left; padding-left: .3em; min-width: 10em; }
.pc-matrix tbody tr:not(.pc-group) td { border-bottom: 1px solid rgb(var(--pc-fg) / .06); }
.pc-matrix .pc-group td { height: 2.7em; vertical-align: bottom; padding-bottom: .5em; }
.pc-matrix .pc-sel { background: rgb(var(--pc-ok) / .08); }
.pc-matrix thead th { padding: .9em .6em .8em; vertical-align: bottom; border-bottom: 1px solid rgb(var(--pc-fg) / .14); cursor: pointer; min-width: 8.5em; }
.pc-matrix thead th.pc-sel { border-radius: .4em .4em 0 0; }
.pc-client { display: flex; flex-direction: column; align-items: center; gap: .2em; font-weight: 400; }
.pc-client .material-icons { font-size: 1.5em; color: var(--jf-palette-text-secondary, rgba(255,255,255,.7)); }
.pc-client b { font-weight: 600; font-size: .95em; }
.pc-client small { font-size: .8em; }
.pc-sub { font-size: .8em; margin-left: .5em; }
.pc-burn { display: inline-flex; align-items: center; gap: .25em; font-size: .8em; font-weight: 600; }
.pc-panel { flex: 1 1 20em; max-width: 26em; display: flex; flex-direction: column; gap: 1.4em; padding: 1.4em 1.5em; border-radius: .5em;
  background: var(--jf-palette-background-paper, #202020); }
.pc-panel h3 { margin: 0; display: flex; align-items: center; gap: .5em; font-size: 1.3em; font-weight: 600; }
.pc-panel dl { margin: .7em 0 0; display: flex; flex-direction: column; gap: .7em; }
.pc-panel dd { margin: .1em 0 0; font-size: .87em; }
.pc-link { display: inline-flex; align-items: center; gap: .4em; background: none; border: 0; padding: 0; font: inherit; font-weight: 500; cursor: pointer; }
.pc-panel pre { max-height: 24em; overflow: auto; font-size: .75em; margin: 0; }
`;

export function ensureStyles() {
    if (document.getElementById('playcheck-styles')) return;
    const style = document.createElement('style');
    style.id = 'playcheck-styles';
    style.textContent = css;
    document.head.appendChild(style);
}

/** A Material icon the way jellyfin-web renders them (class name = icon name). */
export function icon(name, tone) {
    const span = document.createElement('span');
    span.className = `material-icons pc-icon ${name}${tone ? ' pc-' + tone : ''}`;
    span.setAttribute('aria-hidden', 'true');
    return span;
}

/** Small DOM helper: el('div', { class: 'x' }, child, 'text'). */
export function el(tag, attrs = {}, ...children) {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
        if (v === undefined || v === null || v === false) continue;
        if (k === 'class') node.className = v;
        else if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
        else node.setAttribute(k, v);
    }
    for (const c of children.flat()) {
        if (c === null || c === undefined || c === false) continue;
        node.append(c instanceof Node ? c : String(c));
    }
    return node;
}
