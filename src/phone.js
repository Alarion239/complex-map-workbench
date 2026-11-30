'use strict';
// The phone layout (notes/ui-redesign-2/phone/DESIGN.md, build notes in notes/ui-redesign-2/build/phone.md).
//
// Below 768 px (and on a landscape phone: coarse pointer, at most 500 px tall, below 1024 px wide) the page is one
// screen without page scroll: the view switch and More in the header, one plane with the other as a live inset (tap
// it to swap), the chain bar (Numbers, the cards, +, F, Deformation) and the tool row (Undo, Select, Point, Disc,
// Polygon, More). Everything else opens in one bottom sheet: the Editor (the Inspector with Parameters), More tools
// (with the region formula and the shapes), Display, and More (sound, theme, language, examples, export, help).
// While the Editor, More tools or Display is open, X and Y sit side by side above it.
//
// The phone moves some of the app's own elements into its sheets (the Inspector's host, the region sections, the
// Deformation toggle) and puts them back when the window grows past the phone layout: their listeners stay theirs.
// The app hands over a small API (app.js, Phone.init at the end of init()). Nothing here runs at 768 px and up.
const Phone = (() => {
  let A = null;
  let on = false, land = false;
  let big = 'L';                       // the large plane in X → Y; the other one is the inset
  // "Both": X above Y, each its own half, rather than the large plane and the inset; remembered
  const BOTH_KEY = 'cmw-ph-both' + (new URLSearchParams(location.search).get('ns') || '');
  let both = (() => { try { return localStorage.getItem(BOTH_KEY) === '1'; } catch (e) { return false; } })();
  let kind = null, full = false;       // the open sheet and its height
  let nums = false;                    // the Editor opened by Numbers: Parameters only (review design-12)
  let anim = 0;                        // the sheet's opening or closing timer
  const homes = [];                    // [el, placeholder] of the moved elements
  const els = {};
  let opener = null;   // the control the Display sheet opened from, which gets the focus back
  const SPLIT = new Set(['edit', 'tools', 'display']);   // the non-modal sheets: X | Y above them
  const MQP = '(max-width: 767px)';
  const MQL = '(orientation: landscape) and (max-height: 500px) and (max-width: 1023px) and (pointer: coarse)';
  const DUR = 220;
  const reduced = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } };
  const rootEl = document.documentElement;

  // ---------------- moving the app's elements ----------------
  function park(el, parent, before) {
    if (!el || homes.some((x) => x[0] === el)) { if (el && parent) parent.insertBefore(el, before || null); return; }
    const ph = el.parentNode ? document.createComment('phone') : null;   // (a phone-only element has no home)
    if (ph) el.parentNode.insertBefore(ph, el);
    homes.push([el, ph]);
    parent.insertBefore(el, before || null);
  }
  function unparkAll() {
    for (const [el, ph] of homes.splice(0)) { if (!ph) el.remove(); else if (ph.parentNode) { ph.parentNode.insertBefore(el, ph); ph.remove(); } }
  }

  // ---------------- the build (once) ----------------
  function build() {
    if (els.sheet) return;
    const I = A.icons;
    // the sheet: a head (title, the grabber, close) and one body per kind
    els.scrim = h('div', { class: 'ph-scrim ph-only', hidden: true, onclick: () => close() });
    els.title = h('span', { class: 'ph-st' });
    els.snap = h('button', { class: 'ph-pill ph-snap', type: 'button', 'aria-pressed': 'true', onclick: () => { $('snapBtn').click(); syncSnap(); } },
      h('span', { class: 'ph-ic', html: I.snap }), h('span', null, $t('Snap')));
    els.grab = h('button', { class: 'ph-grab', type: 'button', 'aria-label': $t('Resize the sheet') });
    els.close = h('button', { class: 'ph-x', type: 'button', 'aria-label': $t('Close'), html: I.close, onclick: () => close() });
    els.mark = h('span', { class: 'ph-mark', 'aria-hidden': 'true' });
    // Undo in every sheet's head, beside ×, where the sheet covers the tool row's Undo (its long press
    // offers Redo, as the tool row's does)
    els.sundo = h('button', { class: 'ph-hundo', type: 'button', 'aria-label': $t('Undo'), html: I.undo });
    undoKey(els.sundo);
    const head = h('div', { class: 'ph-sh' }, els.grab, els.mark, els.title, h('span', { class: 'grow' }), els.snap, els.sundo, els.close);
    els.body = {};
    for (const k of ['edit', 'tools', 'display', 'more', 'chain']) els.body[k] = h('div', { class: 'ph-sb', 'data-k': k, hidden: true });
    els.sheet = h('div', { class: 'ph-sheet ph-only', role: 'dialog', 'aria-modal': 'false', hidden: true }, head, ...Object.values(els.body));
    document.body.append(els.scrim, els.sheet);
    grabber(head);
    // the Editor: the Inspector's host comes in when the phone layout starts
    // More tools: the tiles, then the region formula and the shapes (moved in)
    // (D6) three tabs: Draw, Construct, Shapes with its count; the sheet reopens on the last one
    els.tabs = h('div', { class: 'ph-tabs', role: 'tablist', 'aria-label': $t('More tools') }, ...TOOL_TABS.map((t) => h('button', { type: 'button', role: 'tab', 'data-tab': t, onclick: () => setTab(t) })));
    els.tiles = h('div', { class: 'ph-tiles', role: 'tabpanel', 'data-tab': 'draw', 'aria-label': $t('Drawing tools') });
    els.ctiles = h('div', { class: 'ph-tiles', role: 'tabpanel', 'data-tab': 'construct', 'aria-label': $t('Construct') });
    els.shapesPane = h('div', { class: 'ph-tabpane', role: 'tabpanel', 'data-tab': 'shapes', 'aria-label': $t('Shapes') });
    els.body.tools.append(els.tabs, els.tiles, els.ctiles, els.shapesPane);
    // Display: this view's options and the unit circle, then (in the X → Y view) the regions' display, lent from
    // page.html's #regionsHome (not a section of the region tools)
    els.viewOpts = h('div', { class: 'ph-vopts' });
    // the Phase style, on the sheet's first row: its name shows as soon as the sheet opens, one tap opens its menu.
    // (in the flat Phase view the styles' own row of glyphs comes first and is one tap, so this row shows only in the
    // Landscape, where it says where the styles live; the sheet has no "This view" title)
    els.style = h('button', { class: 'ph-style', type: 'button', hidden: true, 'aria-haspopup': 'menu', 'aria-expanded': 'false', onclick: (e) => A.styleMenu(e.currentTarget, paintStyle) },
      h('span', { class: 'ph-ic', 'aria-hidden': 'true' }), h('span', { class: 'ph-rl' }), h('span', { class: 'ph-chev', 'aria-hidden': 'true', html: A.icons.chevR }));
    els.body.display.append(els.viewOpts);
    els.dispTip = tip(INFO, $t('Tip: Display changes the plane you opened it from; open it from the other plane for that plane\'s own options.'));
    els.editTip = tip(INFO, $t('Tip: Show alone pictures one step by itself in X and Y; a step\'s ⋯ menu has Replace with the inverse and Bypass this step.'));
    // the chain sheet's first row: Numbers
    els.nums = h('button', { class: 'ph-nums ph-only', type: 'button', onclick: () => open('edit', { params: true }) });
    // the chain bar is one row: ‹, the plane the deformation is at (the step whose plane it
    // is; a tap opens that step's sheet), ›, and "3 steps ▾", which opens the chain as a sheet (Numbers, the whole map,
    // z and the steps as rows, Add function); Deformation stays at the row's end. ‹ › glide the deformation from one
    // step's plane to the next (A.glide: never blocking, faster on quick presses, turning round with no jump); their
    // first touch compiles its programs, so the first glide does not wait for them
    const warm = () => A.prestart();
    els.cprev = h('button', { class: 'ph-cstep ph-cprev', type: 'button', 'aria-label': $t('Previous step'), html: I.chevL, onclick: () => A.glide(-1), onpointerdown: warm, onfocus: warm });
    els.cnext = h('button', { class: 'ph-cstep ph-cnext', type: 'button', 'aria-label': $t('Next step'), html: I.chevR, onclick: () => A.glide(1), onpointerdown: warm, onfocus: warm });
    els.cchip = h('button', { class: 'ph-cchip', type: 'button', onclick: () => { if (chainK == null) open('chain'); else A.cardClick(chainK); } },
      h('span', { class: 'ph-cf' }), h('span', { class: 'ph-cn' }));
    els.csteps = h('button', { class: 'ph-csteps', type: 'button', 'aria-haspopup': 'dialog', onclick: () => open('chain') }, h('span', { class: 'ph-cc' }), h('span', { class: 'ph-chev', 'aria-hidden': 'true', html: I.chevD }));
    els.crow = h('div', { class: 'ph-crow ph-only' }, els.cprev, els.cchip, els.cnext, els.csteps);
    els.body.chain.addEventListener('pointerdown', chainDrag);
    // the context bar: above the tool row, only while something is selected or under way (D3)
    els.ctx = h('div', { class: 'ph-ctx ph-only', role: 'region', 'aria-live': 'polite', hidden: true });
    document.body.append(els.ctx);
    // a message (a toast, with its Undo) takes that row for as long as it shows; the planes give it up when no finger is down
    const th = $('toastHost');
    if (th) new MutationObserver(() => barLayout()).observe(th, { childList: true });
    // the plane's view stack rides up above the context bar and a message, and a message eases to its place over the plane,
    // each with a transition on `bottom`: the labels and the plane's note keep off them where they stop, so one full placement follows
    // the move (liftSettled asks where there is no transition)
    document.addEventListener('transitionend', (e) => { const el = /** @type {Element} */ (e.target); if (e.propertyName === 'bottom' && el.matches && el.matches('.viewstack, #toastHost')) A.relabel(); }, true);
    document.addEventListener('pointerdown', () => { fingers++; }, true);
    for (const evn of ['pointerup', 'pointercancel']) document.addEventListener(evn, () => { if (fingers > 0 && --fingers === 0) barLayout(); }, true);
    // the tool row: Undo first (its long-press offers Redo)
    els.undo = h('button', { class: 'ph-undo tool ph-only', type: 'button', 'aria-label': $t('Undo'), html: `${I.undo}<span>${$t('Undo')}</span>` });
    undoKey(els.undo);
    // each plane: the keys the phone adds to the plane's view stack (Both, Display options), and the inset's swap cover
    for (const side of ['L', 'R']) {
      const plot = $(side === 'L' ? 'plotL' : 'plotR'), pane = $(side === 'L' ? 'paneL' : 'paneR');
      if (!plot || !pane) continue;   // (Y's pane is not in the page: no keys for it)
      const stack = plot.querySelector(':scope > .viewstack');
      const bt = h('button', { class: 'vbtn ph-only ph-both-key', type: 'button', 'aria-pressed': String(both), 'aria-label': $t('Both'), html: BOTH_ICON, onclick: () => toggleBoth() });
      const dsp = h('button', { class: 'vbtn ph-only ph-dsp', type: 'button', 'aria-label': $t('Display options'), html: I.sliders, onclick: () => { opener = dsp; open('display', { side }); } });
      stack.prepend(bt);
      stack.append(dsp);
      els['both' + side] = bt;
      const sw = h('button', { class: 'ph-swap ph-only', type: 'button', onclick: () => swap() },
        h('span', { class: 'ph-tag', html: side === 'L' ? '<i>X</i>' : '<i>Y</i>' }), h('span', { class: 'ph-swic', html: SWAP }));
      pane.append(sw);
      els['swap' + side] = sw;
    }
    // the tool row's More key and the header's More open sheets on a phone
    $('toolMore').addEventListener('click', (e) => { if (!on) return; e.preventDefault(); e.stopPropagation(); open('tools'); }, true);
    $('hdrMoreBtn').addEventListener('click', (e) => { if (!on) return; e.preventDefault(); e.stopPropagation(); open('more'); }, true);
    // a card, the region card or the F tile opens the Editor (the app has selected it already)
    $('pipeline').addEventListener('click', (e) => {
      if (!on) return;
      const t = /** @type {HTMLElement} */ (e.target);
      if (t.closest('.acts, .conn-add, .add-card, button.icon-btn')) return;
      if (t.closest('.card, .ftile')) open('edit');
    });
    // the tool row follows the tool: a tool from More tools lights the More key with its icon and name
    new MutationObserver(() => syncTools()).observe($('tools'), { subtree: true, attributes: true, attributeFilter: ['class'] });
    { const sum = document.querySelector('#toolMore > summary'), rc = $('railCount');
      if (sum) { els.badge = h('span', { class: 'ph-badge', 'aria-hidden': 'true', hidden: true }); sum.append(els.badge); }
      if (rc) new MutationObserver(() => { if (els.tabs) setTab(toolTab); syncBadge(); }).observe(rc, { childList: true, characterData: true, subtree: true });
      syncBadge(); }
    if ($('constructTools')) new MutationObserver(() => syncTools()).observe($('constructTools'), { subtree: true, attributes: true, attributeFilter: ['class'] });
    new MutationObserver(() => { els.undo.disabled = els.sundo.disabled = /** @type {HTMLButtonElement} */ ($('undoBtn')).disabled; }).observe($('undoBtn'), { attributes: true, attributeFilter: ['disabled'] });
    els.undo.disabled = els.sundo.disabled = /** @type {HTMLButtonElement} */ ($('undoBtn')).disabled;
    // the views: the inset only in X → Y; the plane chips and the Sphere keys follow
    const panes = $('panes');
    new MutationObserver(() => { if (on) syncPanes(); }).observe(panes, { attributes: true, attributeFilter: ['class'] });
    for (const id of ['leftTabs', 'rightTabs']) if ($(id)) new MutationObserver(() => { if (on) syncPanes(); }).observe($(id), { subtree: true, attributes: true, attributeFilter: ['class'] });
    // (the room a landscape plane leaves its keys: as the plane changes size, and as the bar and a message come and go, which lift them)
    try {
      const ro = new ResizeObserver(keysRoom);
      for (const id of ['plotL', 'plotR']) { const p = $(id); if (p) ro.observe(p); }
      const mo = new MutationObserver(keysRoom);
      mo.observe(rootEl, { attributes: true, attributeFilter: ['class'] });
      mo.observe(els.ctx, { attributes: true, attributeFilter: ['class', 'hidden'] });
    } catch (e) { /* no ResizeObserver: the keys keep the column */ }
    if (Params.on) { Params.on('change', syncNums); Params.on('structure', syncNums); }
    window.addEventListener('keydown', (e) => { if (on && kind && e.key === 'Escape' && !document.querySelector('#popHost .pop, .modal-bg')) { close(); } });
    kbInit();
  }
  const BOTH_ICON = '<svg viewBox="0 0 18 18" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="3" y="2.5" width="12" height="5.5" rx="1"/><rect x="3" y="10" width="12" height="5.5" rx="1"/></svg>';
  const GRID = '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.4"><rect x="2" y="2" width="5" height="5" rx="1"/><rect x="9" y="2" width="5" height="5" rx="1"/><rect x="2" y="9" width="5" height="5" rx="1"/><rect x="9" y="9" width="5" height="5" rx="1"/></svg>';
  const TEX = '<svg viewBox="0 0 20 16" width="18" height="16" aria-hidden="true" fill="currentColor"><text x="0" y="11" font-family="STIX Two Text, Times New Roman, serif" font-size="10">T</text><text x="5.6" y="14" font-family="STIX Two Text, Times New Roman, serif" font-size="10">E</text><text x="11.4" y="11" font-family="STIX Two Text, Times New Roman, serif" font-size="10">X</text></svg>';
  const TOUR = '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"><circle cx="8" cy="8" r="6"/><path d="M6.6 5.4v5.2L10.6 8z" fill="currentColor"/></svg>';
  const OPEN = '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"><path d="M2.5 4.5v8h11v-6H8L6.5 4.5z"/></svg>';
  const HOLD = '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"><circle cx="8" cy="8" r="2" fill="currentColor" stroke="none"/><path d="M8 2.5a5.5 5.5 0 1 1-5.5 5.5" /></svg>';
  const INFO = '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="8" cy="8" r="6.2"/><path d="M8 7.3v3.7"/><circle cx="8" cy="5" r=".5" fill="currentColor"/></svg>';
  // a tip taught where people look: a line with its small icon, at the end of a sheet's content (never on the plane)
  const tip = (icon, text) => h('p', { class: 'ph-tip' }, h('span', { class: 'ph-tip-ic', 'aria-hidden': 'true', html: icon }), h('span', null, text));
  const SWAP = '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="M3 5.5h9.5M10 3l2.5 2.5L10 8M13 10.5H3.5M6 8l-2.5 2.5L6 13"/></svg>';

  // ---------------- mode ----------------
  function sync() {
    // (a landscape phone is landscape whatever its width: a 568 to 767 px wide one takes the landscape layout, as the portrait one gives a 360 px height
    // only 184 px for the plane and a sheet that shows only its head)
    const l = matchMedia(MQL).matches, p = !l && matchMedia(MQP).matches;
    const want = p || l;
    if (want === on && l === land) return;
    // (a rotation: the panes are synced first, so a landscape layout's side-by-side panes get their inset back in
    // portrait)
    if (want && !on) enter(l); else if (!want && on) leave(); else { const keepIt = keepSheet(); land = l; rootEl.classList.toggle('ph-land', l); close(true); syncPanes(); A.resize(); reconcile(); keepIt(); }
  }
  // a rotation (portrait <-> landscape) relays the sheet out: the same sheet opens again in the new layout,
  // at the same scroll, and the field that had the focus gets it back with its caret (the Editor's fields are rebuilt
  // by the reopening: the field in the same place among the sheet's fields)
  function keepSheet() {
    const k = kind;
    if (!k) return () => {};
    const o = k === 'edit' && nums ? { params: true } : k === 'display' ? { side: els.dispSide || big } : {};
    const body = els.body[k], top = body ? body.scrollTop : 0;
    const FIELDS = 'input:not([type="hidden"]), textarea, select';
    const fe = /** @type {HTMLInputElement | null} */ (document.activeElement);
    const fIn = fe && fe !== document.body && els.sheet.contains(fe) && fe.matches(FIELDS) ? fe : null;
    const at = fIn ? [...els.sheet.querySelectorAll(FIELDS)].indexOf(fIn) : -1;
    let caret = null;
    try { caret = fIn && fIn.selectionStart != null ? [fIn.selectionStart, fIn.selectionEnd] : null; } catch (e) { caret = null; }
    return () => {
      open(k, o);
      const back = () => {
        if (kind !== k) return;
        const b = els.body[k];
        if (b) b.scrollTop = top;
        if (!fIn) return;
        const f = fIn.isConnected && els.sheet.contains(fIn) ? fIn : at >= 0 ? els.sheet.querySelectorAll(FIELDS)[at] : null;
        if (!f) return;
        try { f.focus({ preventScroll: true }); if (caret && f.setSelectionRange) f.setSelectionRange(caret[0], caret[1]); } catch (e) { /* */ }
        try { f.scrollIntoView({ block: 'nearest' }); } catch (e) { /* */ }
      };
      if (reduced()) back(); else setTimeout(back, DUR + 40);
    };
  }
  function enter(l) {
    on = true; land = l;
    build();
    rootEl.classList.add('ph');
    rootEl.classList.toggle('ph-land', l);
    // the Inspector's host goes into the Editor, the region sections into More tools and Display; the Deformation
    // toggle closes the chain bar; Numbers opens it
    park($('propsPanel'), els.body.edit);
    els.body.edit.append(els.editTip);
    park($('secShapes'), els.shapesPane);
    park($('secFormula'), els.shapesPane);
    const wrap = document.querySelector('.pipe-wrap');
    park(els.crow, wrap, $('pipeline'));
    park(els.nums, els.body.chain);
    park($('pipeline'), els.body.chain);
    park(els.undo, $('secDraw'), $('secDraw').firstChild);
    for (const id of ['secFormula', 'secShapes']) { const d = /** @type {HTMLDetailsElement} */ ($(id)); if (d) d.open = true; }
    A.showPanels(true);
    syncPanes(); syncTools(); syncNums(); syncSnap();
    chainSeen = ''; chain();
    A.resize();
    reconcile();   // (the inset shows its plane's own view, the desktop's or the saved one, at its size)
    // (the context bar and a message may still stand from before a desktop's layout, which leave() took the root's classes for them
    // from: they are derived again from the bar and the message host as they are)
    barLayout();
  }
  function leave() {
    close(true);
    // (the desktop gets each plane's large view back; no view is drawn small while merged or held)
    for (const side of ['L', 'R']) if (keep[side]) grow(side);
    on = false;
    rootEl.classList.remove('ph', 'ph-land', 'ph-split', 'ph-full', 'ph-toast-on', 'ph-ctx-on', 'ph-ctx-tall');
    $('panes').classList.remove('ph-big-R', 'ph-one');
    unparkAll();
    A.showPanels(false);
    A.resize();
  }

  // ---------------- the planes ----------------
  // (one plane, X's, in the steps view and the classic view alike: Y's pane is not drawn, so it has no inset and no Both key)
  function merged() { return 'L'; }
  function syncPanes() {
    const p = $('panes'), mg = merged();
    const b = mg || big;
    p.classList.toggle('ph-big-R', b === 'R');
    p.classList.toggle('ph-one', !!mg);
    const split = twoUp();
    p.classList.toggle('ph-both', both && !land && !mg);
    for (const side of ['L', 'R']) { const bb = els['both' + side]; if (!bb) continue; bb.hidden = land || !!mg; bb.setAttribute('aria-pressed', String(both)); }
    for (const side of ['L', 'R']) { const pn = $(side === 'L' ? 'paneL' : 'paneR'); if (pn) pn.classList.toggle('ph-inset', !mg && !split && side !== b); }
    for (const side of ['L', 'R']) {
      if (!els['swap' + side]) continue;
      const other = side === 'L' ? 'Y' : 'X';
      els['swap' + side].setAttribute('aria-label', $t('Show {x} large', { x: side === 'L' ? 'X' : 'Y' }));
      els['swap' + side].title = '';
      void other;
    }
  }
  // The inset swaps with the large plane, and each plane keeps its own view (build/phone-swap.md). A plane's
  // own view is its large view: the saved state and the desktop get that one (largeView). The inset draws it smaller,
  // the same region (its centre and its units per pane width) at the inset's size; the plane that comes back large
  // shows exactly what it showed before. Nothing is fitted (fitting the new inset would, for an unbounded region, frame
  // the part in its own window plus a margin, so every round trip would multiply the scale). A plane the app fits
  // itself (X's at a focused step) is fitted by the resize as before.
  // keep[side], while side is drawn as the inset: {v: its large view, set: the view the inset was given, r: v.s / set.s}.
  // Only the inset's view is ever small: while a merged view (Phase, Landscape, the Deformation) shows, or while the app
  // parks, swaps or saves the views (hold), every plane holds its large view.
  const keep = { L: null, R: null };
  let held = false;
  const sameView = (a, b) => !!a && !!b && a.cx === b.cx && a.cy === b.cy && a.s === b.s;
  // the plane that goes small: the same region at the inset's size (a: its large view, with the large pane's width)
  function shrink(side, a) {
    keep[side] = null;
    if (a.auto) return;
    const w = A.getView(side).w;
    if (!(w > 0 && a.w > 0)) return;
    const v = { cx: a.cx, cy: a.cy, s: a.s * w / a.w };
    A.setView(side, v);
    keep[side] = { v: { cx: a.cx, cy: a.cy, s: a.s }, set: v, r: a.w / w };
  }
  // the plane that comes back large: what it showed large (or, when its view changed while it was small, that view
  // at the large size)
  function grow(side) {
    const k = keep[side]; keep[side] = null;
    const c = A.getView(side, true);   // (a running Fit lands first: swap-8)
    if (!k || c.auto) return;
    A.setView(side, sameView(c, k.set) ? k.v : { cx: c.cx, cy: c.cy, s: c.s * k.r });
  }
  // a plane's large view (writeState saves it; null: the view the app holds is that one)
  function largeView(side) {
    const k = keep[side];
    if (!on || side === big || !k || merged()) return null;
    const c = A.getView(side);
    if (c.auto) return null;
    return sameView(c, k.set) ? Object.assign({}, k.v) : { cx: c.cx, cy: c.cy, s: c.s * k.r };
  }
  // the plane that is not the large one is drawn small only as the inset (X -> Y, no sheet, portrait); side by side
  // (an open sheet, a landscape phone) it shows its large view, like the large plane. A merged view (Phase,
  // Landscape, the Deformation) holds other views: nothing changes until it ends.
  function reconcile() {
    if (!on || held || merged()) return;
    const ins = big === 'L' ? 'R' : 'L';
    const small = !twoUp();
    if (small && !keep[ins]) shrink(ins, Object.assign(A.getView(ins, true), { w: A.getView(big).w }));
    else if (!small && keep[ins]) grow(ins);
  }
  // the app is about to park, replace or save the views (a view switch, the Deformation, a focus, an example, the
  // tour): the inset gets its large view back now, and is drawn small again once the current task ends
  function hold() {
    if (!on || held) return;
    held = true;
    for (const side of ['L', 'R']) if (keep[side]) grow(side);
    // (the layout first: the panes' classes and sizes may still be those of a merged view)
    queueMicrotask(() => { held = false; if (!on) return; syncPanes(); A.resize(); reconcile(); });
  }
  // X's window at its large size while X is the inset: the app's meshing window, so a swap does not move it and Y's
  // auto fit frames the same region in the inset and large (swap-7); null: X's pane box is that window
  function largeBox() {
    const v = largeView('L');
    if (!v) return null;
    const p = A.getView(big), hw = p.w / 2 / v.s, hh = p.h / 2 / v.s;
    return hw > 0 && hh > 0 ? { x0: v.cx - hw, x1: v.cx + hw, y0: v.cy - hh, y1: v.cy + hh } : null;
  }
  // two planes in sight: a landscape phone, an open sheet, or Both
  const twoUp = () => land || rootEl.classList.contains('ph-split') || (both && !merged());
  function toggleBoth() {
    both = !both;
    try { localStorage.setItem(BOTH_KEY, both ? '1' : '0'); } catch (e) { /* */ }
    syncPanes();
    A.resize();
    reconcile();
    A.sound('swap');
  }
  function swap(quiet) {
    if (merged() || both || rootEl.classList.contains('ph-split')) return;
    const now = big === 'L' ? 'R' : 'L';
    big = now;
    syncPanes();
    A.resize();
    grow(now);
    reconcile();
    if (quiet !== true) A.sound('swap');
  }
  // the large plane after a reload (the language switch) or a tour: a swap without its sound; while merged or held
  // no plane is drawn small, so only the layout changes (swap-6)
  function setBig(side) {
    if (!on || (side !== 'L' && side !== 'R') || side === big) return;
    if (merged() || held) { big = side; syncPanes(); A.resize(); return; }
    swap(true);
  }

  // ---------------- the plane's keys ----------------
  // A landscape plane's keys (Sphere and Display in the right column, Fit view at the foot) stand in the room the plane leaves them
  // above the context bar: its height less the keys' lift (--ph-lift). The column stands 60 px above that foot, over Fit view, and is
  // 96 px tall (two 44 px keys and the 8 px between): under KEYS_COL px it would run up past the plane's top, and Sphere stands left of
  // Display instead, one key high (data-keys="side"). Under KEYS_LOW px, 60 px and one key, the three stand in one row ("row"). Under the
  // tall construction bar, Fit view stands left of Display and the column comes down beside it ("low"), or they stand in the row.
  // phone.css places them
  const KEYS_COL = 156, KEYS_LOW = 104;
  // The stack's buttons stand in the DOM in the order they read on the screen, top to bottom and then left to right, in the arrangement they are
  // in, so Tab and a screen reader's swipe walk them as the eye does: Tilt (the Stack's, on top or beside Display), Sphere, Display and Fit view
  // in the column; Fit view first in the one row, and Sphere above the row of Fit view, Tilt and Display under the tall bar. The laptop's stack
  // has Fit view and Sphere in its second group, in that order, and gets them back when the page leaves the phone layout
  const KEYS_READ = { row: ['vb-fit', 'ph-tilt', 'vb-sph', 'ph-dsp'], low: ['vb-sph', 'vb-fit', 'ph-tilt', 'ph-dsp'], side: ['ph-tilt', 'vb-sph', 'ph-dsp', 'vb-fit'], grid: ['vb-sph', 'ph-tilt', 'ph-dsp', 'vb-fit'], column: ['ph-tilt', 'vb-sph', 'ph-dsp', 'vb-fit'] };
  function keysOrder(plot, k) {
    const stack = plot.querySelector(':scope > .viewstack');
    if (!stack) return;
    const key = (c) => /** @type {HTMLElement | null} */ (stack.querySelector('.' + c));
    const group = /** @type {HTMLElement | null} */ (stack.querySelector(':scope > .vgroup:last-of-type'));
    if (!on) {
      // (the laptop's: Fit view, Sphere, in the stack's second group)
      const fit = key('vb-fit'), sph = key('vb-sph');
      if (group && fit && sph && (fit.parentNode !== group || sph.parentNode !== group || fit.nextElementSibling !== sph)) group.append(fit, sph);
      return;
    }
    const grid = !k && rootEl.classList.contains('ph-land') && rootEl.classList.contains('sv-stack');
    const want = [key('ph-both-key'), ...KEYS_READ[k || (grid ? 'grid' : 'column')].map(key)].filter((e) => !!e);   // (Tilt is X's stack's, in the steps view)
    const have = [...stack.children].filter((e) => want.includes(/** @type {HTMLElement} */ (e)));
    if (have.length === want.length && have.every((e, i) => e === want[i])) return;
    const focused = document.activeElement && stack.contains(document.activeElement) ? /** @type {HTMLElement} */ (document.activeElement) : null;
    stack.append(...want);
    if (focused) focused.focus({ preventScroll: true });
  }
  // The context bar as it shows: slid in, and not out of sight under a sheet (.under); with tall, only at its tall height. It is the bar
  // phone.css gives room to (--ph-bar), and what measures where the bar stands asks for it here, so that a bar out of sight is no bar.
  // With coming, also the bar from the frame it is unhidden, before its slide adds .in: what takes room by the bar's height, not by
  // where it stands on the screen, gives it that room from the start. Off the phone (a window widened to a desktop's) there is no bar:
  // it keeps its state for when the phone comes back, but stands out of the layout
  function shownCtxBar(tall, coming) {
    const bar = els.ctx;
    return on && bar && !bar.hidden && (coming || bar.classList.contains('in')) && !bar.classList.contains('under') && (!tall || bar.classList.contains('tall')) ? bar : null;
  }
  function keysRoom() {
    const tall = !!shownCtxBar(true);
    const lift = on ? parseFloat(getComputedStyle(rootEl).getPropertyValue('--ph-lift')) || 0 : 0;
    for (const id of ['plotL', 'plotR']) {
      const p = $(id);
      if (!p) continue;
      const room = p.clientHeight - lift, k = !on || !land ? '' : room < KEYS_LOW ? 'row' : tall ? 'low' : room < KEYS_COL ? 'side' : '';
      if ((p.dataset.keys || '') !== k) { if (k) p.dataset.keys = k; else delete p.dataset.keys; }
      keysOrder(p, k);
    }
  }

  // ---------------- the context bar (D3) ----------------
  // One 56 px bar above the tool row for what is selected or under way: the selected shape (name, definition, Edit,
  // Delete, ⋯), the polygon being drawn (Last, Done, Cancel), a curve being listened along (Stop). The planes give up the
  // bar floats over the bottom of the planes, above the chain bar, and slides out from behind it: nothing moves for it. The app calls Phone.ctx from its overlay renders and
  // its selection changes; the bar is rebuilt only when what it shows changes.
  let ctxKey = '', ctxHideT = 0;
  function ctxSync() { ctx(true); }
  // The planes give a message its row only while no finger is down: a plane that shrinks under a
  // press moves the drawing the finger is on. The change waits for the lift (or 1.5 s, should a lift never come).
  let fingers = 0, layoutT = 0;
  function barLayout() {
    if (fingers > 0) { clearTimeout(layoutT); layoutT = setTimeout(() => { fingers = 0; barLayout(); }, 1500); return; }
    clearTimeout(layoutT);
    const th = $('toastHost'), c = rootEl.classList;
    const wantOn = on && !!els.ctx && !els.ctx.hidden, wantTall = wantOn && els.ctx.classList.contains('tall'), wantToast = on && !!th && !!th.firstElementChild;
    if (c.contains('ph-ctx-on') === wantOn && c.contains('ph-ctx-tall') === wantTall && c.contains('ph-toast-on') === wantToast) return;
    c.toggle('ph-ctx-on', wantOn); c.toggle('ph-ctx-tall', wantTall); c.toggle('ph-toast-on', wantToast);
    syncPanes(); A.resize(); liftSettled();
  }
  // the lift of the plane's keys has stopped when no transition of `bottom` runs two frames after the change that asked for it (the
  // context bar's slide in starts a frame later): one full placement of the labels, which is where a transition's end asks too
  function liftSettled() {
    requestAnimationFrame(() => requestAnimationFrame(() => { if (!document.getAnimations().some((a) => /** @type {CSSTransition} */ (a).transitionProperty === 'bottom')) A.relabel(); }));
  }
  function ctx(force) {
    if (!on || !els.ctx) return;
    let st = null;
    try { st = A.ctxState(); } catch (e) { st = null; }
    els.ctx.classList.toggle('under', !!kind);
    const key = st ? JSON.stringify(st) : '';
    if (key === ctxKey && !force) return;
    if (key === ctxKey && force && !!st === !els.ctx.hidden) return;
    ctxKey = key;
    const btn = (cls, label, run, extra) => h('button', Object.assign({ class: 'ph-cb ' + cls, type: 'button', onclick: (e) => run(e.currentTarget) }, extra || {}), label);
    const text = (title, sub) => h('div', { class: 'ph-ct' }, h('span', { class: 'ph-ctn' }, title), sub ? h('span', { class: 'ph-cts' }, sub) : null);
    let kids = [];
    if (st && st.kind === 'shape') {
      kids = [text(st.name, st.used ? st.def + ' · ' + $t('Used by {n}', { n: st.used }) : st.def),
        btn('prim', $t('Edit'), () => open('tools', { tab: 'shapes', edit: st.id })),
        btn('', $t('Delete'), () => A.ctxAct('delete', st.id), st.used ? { 'aria-label': $t('Delete {label} and the {n} that use it', { label: st.name, n: st.used }) } : {}),
        btn('ico', h('span', { 'aria-hidden': 'true', html: A.icons.more }), (a) => A.ctxAct('more', st.id, a), { 'aria-label': $t('More actions for {label}', { label: st.name }), 'aria-haspopup': 'menu', 'aria-expanded': 'false' })];
    } else if (st && st.kind === 'polygon') {
      kids = [text($t('Polygon'), String(st.n)),
        btn('', '⌫ ' + $t('Last'), () => A.ctxAct('last')),
        btn('prim', $t('Done'), () => A.ctxAct('done'), st.n < 3 ? { disabled: true } : {}),
        btn('', $t('Cancel'), () => A.ctxAct('cancel'))];
    } else if (st && st.kind === 'construct') {
      // (with the second row the key is just the symbol, its words in the label)
      const undo = st.seg ? btn('ico', '⌫', () => A.ctxAct('undopick'), Object.assign({ 'aria-label': $t('Undo pick') }, st.undo ? {} : { disabled: true }))
        : btn('', '⌫ ' + $t('Undo pick'), () => A.ctxAct('undopick'), st.undo ? {} : { disabled: true });
      const x = btn('ico', '×', () => A.ctxAct('xcancel'), { 'aria-label': $t('Cancel') });
      if (st.seg) {
        // (the orthogonal circle: Whole, Inside, Outside or Between, in words, on a second row)
        const sg = h('div', { class: 'ph-ctseg', role: 'radiogroup', 'aria-label': $t('Whole or inside') });
        for (const [v, lab] of [['whole', $tx('side', 'Whole')], ['in', $tx('side', 'Inside')], ['out', $tx('side', 'Outside')], ['between', $tx('side', 'Between')]].filter(([v]) => !st.segs || st.segs.includes(v))) sg.append(h('button', { type: 'button', role: 'radio', class: 'ph-cb' + (st.seg === v ? ' prim' : ''), 'aria-checked': String(st.seg === v), onclick: () => A.ctxAct('seg', v) }, lab));
        kids = [text(st.text), undo, x, sg];
      } else kids = [text(st.text), undo, x];
    } else if (st && st.kind === 'listen') {
      kids = [text($t('Listening along the curve')), btn('prim', $t('Stop'), () => A.ctxAct('stop'))];
    }
    els.ctx.replaceChildren(...kids);
    const tall = !!(st && st.kind === 'construct' && st.seg);
    // (it slides in from behind the chain bar and back; `hidden` follows the slide out)
    clearTimeout(ctxHideT);
    if (kids.length) {
      const was = !els.ctx.hidden;
      els.ctx.hidden = false;
      if (was) els.ctx.classList.add('in');
      else { els.ctx.classList.remove('in'); void els.ctx.offsetHeight; requestAnimationFrame(() => els.ctx.classList.add('in')); }
    } else {
      els.ctx.classList.remove('in');
      if (!els.ctx.hidden) ctxHideT = setTimeout(() => { els.ctx.hidden = true; barLayout(); }, 240);
    }
    els.ctx.classList.toggle('tall', tall);
    if (kids.length) { els.ctx.dataset.k = st.kind; }
    barLayout();
  }

  // ---------------- the tool row ----------------
  const ROW = ['select', 'point', 'disc', 'polygon'];
  function syncTools() {
    if (!els.undo) return;
    const onB = /** @type {HTMLElement | null} */ (document.querySelector('#tools .tool.on, #constructTools .tool.on'));
    const id = onB ? onB.dataset.tool : 'select';
    const sum = document.querySelector('#toolMore > summary');
    if (!sum) return;
    const lab = sum.querySelector('.tm-open'), ic = /** @type {HTMLElement} */ (sum.querySelector(':scope > .ic-slot'));
    if (!els.moreIc) { els.moreIc = ic.innerHTML; els.moreLab = lab.textContent; }
    const extra = onB && !ROW.includes(id);
    sum.classList.toggle('ph-lit', !!extra);
    if (extra) { ic.innerHTML = onB.querySelector('svg').outerHTML; lab.textContent = onB.dataset.phl || (onB.querySelector('span') || {}).textContent || onB.getAttribute('aria-label'); }   // (the tile's short label, '3-pt circle')
    else if (ic.dataset.ph !== 'more') { ic.innerHTML = els.moreIc; lab.textContent = els.moreLab; }
    ic.dataset.ph = extra ? id : 'more';
    if (kind === 'tools') fillTiles();
  }
  function fillTiles() {
    const tile = (b) => {
      const t = h('button', { class: 'ph-tile' + (b.classList.contains('on') ? ' on' : ''), type: 'button', 'aria-pressed': String(b.classList.contains('on')), 'data-tool': b.dataset.tool, 'aria-label': b.getAttribute('aria-label') },
        h('span', { class: 'ph-ic', html: b.querySelector('svg').outerHTML }), h('span', { class: 'ph-tl' }, b.dataset.phl || b.querySelector('span').textContent));   // (a short form, app.js)
      t.addEventListener('click', () => {
        const id = b.dataset.tool;
        b.click();
        // (the formula field is on the Shapes tab)
        if (id === 'formula') { setTab('shapes'); const f = $('formulaInput'); if (f) { f.scrollIntoView({ block: 'center' }); f.focus(); } return; }
        close();
      });
      return t;
    };
    // (a tool hidden where it does not apply, the Pick tool's tool-na, has no tile)
    const tiles = [...document.querySelectorAll('#tools .tool[data-tool]:not(.tool-na)')].map(tile);
    // (the Construct tiles on their own tab; a tile closes the sheet as the others do)
    const ct = [...document.querySelectorAll('#constructTools .tool[data-tool]')].map(tile);
    // the long press, taught where people look (never on the plane)
    ct.push(tip(HOLD, $t('Tip: hold a finger on a shape until the ring fills: its menu hides or deletes it and gives its line integral.')));
    els.tiles.replaceChildren(...tiles);
    els.ctiles.replaceChildren(...ct);
    setTab(toolTab);
  }
  // the Tools sheet's tabs (D6)
  const TOOL_TABS = ['draw', 'construct', 'shapes'];
  let toolTab = 'draw';
  const shapeCount = () => parseInt((($('railCount') || {}).textContent || '0'), 10) || 0;
  function setTab(t) {
    if (!TOOL_TABS.includes(t)) t = 'draw';
    const moved = t !== toolTab;
    toolTab = t;
    const names = { draw: $t('Draw'), construct: $t('Construct'), shapes: $t('Shapes') + ' ' + shapeCount() };
    for (const b of els.tabs.children) { const on = b.dataset.tab === t; b.textContent = names[b.dataset.tab]; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; b.classList.toggle('on', on); }
    els.tiles.hidden = t !== 'draw'; els.ctiles.hidden = t !== 'construct'; els.shapesPane.hidden = t !== 'shapes';
    if (moved) els.body.tools.scrollTop = 0;
    syncBadge();
  }
  // the More key shows how many shapes there are
  function syncBadge() {
    if (!els.badge) return;
    const n = shapeCount();
    els.badge.textContent = n ? String(n) : '';
    els.badge.hidden = !n;
  }
  // the tab a tool's tile is on (the tour opens it first)
  const tabOf = (tool) => (els.ctiles.querySelector(`[data-tool="${tool}"]`) ? 'construct' : 'draw');
  function syncSnap() { const s = $('snapBtn'); if (s && els.snap) els.snap.setAttribute('aria-pressed', s.getAttribute('aria-pressed') || 'false'); }
  // Undo: a tap undoes; a long press offers Redo
  function undoKey(b) {
    let t = 0, long = false;
    b.addEventListener('pointerdown', () => { long = false; clearTimeout(t); t = setTimeout(() => { long = true; redoMenu(b); }, 480); });
    for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(ev, () => clearTimeout(t));
    b.addEventListener('click', (e) => { if (long) { e.preventDefault(); long = false; return; } $('undoBtn').click(); });
    b.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  function redoMenu(anchor) {
    A.openMenu(anchor, [
      { label: $t('Undo'), icon: 'undo', disabled: /** @type {HTMLButtonElement} */ ($('undoBtn')).disabled, run: () => $('undoBtn').click() },
      { label: $t('Redo'), icon: 'redo', disabled: /** @type {HTMLButtonElement} */ ($('redoBtn')).disabled, run: () => $('redoBtn').click() },
    ]);
  }

  // ---------------- Numbers ----------------
  function syncNums() {
    if (!els.nums) return;
    const list = Params.list();
    const names = list.map((p) => (Params.display ? Params.display(p.name) : p.name));
    els.nums.replaceChildren(h('span', { class: 'ph-na', html: '<i>a</i> =' }),
      h('span', { class: 'ph-nn', html: names.length ? names.map((n) => `<i>${n}</i>`).join(', ') : $t('Numbers') }));
    els.nums.setAttribute('aria-label', names.length ? $t('Numbers: {list}', { list: names.join(', ') }) : $t('Numbers'));
  }

  // ---------------- the sheet ----------------
  function geometry() {
    // (less the guided tour's strip under the header, --ph-tour, while it shows)
    const H = window.innerHeight - (parseFloat(getComputedStyle(rootEl).getPropertyValue('--ph-tour')) || 0);
    // (the Edit sheet's head is a 44 px strip, and the planes give 26 px of it, so the Inspector's scroller keeps the room a tour
    // step's anchor needs. On a short phone that would leave the plane under 200 px as it is seen, too small to watch respond, so
    // there the Inspector scrolls instead. In the steps view the plane's row is the planes' and the chain bar's, and the steps strip
    // stands over its foot: the plane is seen above the strip)
    const base = Math.round(Math.max(180, Math.min(340, H * 0.36)));
    const bar = parseFloat(getComputedStyle(rootEl).getPropertyValue('--ph-chain')) || 56;
    const strip = rootEl.classList.contains('sv') && $('svStrip') ? $('svStrip').getBoundingClientRect().height : 0;
    const seen = strip ? base + bar - strip : base;
    const hp = kind === 'edit' && !nums && seen - 26 >= 200 ? base - 26 : base;
    rootEl.style.setProperty('--ph-hp', hp + 'px');
    // the sheet's height less the tool row's: how far the chain bar rides up with it
    const row = ($('secDraw') && $('secDraw').getBoundingClientRect().height) || 56;
    rootEl.style.setProperty('--ph-ride', Math.max(0, H - (56 + hp + bar) - row) + 'px');
  }
  function open(k, opt = {}) {
    if (!on) return;
    const wantNums = k === 'edit' && !!opt.params;
    if (kind === k && k === 'edit' && wantNums !== nums) { setNums(wantNums); A.renderInspector(); return; }
    if (kind === k && k === 'tools' && opt.tab) { setTab(opt.tab); return; }
    if (kind === k && !opt.params && !opt.side) { if (k !== 'edit') close(); return; }
    clearTimeout(anim);
    const was = kind;
    if (was && SPLIT.has(was) !== SPLIT.has(k)) close(true);
    if (typeof A.closePops === 'function') A.closePops();
    kind = k;
    geometry();
    for (const [n, b] of Object.entries(els.body)) b.hidden = n !== k;
    els.sheet.dataset.k = k;
    els.sheet.setAttribute('aria-modal', String(!SPLIT.has(k)));
    els.sheet.setAttribute('aria-label', TITLES()[k]);
    els.title.textContent = k === 'edit' ? '' : TITLES()[k];
    setNums(wantNums);
    els.snap.hidden = k !== 'tools';
    els.mark.hidden = k !== 'more';
    if (k === 'more') fillMore();
    if (k === 'tools') { if (opt.tab) toolTab = opt.tab; fillTiles(); syncSnap(); }
    if (k === 'display') fillDisplay(opt.side || big);
    if (k === 'chain') { chainSeen = ''; chain(); }
    // (Edit in the context bar: the selected shape's row, with its editor, comes into view)
    if (k === 'tools' && opt.edit) setTimeout(() => { const r = document.querySelector(`#shapeList .shape[data-id="${opt.edit}"]`); if (r) r.scrollIntoView({ block: 'nearest' }); }, 0);
    if (k === 'edit') A.renderInspector();
    els.sheet.hidden = false;
    els.scrim.hidden = SPLIT.has(k) || land;
    ctxSync();
    backLater();
    const split = SPLIT.has(k);
    if (was && SPLIT.has(was) === split) { after(k, opt); return; }
    // the sheet slides in by its transform alone; the planes change size once, at the end
    els.sheet.classList.add('opening');
    void els.sheet.offsetHeight;
    els.sheet.classList.remove('opening');
    els.sheet.classList.add('open');
    rootEl.classList.add('ph-sheet-on');
    if (split && !land) rootEl.classList.add('ph-ride');
    const done = () => {
      if (kind !== k) return;
      if (split) {
        rootEl.classList.add('ph-notrans', 'ph-split');
        rootEl.classList.remove('ph-ride');
        syncPanes(); A.resize(); reconcile();
        void els.sheet.offsetHeight;
        rootEl.classList.remove('ph-notrans');
      }
      after(k, opt);
    };
    if (reduced()) done(); else anim = setTimeout(done, DUR);
  }
  // Numbers: the Editor with Parameters alone, headed Numbers; a card or the F tile brings the selection back
  function setNums(v) {
    nums = !!v;
    els.sheet.classList.toggle('nums', nums);
    if (on && kind) geometry();   // (the planes' height follows: the Edit sheet gives them less room than its Numbers mode)
    if (kind === 'edit') {
      els.title.textContent = nums ? $t('Numbers') : '';
      els.sheet.setAttribute('aria-label', nums ? $t('Numbers') : TITLES().edit);
    }
  }
  function after(k, opt) {
    if (k === 'edit' && opt.params) els.body.edit.scrollTop = 0;
    // a formula step built from catalog steps: its offer's summary is brought into view (it sat below the fold, review
    // steps-12); the sheet scrolls only as far as that needs
    else if (k === 'edit') { const sm = els.body.edit.querySelector('.split-offer:not([hidden]) > summary'); if (sm) sm.scrollIntoView({ block: 'nearest', behavior: 'auto' }); }
    const f = els.sheet.querySelector('.ph-sh .ph-x');
    if (!SPLIT.has(k) && f) f.focus({ preventScroll: true });
    // (the Display sheet is the colour panel: it opens at its top, and focus starts on the current style, or on the Landscape's current Colouring, the first control)
    if (k === 'display') { els.body.display.scrollTop = 0; const c = els.viewOpts.querySelector('.sty-seg > .on, #landPaint [aria-checked="true"]') || els.viewOpts.querySelector('.sty-seg > button, input, select, button'); if (c) c.focus({ preventScroll: true }); }
  }
  function close(now) {
    if (!kind) return;
    clearTimeout(anim);
    const k = kind;
    kind = null; full = false; nums = false; els.sheet.classList.remove('nums'); kb.grew = false;
    queueMicrotask(ctxSync);
    rootEl.classList.remove('ph-full');
    const split = rootEl.classList.contains('ph-split');
    rootEl.classList.remove('ph-split');
    if (split) {
      // the chain bar rides down with the sheet: it starts where it stood above the sheet
      if (!land && !now) { rootEl.classList.add('ph-notrans', 'ph-ride'); void els.sheet.offsetHeight; rootEl.classList.remove('ph-notrans'); }
      syncPanes(); A.resize(); reconcile();
      if (!land && !now) requestAnimationFrame(() => rootEl.classList.remove('ph-ride'));
    }
    rootEl.classList.remove('ph-ride');
    // this view's options go back to the app (it keeps them for its own popover), the unit circle and the regions'
    // display to their home
    homeDisplay();
    els.viewOpts.replaceChildren();
    if (k === 'display') { const o = opener && opener.isConnected ? opener : null; opener = null; if (o) o.focus({ preventScroll: true }); }
    els.sheet.classList.remove('open');
    els.scrim.hidden = true;
    rootEl.classList.remove('ph-sheet-on');
    backLater();
    const fin = () => { if (!kind) { els.sheet.hidden = true; for (const b of Object.values(els.body)) b.hidden = true; } };
    if (now || reduced()) fin(); else anim = setTimeout(fin, DUR);
    void k;
  }
  function setFull(f) {
    if (!kind) return;
    full = !!f;
    rootEl.classList.toggle('ph-full', full);
  }
  // the head is the grabber: a tap toggles the full height, a drag up opens it fully, a drag down closes
  // (review design-2: a tap resizes on its click, which comes after the tap's own mouse events and focus, so the
  // field that slides under the finger never receives them; a drag resizes at its release, which makes no click.
  // The sheet also swallows a stray click and its focus for 400 ms after a resize.)
  function grabber(head) {
    let y0 = null, dy = 0, id = null, onGrab = false, tap = 0, tapT = 0;
    const down = (e) => { if (e.target.closest('.ph-x, .ph-snap, .ph-hundo')) return; y0 = e.clientY; dy = 0; id = e.pointerId; onGrab = !!e.target.closest('.ph-grab'); try { head.setPointerCapture(id); } catch (er) { /* */ } };
    head.addEventListener('pointerdown', down);
    // (the Editor's head is its 18 px bar, with the grab handle cut to it so that it does not cover the title row; the title row,
    // the Inspector's .ihead, drags the sheet too, wherever nothing in it can be pressed)
    els.sheet.addEventListener('pointerdown', (e) => {
      const t = /** @type {Element} */ (e.target);
      if (kind !== 'edit' || els.sheet.classList.contains('nums') || !t.closest || !t.closest('#propsPanel .ihead') || t.closest('button, a, input, select, textarea, summary, [role="button"], [tabindex]')) return;
      down(e);
    });
    head.addEventListener('pointermove', (e) => { if (y0 == null || e.pointerId !== id) return; dy = e.clientY - y0; if (Math.abs(dy) > 4) els.sheet.style.transform = `translateY(${Math.max(full ? -0 : -40, dy)}px)`; });
    const end = (e) => {
      if (y0 == null || e.pointerId !== id) return;
      y0 = null; els.sheet.style.transform = '';
      if (dy > 64) { guard(); if (full) setFull(false); else close(); } else if (dy < -40) { guard(); setFull(true); }
      else if (Math.abs(dy) <= 4 && onGrab && e.type === 'pointerup') { tap = 1; clearTimeout(tapT); tapT = setTimeout(() => { if (tap) { tap = 0; guard(); setFull(!full); } }, 450); }
    };
    head.addEventListener('pointerup', end); head.addEventListener('pointercancel', end);
    head.addEventListener('click', (e) => { if (!tap || e.target.closest('.ph-x, .ph-snap, .ph-hundo')) return; tap = 0; clearTimeout(tapT); guard(); setFull(!full); try { els.grab.focus({ preventScroll: true }); } catch (er) { /* */ } });
    els.grab.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setFull(!full); } });
    let gT = 0;
    const guard = () => { clearTimeout(gT); els.sheet.dataset.guard = '1'; gT = setTimeout(() => { delete els.sheet.dataset.guard; }, 400); };
    for (const ev of ['mousedown', 'click']) els.sheet.addEventListener(ev, (e) => { if (els.sheet.dataset.guard && !e.target.closest('.ph-sh')) { e.preventDefault(); e.stopPropagation(); } }, true);
  }
  const TITLES = () => ({ edit: $t('Editor'), tools: $t('More tools'), display: A.displayTitle() || $t('Display'), more: $t('Menu'), chain: $t('Function chain') });

  // ---------------- the chain row and the chain sheet ----------------
  let chainSeen = '', chainK = null;
  function chain() {
    if (!on || !els.crow) return;
    const c = A.chainState();
    // (the step buttons in the sheet's rows: Bypass and More, hover-only on a laptop, are plain buttons here)
    if (kind === 'chain') for (const a of els.body.chain.querySelectorAll('#pipeline .card .acts[aria-hidden]')) { a.removeAttribute('aria-hidden'); a.inert = false; for (const b of a.querySelectorAll('button')) b.tabIndex = 0; }
    const key = `${c.key}|${c.prev}|${c.next}|${I18N.lang}`;
    if (key === chainSeen) return;
    chainSeen = key;
    chainK = c.n ? (c.k === -1 ? 'F' : c.k) : null;
    els.cchip.querySelector('.ph-cf').innerHTML = c.n ? c.html : `${A.icons.plus}`;
    els.cchip.querySelector('.ph-cn').textContent = c.n ? c.name : $t('Add function');
    const f = els.cchip.querySelector('.ph-cf').textContent.trim();
    els.cchip.setAttribute('aria-label', c.n ? (c.name ? `${f}, ${c.name}` : f) + (c.alone ? `, ${$t('Show alone')}` : '') : $t('Add function'));
    els.cchip.classList.toggle('alone', !!c.alone);
    els.cprev.disabled = !c.prev; els.cnext.disabled = !c.next;
    // (no steps: the chevron alone, the chip beside it says Add function)
    els.csteps.querySelector('.ph-cc').textContent = c.n ? $tn('{n} step', '{n} steps', c.n) : '';
    els.csteps.setAttribute('aria-label', $t('Function chain') + ', ' + $tn('{n} step', '{n} steps', c.n));
    fitChip();
  }
  // (the step's name gives way when the chip has no room for it, Russian at 360 px: f₂ alone, never a cut word; the
  // name stays the chip's accessible name and the chain sheet's row)
  function fitChip() {
    const cn = els.cchip && els.cchip.querySelector('.ph-cn');
    if (!cn) return;
    cn.hidden = false;
    if (cn.clientWidth > 0 && cn.scrollWidth > cn.clientWidth + 1) cn.hidden = true;
  }
  // a step's row dragged by its grip, up or down the sheet: the rows it passes make room, and the drop moves the step
  // (a touch screen has no drag and drop; the laptop's cards keep theirs)
  function chainDrag(e) {
    const grip = e.target.closest && e.target.closest('#pipeline .card .grip');
    const card = grip && grip.closest('.card'), k = card ? +card.dataset.k : 0;
    if (!(k > 0) || e.button > 0) return;
    e.preventDefault();
    const cards = [...els.body.chain.querySelectorAll('#pipeline .card[data-k]:not(.region-card)')];
    const rs = cards.map((c) => c.getBoundingClientRect()), me = rs[k - 1], step = rs.length > 1 ? rs[1].top - rs[0].top : me.height;
    const y0 = e.clientY, body = els.body.chain, s0 = body.scrollTop;
    let to = k;
    card.classList.add('ph-drag');
    try { grip.setPointerCapture(e.pointerId); } catch (err) { /* */ }
    const move = (ev) => {
      // (near the sheet's top or bottom edge the sheet scrolls, so a long chain's row can go anywhere in one drag)
      const sb = body.getBoundingClientRect();
      if (ev.clientY > sb.bottom - 48) body.scrollTop += 12; else if (ev.clientY < sb.top + 48) body.scrollTop -= 12;
      const dy = ev.clientY - y0 + (body.scrollTop - s0), cy = me.top + me.height / 2 + dy;
      card.style.transform = `translateY(${dy}px)`;
      to = 1 + rs.filter((r, i) => i !== k - 1 && r.top + r.height / 2 < cy).length;
      cards.forEach((c, i) => { const j = i + 1; if (j === k) return; c.style.transform = k < to && j > k && j <= to ? `translateY(${-step}px)` : to < k && j >= to && j < k ? `translateY(${step}px)` : ''; });
    };
    const end = (ev) => {
      grip.removeEventListener('pointermove', move); grip.removeEventListener('pointerup', end); grip.removeEventListener('pointercancel', end);
      card.classList.remove('ph-drag');
      for (const c of cards) c.style.transform = '';
      if (ev.type === 'pointerup' && to !== k) A.moveStep(k, to - k);
    };
    grip.addEventListener('pointermove', move); grip.addEventListener('pointerup', end); grip.addEventListener('pointercancel', end);
  }

  // Display: this view's options (the ones the plane's sliders button held), then the regions' display
  function paintStyle() {
    const st = A.styleState();
    els.style.hidden = !st.show || !st.land;
    if (els.style.hidden) return;
    els.style.querySelector('.ph-ic').innerHTML = st.svg;
    els.style.querySelector('.ph-rl').textContent = $t('Style: {name}', { name: st.name });
    els.style.setAttribute('aria-disabled', String(st.land));
  }
  // the Display sheet's controls in groups, each under a small-caps label: the steps view's scope switch, the colour style,
  // that style's settings, the Landscape's height (Height, Scale, View), the opacity, then the overlays (outlines and the unit
  // circle); a group with no control shows no label
  // each group: its label and the rows it holds, in the order they show; a row goes to the first group that has a predicate for it,
  // and rows no group names go to the last (the overlays)
  const matches = (sel) => (k) => k.matches(sel), holds = (sel) => (k) => !!k.querySelector(sel);
  function displayGroups(kids) {
    const land = kids.some((k) => k.matches('#viewSeg'));   // (the Landscape: Reset camera follows its View choice; elsewhere it has a group of its own)
    const groups = [
      { name: $t('Where colour shows'), rows: [matches('.sv-sheet-scope')] },
      { name: $t('Colour style'), label: '#landPaint', rows: [matches('.ph-style'), matches('.sty-seg, #landPaint')] },
      { name: $t('Style settings'), rows: [(k) => k.matches('.scrub, .field, .fader-row') && !k.querySelector('#lscaleRange, .sv-opacity')] },
      { name: $t('Height'), label: '#heightSeg', rows: [matches('#heightSeg'), holds('#lscaleRange'), matches('#viewSeg'), (k) => land && matches('.cam-reset')(k)] },
      { name: $t('View'), rows: [matches('.sv-sheet-stack'), matches('.cam-reset')] },
      { name: $t('Opacity'), opacity: true, rows: [holds('.sv-opacity')] },
      { name: $t('Overlays'), rows: [] },
    ];
    const slot = (k) => { for (let g = 0; g < groups.length; g++) { const i = groups[g].rows.findIndex((m) => m(k)); if (i >= 0) return [g, i]; } return [groups.length - 1, 0]; };
    const placed = kids.map((k) => [k, ...slot(k)]);
    return groups.map((grp, g) => [grp, g, placed.filter((p) => p[1] === g).sort((x, y) => x[2] - y[2]).map((p) => p[0])]).filter(([, , ks]) => ks.length)
      .map(([grp, g, ks]) => {
        const head = h('h3', { class: 'ph-h', id: 'phGrpH' + g }, grp.name);
        // the opacity group's one slider is named by the group's label, so the row shows no second "Opacity"
        if (grp.opacity) for (const r of ks) { const rng = r.querySelector('input.sv-opacity'); if (rng) { rng.setAttribute('aria-labelledby', head.id); r.classList.add('ph-named'); } }
        // (a choice whose buttons name the kind alone, the Landscape's Height, or that the group's label names better than its own word, the
        // Landscape's Colouring, is named by the group's label: said once)
        if (grp.label) for (const r of ks) if (r.matches(grp.label)) r.setAttribute('aria-labelledby', head.id);
        return h('section', { class: 'ph-grp' }, head, ...ks);
      });
  }
  function fillDisplay(side) {
    els.dispSide = side;
    paintStyle();
    const kids = A.footKids(side), unit = $('unitBox'), reg = A.regionsView() ? $('regionsBox') : null;
    homeDisplay();
    const tn = A.targetNote(), scope = A.scopeSeg(), stackv = A.stackSeg();
    // the regions' display and the mesh quality are groups like the rest. One opacity: the regions box's own slider
    // drives the same value as the opacity group's in the steps view, so it is hidden there (the classic views keep it)
    const alpha = reg && $('alphaRange') && /** @type {HTMLElement | null} */ ($('alphaRange').closest('.fader-row'));
    if (alpha) alpha.hidden = !!scope;
    if (reg) A.regionsNote();
    // (mesh quality, the laptop's Settings', is at the end of this sheet on a phone: the
    // More sheet has no room left for it at 360 px; page.html's #meshGroup)
    const mesh = $('meshGroup');
    const own = (name, box) => h('section', { class: 'ph-grp' }, h('h3', { class: 'ph-h' }, name), box);
    els.viewOpts.replaceChildren(...(tn ? [h('div', { class: 'ph-tnote', role: 'note', 'data-tip': tn.tip }, tn.text)] : []), ...displayGroups([...(scope ? [scope] : []), ...(stackv ? [stackv] : []), ...(els.style.hidden ? [] : [els.style]), ...kids, ...(unit ? [unit] : [])]),
      ...(reg ? [own($t('Regions'), reg)] : []), ...(mesh ? [own($t('Quality'), mesh)] : []));
    els.body.display.append(els.dispTip);
  }
  // the open Display sheet is filled again from the strips as they now are (a colour style chosen in it has its own
  // settings). A focus that was inside the sheet stays there, on what it was on: the checked choice of the same segmented
  // control, else the control with the same id, else the sheet's first control; the sheet keeps its scroll position
  function refreshDisplay() {
    if (!on || kind !== 'display' || !els.viewOpts) return;
    const body = els.body.display, top = body.scrollTop, was = document.activeElement;
    const held = !!was && was !== document.body && body.contains(was);
    const group = held && was.closest('[role="radiogroup"]'), gid = group && group.id, wid = held && was.id;
    fillDisplay(els.dispSide);
    body.scrollTop = top;
    if (!held) return;
    const now = (gid && body.querySelector(`#${CSS.escape(gid)} [aria-checked="true"]`)) || (wid && body.querySelector(`#${CSS.escape(wid)}`)) || body.querySelector('button, input, select, [tabindex]');
    if (now) /** @type {HTMLElement} */ (now).focus();
  }
  function homeDisplay() {
    const home = $('regionsHome');
    if (!home) return;
    for (const id of ['unitBox', 'regionsBox']) { const b = $(id); if (b && b.parentNode !== home && els.body.display.contains(b)) home.append(b); }
    const alpha = $('alphaRange') && /** @type {HTMLElement | null} */ ($('alphaRange').closest('.fader-row')); if (alpha) alpha.hidden = false;
    const mesh = $('meshGroup'), settings = $('settingsHome');
    if (mesh && settings && els.body.display.contains(mesh)) settings.append(mesh);
  }

  // More (⋯): sound, theme, phase colours, language; examples, export, LaTeX, search, the tour and the guide
  function fillMore() {
    const I = A.icons, b = els.body.more;
    const row = (icon, label, run, chev, extra) => h('button', { class: 'ph-row', type: 'button', onclick: run },
      h('span', { class: 'ph-ic', html: icon || '' }), h('span', { class: 'ph-rl' }, label), extra || null, chev ? h('span', { class: 'ph-chev', html: I.chevR }) : null);
    const seg = (label, opts, cur, pick, icon) => {
      const s = h('div', { class: 'ph-seg', role: 'radiogroup', 'aria-label': label });
      for (const [v, t, lang] of opts) s.append(h('button', { type: 'button', role: 'radio', 'aria-checked': String(v === cur), class: v === cur ? 'on' : '', lang: lang || null, onclick: () => { for (const x of s.children) { const m = x === s.querySelector(`[data-v="${v}"]`); x.classList.toggle('on', m); x.setAttribute('aria-checked', String(m)); } pick(v); }, 'data-v': v }, t));
      return h('div', { class: 'ph-srow' }, h('span', { class: 'ph-ic', html: icon }), h('span', { class: 'ph-rl' }, label), s);
    };
    const snd = A.sound('state');
    const sw = h('button', { class: 'ph-switch', type: 'button', role: 'switch', 'aria-checked': String(!!snd.on), 'aria-label': $t('Sound'), onclick: () => { $('soundBtn').click(); sw.setAttribute('aria-checked', String(!!A.sound('state').on)); } });
    const sndSet = h('button', { class: 'ph-link', type: 'button', onclick: () => { close(true); $('soundMore').click(); } }, $t('Settings'));
    // (D6) grouped by task, with a search field on top: Scene, Figure, Sound, Help, Look
    const groups = [];
    const group = (title, ...rows) => groups.push({ title, rows: rows.filter(Boolean) });
    const sndRow = snd.has ? h('div', { class: 'ph-srow' }, h('span', { class: 'ph-ic', html: A.soundIcon() }), h('span', { class: 'ph-rl' }, $t('Sound')), sndSet, sw) : null;
    const hearSw = snd.has ? h('button', { class: 'ph-switch', type: 'button', role: 'switch', 'aria-checked': String(!!snd.sonify), 'aria-label': $t('Hear the function'), onclick: () => { A.sound('sonify', hearSw.getAttribute('aria-checked') !== 'true'); hearSw.setAttribute('aria-checked', String(!!A.sound('state').sonify)); } }) : null;
    const hearRow = hearSw ? h('div', { class: 'ph-srow' }, h('span', { class: 'ph-ic', html: A.soundIcon() }), h('span', { class: 'ph-rl' }, $t('Hear the function')), hearSw) : null;
    // Phase colours (issue 8): the palette's menu, with a preview of each, over the sheet
    const pc = row(A.palIcon(), $t('Phase colours'), (e) => A.palMenu(e.currentTarget, () => { pcName.textContent = A.palName(); pc.querySelector('.ph-ic').innerHTML = A.palIcon(); }), true);
    const pcName = h('span', { class: 'ph-pv' }, A.palName());
    pc.insertBefore(pcName, pc.querySelector('.ph-chev'));
    pc.setAttribute('aria-haspopup', 'menu');
    pc.setAttribute('aria-expanded', 'false');
    const lang = A.langPref();
    // the links, the scene files and the LaTeX are rows of this sheet (a desktop menu over the
    // plane would need a key a phone has not got); "… again" only once a figure is made
    const sceneRows = [], figRows = [];
    const xs = typeof A.exportItems === 'function' ? A.exportItems() : [];
    if (xs.length) {
      for (const it of xs) {
        if (it === 'sep' || it.fig || (it.again && it.disabled)) continue;
        const isTex = /LaTeX/.test(it.label);
        const ic = isTex ? TEX : it.save ? I.download : it.icon && I[it.icon] ? I[it.icon] : OPEN;
        const r = row(ic, it.label, () => { close(true); it.run(); });
        if (it.disabled) r.disabled = true;
        (isTex ? figRows : sceneRows).push(r);
      }
    } else {
      sceneRows.push(row(I.copy, $t('Links, scenes and LaTeX'), () => { close(true); $('exportBtn').click(); }, true));
      figRows.push(row(TEX, $t('Copy LaTeX with guarantees'), () => { close(true); A.copyLatex(); }));
    }
    const searchRow = row(I.search, $t('Search'), () => { close(true); $('cmdBtn').click(); });
    group($t('Scene'), row(I.add || OPEN, $t('New scene'), () => { close(true); A.newScene(); }), row(GRID, $t('Examples'), () => { close(true); $('examplesBtn').click(); }, true), ...sceneRows);
    group($t('Figure'), row(I.download, $t('Export figure'), () => { close(true); A.exportFigure(); }, true), ...figRows);
    group($t('Sound'), sndRow, hearRow);
    // (the offline page, on the live page only: A.offlinePage() is null elsewhere)
    const off = typeof A.offlinePage === 'function' ? A.offlinePage() : null;
    group($t('Help'), searchRow, row(TOUR, $t('Guided tour'), () => { close(true); $('helpBtn').click(); }, true), row(I.help, $t('Guide'), () => { close(true); A.openGuide(); }),
      off ? row(I.download, off.label, () => { close(true); off.run(); }) : null);
    // the steps view's Playback sheet (speed and loop): its button is the one in the header menu a phone hides, so this row presses it
    const svPb = /** @type {HTMLElement | null} */ (document.querySelector('.sv-playback'));
    const playRow = svPb ? row('', svPb.textContent, () => { close(true); setTimeout(() => svPb.click(), 0); }) : null;
    group($tx('menu group', 'Look'), playRow, seg($t('Theme'), [['auto', $t('Auto')], ['light', $t('Light')], ['dark', $t('Dark')]], A.theme(), (v) => A.setTheme(v), I.theme), pc,
      seg($t('Language'), [['auto', $t('Auto')], ['en', 'English', 'en'], ['ru', 'Русский', 'ru'], ['it', 'Italiano', 'it']], lang, (v) => A.setLang(v), A.globeIcon));
    const field = h('input', { class: 'ph-search', type: 'search', enterkeyhint: 'search', autocomplete: 'off', spellcheck: 'false', placeholder: $t('Search tools, functions, help…'), 'aria-label': $t('Search tools, functions, help…') });
    const blocks = groups.filter((g) => g.rows.length).map((g) => ({ g, head: h('h3', { class: 'ph-h' }, g.title) }));
    const filter = () => {
      const q = field.value.trim().toLowerCase();
      for (const { g, head } of blocks) {
        let any = false;
        // (the row that opens the command palette stays while there is a query: what the menu lacks, the palette may have)
        for (const r of g.rows) { const hit = !q || r === searchRow || r.textContent.toLowerCase().includes(q) || g.title.toLowerCase().includes(q); r.hidden = !hit; if (hit) any = true; }
        head.hidden = !any;
      }
    };
    field.addEventListener('input', filter);
    b.replaceChildren(field, ...blocks.flatMap(({ g, head }) => [head, ...g.rows]));
    filter();
  }

  // ---------------- the on-screen keyboard ----------------
  // Android Chrome keeps the page's layout when its keyboard opens (only the visual viewport shrinks), so a field
  // low in a sheet would go under the keyboard and Chrome would pan the whole screen to show it. While the keyboard is up (the
  // visual viewport shorter than the window), the sheet's body gets that much room at its end (--ph-kb), and the field
  // with the focus is brought above the keyboard: by scrolling the body first (the planes stay in view, so the image
  // still changes as you type), and only when that cannot do it, by opening the sheet to its full height with the field
  // near the top of its body. The sheet goes back to its height when the keyboard goes or the focus leaves its fields.
  const TEXTY = 'input:not([type="checkbox"], [type="radio"], [type="range"], [type="button"], [type="color"], [type="file"]), textarea, [contenteditable="true"]';
  const kb = { grew: false, t: 0, h: 0, v: 0 };
  // a row of symbols above the keyboard while a formula field has the focus: symbols only, never templates;
  // a press keeps the focus in the field and puts the symbol at the caret
  const KEYS_H = 44, KEYS = ['z', '|', '<', '>', '≤', 'π', 'i', 'Re', 'Im', 'arg', '(', ')'];
  const keys = { el: null };
  function kbHeight(h) {
    let v = 0;
    if (h != null) v = h;
    else { const vv = window.visualViewport; if (vv) v = Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop)); }
    v = v > 80 ? v : 0;   // (a small difference is the browser's own bar, not a keyboard)
    if (v === kb.h) return;
    kb.h = v;
    kbApply();
  }
  // the room the keyboard takes: its height, and the symbol strip's above it while a formula field has the focus
  function kbApply() {
    const strip = !!kb.h && !!document.activeElement && document.activeElement.matches('.math-src');
    const v = kb.h ? kb.h + (strip ? KEYS_H : 0) : 0;
    keys.el.hidden = !strip;
    if (strip) rootEl.style.setProperty('--ph-kbraw', kb.h + 'px');
    if (v) rootEl.style.setProperty('--ph-kb', v + 'px'); else rootEl.style.removeProperty('--ph-kb');
    rootEl.classList.toggle('ph-kb', !!v);
    if (v === kb.v) return;
    kb.v = v;
    const f = document.activeElement;
    if (v && kind && f && els.sheet.contains(f)) setTimeout(() => kbFit(f), 0);
    if (!v && kb.grew && kind && full) { kb.grew = false; setFull(false); }   // (the keyboard went, the field may keep the focus)
  }
  function kbFit(f, grown) {
    if (!on || !kind || !f || document.activeElement !== f) return;
    const body = els.body[kind];
    if (!body || !body.contains(f)) return;
    const vis = window.innerHeight - kb.v - 8;   // the lowest y the user sees
    const fb = f.getBoundingClientRect(), bb = body.getBoundingClientRect();
    if (grown) { body.scrollTop = Math.max(0, body.scrollTop + (fb.top - bb.top) - 48); return; }
    if (!kb.v) { if (fb.bottom > bb.bottom || fb.top < bb.top) try { f.scrollIntoView({ block: 'nearest' }); } catch (e) { /* */ } return; }
    if (fb.bottom <= vis && fb.top >= bb.top) return;
    // scroll: the field's bottom just above the keyboard, its top never above the body's top
    // (rounded up and compared with 1 px to spare: scrollTop lands on whole pixels, a field's edges need not)
    body.scrollTop = Math.max(0, body.scrollTop + Math.ceil(Math.min(fb.bottom - vis, fb.top - bb.top - 8)));
    if (f.getBoundingClientRect().bottom <= vis + 1 || full || kind === 'more') return;
    kb.grew = true; setFull(true);
    setTimeout(() => kbFit(f, true), reduced() ? 0 : DUR + 20);
  }
  function kbInit() {
    keys.el = h('div', { class: 'ph-keys ph-only', role: 'toolbar', 'aria-label': $t('Symbols'), hidden: true },
      ...KEYS.map((k) => h('button', { type: 'button', tabindex: '-1', 'aria-label': k, onpointerdown: (e) => e.preventDefault(), onclick: () => {
        const f = /** @type {HTMLInputElement | null} */ (document.activeElement);
        if (!f || !f.matches('.math-src')) return;
        f.setRangeText(k, f.selectionStart, f.selectionEnd, 'end');
        f.dispatchEvent(new Event('input', { bubbles: true }));
      } }, k)));
    rootEl.append(keys.el);
    document.addEventListener('focusin', () => kbApply());
    document.addEventListener('focusout', () => setTimeout(kbApply, 0));
    els.sheet.addEventListener('focusin', (e) => {
      const f = e.target;
      if (!on || !kind || !(f instanceof Element) || !f.matches(TEXTY)) return;
      clearTimeout(kb.t);
      // (after the tap that focused it has made its click: the sheet must not move under the finger first)
      setTimeout(() => kbFit(f), 60);
    });
    els.sheet.addEventListener('focusout', () => {
      clearTimeout(kb.t);
      kb.t = setTimeout(() => {
        const a = document.activeElement;
        if (a && els.sheet.contains(a) && a.matches(TEXTY)) return;
        if (kb.grew && kind && full) setFull(false);
        kb.grew = false;
      }, 250);
    });
    if (window.visualViewport) { window.visualViewport.addEventListener('resize', () => kbHeight()); window.visualViewport.addEventListener('scroll', () => kbHeight()); }
  }

  // ---------------- Back ----------------
  // A phone's Back (the system button or the edge gesture) closes the top layer, and the user stays in the app: a menu,
  // the palette, the coordinate pad, the tour's chapter menu, the sound settings, a dialog, a sheet (A.backLayer says
  // which, top first). While one is open, one history entry of ours sits on the page's own; Back pops it, the app
  // closes the top layer and, while another is still open, a new entry goes on. A layer closed in the app takes its
  // entry back (history.back(), whose popstate is ours and does nothing). With nothing open there is no entry of ours,
  // so Back from the bare app leaves it, as before. On a phone, and on any touch screen (an Android tablet).
  const back = { guard: false, skip: 0, t: 0 };
  const coarse = () => { try { return matchMedia('(pointer: coarse)').matches; } catch (e) { return false; } };
  const topLayer = () => (A && typeof A.backLayer === 'function' ? A.backLayer() : null);
  function backSync() {
    back.t = 0;
    if (back.skip) return;   // (our own history.back() is on its way: its popstate looks again)
    const open = !!topLayer();
    if (open && !back.guard && (on || coarse())) {
      try { history.pushState(Object.assign({}, history.state, { cmwLayer: 1 }), ''); back.guard = true; } catch (e) { /* no history: Back leaves */ }
    } else if (!open && back.guard) {
      back.guard = false; back.skip++;
      try { history.back(); } catch (e) { back.skip--; }
    }
  }
  const backLater = () => { if (!back.t) back.t = setTimeout(backSync, 0); };
  function backInit() {
    // (after a reload while a layer was open, or the language switch, the entry we stand on is the page's, not a layer's)
    try { if (history.state && history.state.cmwLayer) { const st = Object.assign({}, history.state); delete st.cmwLayer; history.replaceState(Object.keys(st).length ? st : null, ''); } } catch (e) { /* */ }
    window.addEventListener('popstate', (e) => {
      if (back.skip) { back.skip--; backLater(); return; }
      if (!back.guard) {
        // (Forward onto an entry of ours with nothing open: step back off it)
        if (e.state && e.state.cmwLayer && !topLayer()) { back.skip++; try { history.back(); } catch (er) { back.skip--; } }
        return;
      }
      back.guard = false;
      const c = topLayer();
      if (c) { try { c(); } catch (er) { /* */ } }
      backLater();
    });
    // the layers come and go in the app's own code: look after each change
    const mo = new MutationObserver(backLater);
    const host = $('popHost');
    if (host) mo.observe(host, { childList: true });
    mo.observe(document.body, { childList: true });
    for (const id of ['sndPop', 'toolMore']) { const e = $(id); if (e) mo.observe(e, { attributes: true, attributeFilter: ['hidden', 'open'] }); }
    document.addEventListener('toggle', backLater, true);   // (a popover: the header's More menu)
  }

  function init(api) {
    A = api;
    els.title || void 0;
    const mq = [matchMedia(MQP), matchMedia(MQL)];
    for (const m of mq) m.addEventListener('change', sync);
    window.addEventListener('resize', () => { if (on && kind) geometry(); if (on) fitChip(); });
    sync();
    backInit();
  }
  return {
    init, open, close, chain, shownCtxBar, refreshDisplay: () => refreshDisplay(), swap: () => swap(), setBig, largeView, largeBox, hold, isOn: () => on, tab: (t) => { if (kind === 'tools') setTab(t); else toolTab = TOOL_TABS.includes(t) ? t : toolTab; }, tabOf, ctx, sheet: () => kind, big: () => big, nums: () => nums,
    geometry: () => { if (on) geometry(); },
    // TEST-HOOK (dropped from the published page by build.py)
    _state: () => ({ on, land, big, kind, full, split: rootEl.classList.contains('ph-split') }),
    _kb: (h) => kbHeight(h),   // (a keyboard of h px, for the browser checks; headless Chrome has none)
    // TEST-HOOK
  };
})();
import { $, h } from './util.js';
import { Params } from './params.js';
export { Phone };
