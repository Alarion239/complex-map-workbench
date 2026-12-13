// Phone landscape, the tall construction bar: no message over the tour's lane. The steps view on example 1, opened after example 2, its
// "Opened …" message with Undo up, then the Hyperbolic tool picked so the bar opens at its tall height. Where the plane above the bar is
// too short to hold the message clear of the tour's lane (568 × 320 and 600 × 320), the message goes at once: from the bar's second frame,
// and a second later, no message lies over the lane or the bar, and none is left in the host. A message raised while the bar is open
// answers what was just done and stays: the rail's Undo key, pressed under the bar, still undoes the example's opening and shows its "Undid
// … Redo" message, whose Redo (the phone's only one) brings the example back; a message raised under the bar is still up a second later. At
// 640 × 360 (control) the message fits in the plane, clear of the lane, and stays. A state message (sticky, as the Play gate's) is not
// dropped: it is kept out of sight while there is no room, the construction chip shown or not as with no message up (read with its own
// stepping aside for the bar lifted, which at 320 px sets it aside anyway), and shows again once the bar closes, and once the window widens
// to a desktop's (1280 × 800). In en, ru and it, light and dark. In the steps view (ci/suite_views.js). A command file for a CDP daemon
// (test/cdp_kit README); prints { pass, fails, info }.
const PORT = (typeof process !== 'undefined' && process.env.CMW_PORT) || (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const fails = [], info = {};
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); };
const SLACK = 0.5;     // layout rounding, px
const SETTLE_MS = 1000;   // how long after the bar opens the message's place is read again, ms
const frames = () => ev('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))');
const read = () => ev(`(() => {
  const R = (e) => { const b = e.getBoundingClientRect(); return { l: b.left, t: b.top, r: b.right, b: b.bottom }; };
  const lane = document.querySelector('.tour-lane'), host = document.getElementById('toastHost'), bar = document.querySelector('.ph-ctx.in');
  const msgs = [...host.querySelectorAll('.toast')].filter((t) => t.getClientRects().length && getComputedStyle(t).visibility === 'visible').map((t) => ({ box: R(t), words: t.textContent.slice(0, 48) }));
  const chip = document.querySelector('#plotL > .draft-chip.cm-on');
  // (the chip's visibility as a message leaves it: read with its own stepping aside for the bar (cm-under) lifted for the read, so that
  // what the message does to it shows at 320 px too, where the bar would set it aside anyway)
  const free = chip ? (() => { const under = chip.classList.contains('cm-under'); chip.classList.remove('cm-under'); const v = getComputedStyle(chip).visibility; if (under) chip.classList.add('cm-under'); return v; })() : null;
  return { chip: chip ? getComputedStyle(chip).visibility : null, chipFree: free, noRoom: host.hasAttribute('data-no-room'), phone: document.documentElement.classList.contains('ph'), lane: lane && lane.getClientRects().length ? R(lane) : null, bar: bar ? { l: bar.offsetLeft, t: bar.offsetTop, r: bar.offsetLeft + bar.offsetWidth, b: bar.offsetTop + bar.offsetHeight } : null, msgs, inHost: host.querySelectorAll('.toast').length, tall: document.documentElement.classList.contains('ph-ctx-tall') };
})()`);
// (the bar's ×, which puts the tool away; Esc would also close a message that is up)
const barX = async () => {
  await ev(`(() => { const b = [...document.querySelectorAll('.ph-ctx.in button')].find((e) => e.textContent.trim() === '×'); if (b) b.click(); return !!b; })()`);
  await settled({ only: true, max: 20000, until: `!document.documentElement.classList.contains('ph-ctx-tall')` });
  await frames();
};
const meets = (a, b) => !!a && !!b && a.l < b.r && b.l < a.r && a.t < b.b - SLACK && b.t < a.b - SLACK;
const hyper = async () => {
  await settled({ max: 20000, until: `!!document.querySelector('#constructTools .tool[data-tool="hyper"]')` });
  await ev(`document.querySelector('#constructTools .tool[data-tool="hyper"]').click(); 1`);
  await settled({ only: true, max: 20000, until: `document.documentElement.classList.contains('ph-ctx-tall') && !!document.querySelector('.ph-ctx.in')` });
  await frames();
};
for (const dark of [false, true]) for (const lang of ['en', 'ru', 'it']) for (const [w, h] of [[568, 320], [600, 320], [640, 360]]) {
  if (dark && (w > 600 || lang === 'it')) continue;
  const tag = `${lang}${dark ? ' dark' : ''} ${w}×${h}`, short = h === 320;
  await view(w, h, dark, true);
  await go(`http://localhost:${PORT}/test.html?view=steps&lang=${lang}&ns=ptl${w}${lang}${dark ? 'd' : ''}${Date.now() % 100000}`);
  await settled({ max: 30000, until: 'typeof __cmwSteps === "function" && !!window.GLR && __cmwSteps().ready.ready' });
  // (example 2 first, so that the example's opening has something else to undo back to: the page may start on example 1)
  await ev(`__cmwExample(${exampleNames().indexOf('Joukowski airfoil')}); 1`);
  await settled({ max: 60000, until: '__cmwSteps().ready.ready' });
  const before = await ev('JSON.stringify(__cmwKeys().shapeIds)');
  await ev(`__cmwExample(1); 1`);
  const shown = await settled({ only: true, max: 10000, until: `!!document.querySelector('#toastHost .toast[data-undo]')` });
  ok(`${tag}: opening the example shows its message with Undo (control)`, shown.ok, null);
  const after = await ev('JSON.stringify(__cmwKeys().shapeIds)');
  ok(`${tag}: example 1's shapes are not example 2's (control)`, before !== after, before);
  await hyper();
  const m0 = info[tag + ' at once'] = await read();
  await sleep(SETTLE_MS); await frames();
  const m = info[tag] = await read();
  ok(`${tag}: the tall bar is open and the tour's lane shows (control)`, m.tall && !!m.lane && !!m.bar, { tall: m.tall, lane: m.lane, bar: m.bar });
  // (where the message stays, it rides up with the bar's slide: it is read once its place is settled)
  for (const [when, r] of short ? [['from the bar\'s second frame', m0], ['a second later', m]] : [['a second later', m]]) ok(`${tag}: ${when}, no message lies over the tour's lane or the bar`, !!r.lane && r.msgs.every((x) => !meets(x.box, r.lane) && !meets(x.box, r.bar)), { lane: r.lane, bar: r.bar, msgs: r.msgs });
  if (short) ok(`${tag}: the example's message, which the plane cannot hold, is gone`, m.inHost === 0, m.msgs);
  else ok(`${tag}: the example's message fits in the plane and stays (control)`, m.msgs.length === 1, m.msgs);
  if (!short) continue;
  // (under the bar, the rail's Undo key still undoes the example's opening, the drop having left the history as it was; its message, raised
  // under the bar, stays, and its Redo brings the example back)
  const at = await ev(`(() => { const b = [...document.querySelectorAll('.ph-undo, .ph-hundo')].find((e) => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden'); if (!b) return null; const r = b.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()`);
  ok(`${tag}: the phone shows an Undo key beside the open bar (control)`, !!at, at);
  if (at) await click(at[0], at[1]);
  const undone = await settled({ only: true, max: 10000, until: `JSON.stringify(__cmwKeys().shapeIds) === ${JSON.stringify(before)}` });
  ok(`${tag}: the Undo key, pressed under the bar, still undoes the example's opening`, undone.ok, { before, now: await ev('JSON.stringify(__cmwKeys().shapeIds)') });
  await frames(); await sleep(SETTLE_MS); await frames();
  const u = info[tag + ' undo under the bar'] = await read();
  const redo = await ev(`(() => { const b = [...document.querySelectorAll('#toastHost .toast .toast-act')].find((e) => e.getClientRects().length && getComputedStyle(e).visibility === 'visible'); if (!b) return null; const r = b.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, b.textContent]; })()`);
  ok(`${tag}: the Undo's message, raised under the bar, is still up a second later with its Redo`, u.msgs.length === 1 && !!redo, { msgs: u.msgs, redo });
  if (redo) await click(redo[0], redo[1]);
  const redone = await settled({ only: true, max: 10000, until: `JSON.stringify(__cmwKeys().shapeIds) === ${JSON.stringify(after)}` });
  ok(`${tag}: its Redo brings the example back`, !!redo && redone.ok, { after, now: await ev('JSON.stringify(__cmwKeys().shapeIds)') });
  // (a message raised under the bar is the answer to what was just done: it stays for its time)
  await ev(`__cmwToast('A fresh message raised under the bar'); 1`);
  await frames(); await sleep(SETTLE_MS); await frames();
  const f = info[tag + ' fresh under the bar'] = await read();
  ok(`${tag}: a message raised under the bar is still up a second later`, f.inHost === 1 && f.msgs.length === 1 && /fresh message/.test(f.msgs[0].words), f);
  await barX();
  if (dark || lang !== 'en') continue;
  // (a state message is kept out of sight while there is no room, and shows again once the bar closes. The construction chip is shown or
  // not just as with no message up: a message kept out of sight takes no room from it)
  await settled({ only: true, max: 30000, until: `!document.querySelector('#toastHost .toast')` });
  await hyper(); await frames();
  const s0 = info[tag + ' no message, bar open'] = await read();
  ok(`${tag}: with no message up and the bar open, the construction chip shows but for its own stepping aside for the bar (control)`, s0.inHost === 0 && s0.chipFree === 'visible', s0);
  await barX();
  await ev(`__cmwToast('Still preparing the glide', 'Retry', { sticky: true }); 1`);
  await frames(); await frames();
  await hyper(); await frames();
  const s1 = info[tag + ' sticky, bar open'] = await read();
  ok(`${tag}: a state message is kept, out of sight, while the plane has no room for it`, s1.inHost === 1 && s1.msgs.length === 0, s1);
  ok(`${tag}: the construction chip, beside a state message kept out of sight, is shown or not as with no message up`, s1.chip === s0.chip && s1.chipFree === s0.chipFree, { none: [s0.chip, s0.chipFree], kept: [s1.chip, s1.chipFree] });
  await barX(); await frames();
  const s2 = info[tag + ' sticky, bar closed'] = await read();
  ok(`${tag}: the state message shows again once the bar closes`, s2.msgs.length === 1 && /Still preparing/.test(s2.msgs[0].words), s2);
  // (a state message kept out of sight on the phone shows again when the window widens to a desktop's: no mark of the phone's lack of room is left)
  await hyper(); await frames();
  const s3 = info[tag + ' sticky, bar open again'] = await read();
  ok(`${tag}: the state message is out of sight again under the reopened bar (control)`, s3.inHost === 1 && s3.msgs.length === 0 && s3.noRoom, s3);
  await view(1280, 800, false, false);
  await settled({ only: true, max: 20000, until: `!document.documentElement.classList.contains('ph')` });
  await frames(); await frames();
  const s4 = info[tag + ' sticky, desktop'] = await read();
  ok(`${tag}: widened to 1280 × 800, the state message shows again and no data-no-room is left`, !s4.phone && !s4.noRoom && s4.msgs.length === 1 && /Still preparing/.test(s4.msgs[0].words), s4);
}
return { pass: fails.length === 0, fails: fails.slice(0, 60), info };
