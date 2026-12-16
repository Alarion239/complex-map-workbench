  // ---------------- command palette (src/commands.js), the popovers, recent functions and languages ----------------
  const RECENT_KEY = lsk('cmw-recent');
  function recentTypes() {
    try { return (JSON.parse(localStorage.getItem(RECENT_KEY) || '[]') || []).filter((t) => Funcs.DEFS[t]).slice(0, 4); } catch (e) { return []; }
  }
  function noteRecent(t) {
    try { localStorage.setItem(RECENT_KEY, JSON.stringify([t, ...recentTypes().filter((x) => x !== t)].slice(0, 4))); } catch (e) { /* ignore */ }
  }
  let popEl = null;
  // the menu or popover standing now was opened from this button: pressing the button again closes it
  function popOpenedFrom(anchor) { return !!popEl && popEl.classList.contains('menu') && popEl._opener === anchor; }
  // the button that opened a menu or popover says so while it is open, ARIA's menu button (a button with aria-expanded);
  // closePalette puts it back. The pop-up keeps its opener and the opener's focus key (a submenu its root's), so the page-wide
  // Escape can give the focus back to it, or to its twin when a layout has built the button again
  function markOpener(pop, opener, key) {
    pop._opener = opener;
    pop._okey = key || focusKey(opener);
    if (opener && opener.hasAttribute && opener.hasAttribute('aria-expanded')) opener.setAttribute('aria-expanded', 'true');
  }
  function closePalette() {
    closePad(); // the Argand pad never outlives the popover or menu around it
    if (!popEl) return;
    const back = Commands.opener();   // (the command palette's opener, when the popover is the palette)
    const onClose = popEl._onClose, op = popEl._opener;
    if (op && op.getAttribute && op.getAttribute('aria-expanded') === 'true') op.setAttribute('aria-expanded', 'false');
    popEl.remove(); popEl = null;
    if (onClose) onClose();
    Commands.closed();
    if (back && back.isConnected && document.activeElement === document.body) back.focus({ preventScroll: true });
  }
  // the English source of a translated label: the palette scores it too, so English names still find things
  // (DESIGN.md 1). English never builds the map
  let enRev = null;
  const enOf = (s) => {
    if (I18N.lang === 'en') return s;
    if (!enRev) { enRev = new Map(); const tb = I18N._table(I18N.lang) || {}; for (const k in tb) if (typeof tb[k] === 'string') enRev.set(tb[k], k.slice(k.indexOf(I18N.CTX) + 1)); }
    return enRev.get(s) || s;
  };
  // a choice that keeps the language (Auto (Русский) -> Русский) does not reload
  function pickLang(v) { return I18N.setPref(v); }
  // one name for the integral in the palette and the planes' menu: ∮ F dz around Disc 1, Integrate F along Line 1
  function intLabel(s, names) {
    let closed = false;
    try { const pieces = curvePieces(s, false); closed = pieces.length > 0 && pieces.every((c) => c.closed); } catch (e) { closed = false; }
    const name = names.get(s.id) || Region.KINDS[s.kind].label, dv = svName(leftStage());
    return closed ? $t('∮ {x} d{dv} around {name}', { x: fnText(), dv, name }) : $t('Integrate {x} along {name}', { x: fnText(), name });
  }
  // the result opens beside its curve in X, never over Y, where the curve's image is
  function integrateShape(id) {
    const s = S.shapes.find((x) => x.id === id);
    if (!s || !paneL) return null;
    const r = paneL.ocanvas.getBoundingClientRect();
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity;
    if (lFlat()) {
      paneL.setView(leftView());
      try { for (const [, z] of Region.handlesOf(s)) { const [x, y] = paneL.w2s(z); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); } } catch (e) { /* no handles */ }
    }
    const ok = Number.isFinite(x1) && x1 > -1e4 && x0 < 1e4;
    const cx = ok ? r.left + Math.min(r.width - 8, Math.max(8, x1)) : r.left + r.width / 2, cy = ok ? r.top + Math.max(8, Math.min(r.height - 8, y0)) : r.top + r.height / 3;
    return openIntegralPop(id, cx, cy);
  }
  // what the command palette (src/commands.js) needs from the app: its functions and constants, and the state it
  // reassigns as getters (and popEl as a setter too: the palette is one of the popovers)
  function commandsApi() {
    return {
      C, EX, FT_WORD, HR, ICONS, PAL_NAMES, REGION_EXAMPLES, SUB, TOOLS, TeX, activeSteps, addCurveShapes, addShape,
      addStep, addSteps, armOutside, chooseRange, circleDeriv, clearChain, closePalette, copyFigureLink, copyText, curvePlan,
      defOf, derivativeAction, enOf, exOk, exThumbs, fUni, focusBack, focusKey, fsub, intLabel, integrateSelected,
      integrateShape, inverseAction, isDerivStep, kindType, latexDocument, leftStage, loadExample, morph,
      nSteps, newShape, openGallery, openGuide, pickLang, pickScene, recentTypes, renumberPoints,
      renumberZp, replaceSteps, robustBox, lsk, saveScene, selOf, setFocus, homAll, pathsOn, setHomAll, setMorphPaths, setPalette, setPanels,
      setTheme, setTool, svSetSurface, svSurfaceLabel, shapeGPU, shapeInk, shapeKey, shapeNames, sndExportDone, soundHear, soundMode, soundStop,
      soundToggle, stageF, sub, toast, toggleAlone, tourEmit, viewBox, dhFocusAdd,
      get S() { return S; },
      get TH() { return TH; },
      get built() { return built; },
      get clipWin() { return clipWin; },
      get popEl() { return popEl; }, set popEl(v) { popEl = v; },
      get selected() { return selected; },
      get shapeVia() { return shapeVia; }, set shapeVia(v) { shapeVia = v; },
    };
  }
  function openPalette(...args) { return Commands.openPalette(...args); }

