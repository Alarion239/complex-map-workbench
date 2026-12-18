// The phone's sheet keys say what they open (src/phone.js sheetKeys(); #3797): the Display key (.ph-dsp), the tool row's More
// (#toolMore > summary) and the header's More (#hdrMoreBtn) each open a sheet, a role=dialog, so on a phone each carries
// aria-haspopup="dialog" at all times, and aria-expanded "true" while its own sheet is open, "false" otherwise. Read on a phone
// (390 x 844), from the DOM and from Chrome's accessibility tree (the popup type and the state a screen reader gets), at rest, with
// its sheet open, and after each way the sheet closes:
// - the key pressed again (not the tool row's More, which its open sheet covers: inert, out of the tree);
// - Escape;
// - the sheet's ✕;
// - the backdrop (the header's More only: its sheet is the one modal sheet, the others leave the plane above them);
// - another key's sheet opened over it (that key expanded, this one not);
// - the page turning desk (1200 x 800) and back: on the desk the two More keys are a details and a popover again and open no dialog
//   (no aria-haspopup, no aria-expanded); back on the phone each is a sheet key again, collapsed.
// With no sheet open every key is in the tree (a mutant takes each out at rest, and the check fails); with one open, only its own key,
// and the Display key under an upright sheet that hides the plane's keys, may leave it.
// Controls on the desk: the pane head's ⋯ (Display options, src/app/09-pane-titles.js) has aria-haspopup="dialog" and aria-expanded
// that follows its pop-up (open, then Escape); the header's More, a popover button, is not shown on a desk at 1200 or 800 px
// (src/page.html shows it only under 768 px, where the page is a phone) and has no aria-haspopup there.
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the shard ci/browser_shards.js names. Prints
// { pass, fails, info }.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const PHONE_W = 390, PHONE_H = 844, DESK_W = 1200, DESK_H = 800;
const WAIT = 10000;   // (ms at most for a sheet or a pop-up to open or close, or the layout to turn)
const SHAPES = [{ id: 's2', kind: 'circle', c: [0, 0], r: 0.8 }];
const CHAIN = [{ type: 'exp', params: {}, on: true }, { type: 'zp', params: { a: '1', zeros: '0.5', poles: '-0.5i' }, on: true }];
const KEYS = [['display', '.ph-dsp'], ['tools', '#toolMore > summary'], ['more', '#hdrMoreBtn']];
const OPEN = (k) => `(() => { const s = document.querySelector('.ph-sheet.open'); return !!s && s.dataset.k === ${JSON.stringify(k)}; })()`;
const SHUT = `!document.querySelector('.ph-sheet.open')`;
const PHONE = `document.documentElement.classList.contains('ph')`;
// (the sheet each key's sheet gives way to in the switch row: the modal one for a sheet that leaves the plane above it, and back)
const OTHER = { display: 'more', tools: 'display', more: 'display' };
const { axOf } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'ax_kit.js'), 'utf8'))({ send });
// (the popup type and the expanded state from the accessibility tree: null where the element is missing or left out of the tree)
const ax = async (sel) => { const n = await axOf(sel); return n ? { popup: n.popup, expanded: n.state } : null; };
// (each key's DOM attributes, and the open sheet's kind)
const keysNow = () => ev(`(() => { const o = {}; for (const [k, sel] of ${JSON.stringify(KEYS)}) { const b = document.querySelector(sel);
  o[k] = b ? { popup: b.getAttribute('aria-haspopup'), expanded: b.getAttribute('aria-expanded') } : null; }
  const s = document.querySelector('.ph-sheet.open'); o.sheet = s ? s.dataset.k : null; return o; })()`);
const pressEl = (sel) => ev(`(() => { const b = document.querySelector(${JSON.stringify(sel)}); if (!b) return 0; b.click(); return 1; })()`);
const fresh = async (tag, w, h) => {
  await view(w, h, false, true);
  await load('ssp' + tag + Date.now(), { shapes: SHAPES, steps: CHAIN, srcView: { cx: 0, cy: 0, s: 60 } });
  await settled({ until: `typeof __cmwPlaneMenu === 'function' && !!__cmwPlaneMenu().view('L')`, only: true, max: 30000 });
  await settled({ max: 30000 });
};
// one state of the three keys: the DOM's attributes, and the accessibility tree's for each
const snap = async () => { const d = await keysNow(); const a = {}; for (const [k, sel] of KEYS) a[k] = await ax(sel); return { dom: d, ax: a }; };
// (a key a screen reader cannot reach while a sheet is open: the open sheet's own key (Display's view stack hidden, More tools inert),
// and the Display key under any upright sheet that leaves the plane above it, which hides the plane's view stack (src/phone.css,
// .ph-split .viewstack). With no sheet open every key is in the tree)
const SPLIT_KEYS = new Set(['display', 'tools']);
const outOk = (k, open) => k === open || (k === 'display' && SPLIT_KEYS.has(open));
// every key a sheet key: haspopup "dialog" in the DOM and in the tree (out of it only as outOk says); `open` the key expanded, the
// others not
const sheetKeysOk = (s, open) => KEYS.every(([k]) => s.dom[k] && s.dom[k].popup === 'dialog' && s.dom[k].expanded === String(k === open)
  && (s.ax[k] === null ? outOk(k, open) : s.ax[k].popup === 'dialog' && s.ax[k].expanded === String(k === open)));
const openBy = async (k, sel) => { await pressEl(sel); await settled({ until: OPEN(k), only: true, max: WAIT }); await settled({ max: WAIT }); };
const shutBy = async (how) => { await how(); await settled({ until: SHUT, only: true, max: WAIT }); await settled({ max: WAIT }); };

await fresh('p', PHONE_W, PHONE_H);
const rest = await snap();
info.rest = rest;
ok('phone, at rest: each sheet key has aria-haspopup="dialog" and is collapsed', sheetKeysOk(rest, null), rest);
// mutant: each key in turn taken out of the tree at rest (aria-hidden) fails that check
for (const [k, sel] of KEYS) {
  const hide = (on) => ev(`(() => { const b = document.querySelector(${JSON.stringify(sel)}); if (${on}) b.setAttribute('aria-hidden', 'true'); else b.removeAttribute('aria-hidden'); return 1; })()`);
  await hide(true);
  const m = await snap();
  await hide(false);
  info[`mutant ${k}`] = m.ax[k];
  ok(`mutant: the ${k} key out of the tree at rest fails the at-rest check`, m.ax[k] === null && !sheetKeysOk(m, null), m);
}
for (const [k, sel] of KEYS) {
  const routes = [];
  if (k !== 'tools') routes.push(['the key again', () => pressEl(sel)]);
  routes.push(['Escape', () => key('Escape')], ['the sheet\'s ✕', () => pressEl('.ph-sheet.open .ph-x')]);
  if (k === 'more') routes.push(['the backdrop', () => pressEl('.ph-scrim:not([hidden])')]);
  for (const [route, how] of routes) {
    await openBy(k, sel);
    const opened = await snap();
    await shutBy(how);
    const closed = await snap();
    info[`${k} by ${route}`] = { opened, closed };
    ok(`phone: the ${k} key, its sheet open, is expanded and has aria-haspopup="dialog"`, opened.dom.sheet === k && sheetKeysOk(opened, k), opened);
    ok(`phone: the ${k} key, its sheet closed by ${route}, is collapsed and keeps aria-haspopup="dialog"`, closed.dom.sheet === null && sheetKeysOk(closed, null), closed);
  }
  // another key's sheet opened over this one
  const other = KEYS.find(([o]) => o === OTHER[k]);
  await openBy(k, sel);
  await openBy(other[0], other[1]);
  const switched = await snap();
  info[`${k} then ${other[0]}`] = switched;
  ok(`phone: the ${k} sheet, then the ${other[0]} key's sheet over it: ${other[0]} is expanded, ${k} collapsed, all with aria-haspopup="dialog"`,
    switched.dom.sheet === other[0] && sheetKeysOk(switched, other[0]), switched);
  await shutBy(() => key('Escape'));
}
// the page turns desk with a sheet open, and back
await openBy('more', '#hdrMoreBtn');
await view(DESK_W, DESK_H, false, true);
await settled({ until: `!(${PHONE})`, only: true, max: WAIT });
await settled({ max: WAIT });
const desk = await snap();
await view(PHONE_W, PHONE_H, false, true);
await settled({ until: PHONE, only: true, max: WAIT });
await settled({ max: WAIT });
const back = await snap();
info.layout = { desk, back };
ok('the page turned desk: the two More keys open no dialog (no aria-haspopup, no aria-expanded)',
  ['tools', 'more'].every((k) => desk.dom[k] && desk.dom[k].popup === null && desk.dom[k].expanded === null), desk);
ok('the page turned desk with the sheet open, then phone again: each sheet key has aria-haspopup="dialog" and is collapsed',
  back.dom.sheet === null && sheetKeysOk(back, null), back);
// controls on the desk: the pane head's ⋯, and the header's More as Chrome exposes it
await fresh('d', DESK_W, DESK_H);
const DOTS = '.opts-btn:not(.pat-btn)';
const dots = async () => ({ dom: await ev(`(() => { const b = [...document.querySelectorAll(${JSON.stringify(DOTS)})].find((x) => x.offsetParent);
  return b ? { popup: b.getAttribute('aria-haspopup'), expanded: b.getAttribute('aria-expanded') } : null; })()`), pop: await ev(`!!document.querySelector('.opts-pop')`) });
const d0 = await dots();
await ev(`(() => { const b = [...document.querySelectorAll(${JSON.stringify(DOTS)})].find((x) => x.offsetParent); if (b) b.click(); return 1; })()`);
await settled({ until: `!!document.querySelector('.opts-pop')`, only: true, max: WAIT });
const d1 = await dots();
await key('Escape');
await settled({ until: `!document.querySelector('.opts-pop')`, only: true, max: WAIT });
await settled({ max: WAIT });
const d2 = await dots();
info.deskDots = { d0, d1, d2 };
ok('desk control: the pane head\'s ⋯ has aria-haspopup="dialog", expanded with its pop-up open and collapsed after Escape',
  !!d0.dom && d0.dom.popup === 'dialog' && d0.dom.expanded === 'false' && d1.pop && d1.dom.expanded === 'true' && !d2.pop && d2.dom.expanded === 'false', info.deskDots);
// (the header's More: at 1200 and at 800 px, both desk)
info.deskHeaderMore = {};
for (const dw of [DESK_W, 800]) {
  await view(dw, DESK_H, false, true);
  await settled({ until: `!(${PHONE})`, only: true, max: WAIT });
  await settled({ max: WAIT });
  info.deskHeaderMore[dw] = { dom: await ev(`(() => { const b = document.getElementById('hdrMoreBtn');
    return { shown: !!b.offsetParent, popup: b.getAttribute('aria-haspopup'), expanded: b.getAttribute('aria-expanded'), popovertarget: b.getAttribute('popovertarget') }; })()`), ax: await ax('#hdrMoreBtn') };
  const m = info.deskHeaderMore[dw];
  ok(`desk at ${dw} px: the header's More is not shown, has no aria-haspopup and is out of the tree`, !m.dom.shown && m.dom.popup === null && m.ax === null, m);
}
return { pass: fails.length === 0, fails, info };
