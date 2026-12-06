// The touch long press of the plane, written once. In a suite:
//   const lp = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'long_press_kit.js'), 'utf8'))({ send, settled, sleep });
// The page's long press is a timer (450 ms with the plane menu, `HOLD_MS` in src/app/14-interaction.js) that a slow page runs late, and
// a release or a slide made before it has fired is a tap or a pan. The page shows when it has fired: the ring is full (`.pm-ring.full`).
// So a press holds the finger down until the ring is full, never for a time, and what the suite then reads is whether it was:
//   ringFull(max): waits, with the finger down, for the ring to be full (at most `max` ms, HOLD_MAX_MS by default); answers whether it
//     is. For a caller that makes its own touches (its own touch events, a slide round a point) after the hold.
//   longPress(x, y, { before, after, opens, max }): the finger goes down at (x, y); `before` [dx, dy] slides it that far before the
//     ring is waited for (a pan first); the ring is waited for; `after` [dx, dy] slides it that far with the ring full (a probe); both
//     are offsets from (x, y), not from each other (a press that uses both has its finger jump back from `before`'s end);
//     the finger lifts; and what the release does is waited for: a plane menu (`opens`), or the ring gone (nothing); `max` bounds each
//     wait (a page kept busy takes longer than HOLD_MAX_MS). Answers
//     { ring, end }, each wait's ok: a ring that never filled is a `ring` false, which a row about what a long press does
//     must hold (else it passes on a press that was no long press at all, as a slide with no ring is a pan).
//   HOLD_MAX_MS, RING_FULL, NO_RING and MENU_OPEN: the bound and the conditions, for a caller that waits on them itself.
({ send, settled, sleep }) => {
  const HOLD_MAX_MS = 30000;
  const RING_FULL = `!!document.querySelector('.pm-ring.full')`;
  const NO_RING = `!document.querySelector('.pm-ring')`;
  const MENU_OPEN = `!!document.querySelector('#popHost .pop.menu.pm')`;
  const touch = (type, x, y) => send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
  const slide = async (x, y, d) => { for (let i = 1; i <= 6; i++) { await touch('touchMove', x + (d[0] * i) / 6, y + (d[1] * i) / 6); await sleep(16); } };
  const ringFull = async (max = HOLD_MAX_MS) => (await settled({ until: RING_FULL, only: true, max })).ok;
  const longPress = async (x, y, { before = null, after = null, opens = false, max = HOLD_MAX_MS } = {}) => {
    await touch('touchStart', x, y);
    if (before) await slide(x, y, before);
    const ring = await ringFull(max);
    if (after) await slide(x, y, after);
    await touch('touchEnd');
    const end = (await settled({ until: opens ? MENU_OPEN : NO_RING, only: true, max })).ok;
    return { ring, end };
  };
  return { HOLD_MAX_MS, RING_FULL, NO_RING, MENU_OPEN, ringFull, longPress };
}
