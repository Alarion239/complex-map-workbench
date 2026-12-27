// The command palette in a suite: open it, type a query, read its rows, pick a row by its label. An expression for eval in a
// suite (the suite's own ev, key, clickSel and settled are used; ok is optional):
// `const PAL = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'palette_kit.js'), 'utf8'))({ ev, key, clickSel, settled, ok });`
//   PAL.open(opener, { wait })       closes an open palette, presses the opener (#cmdBtn, or e.g. '#svStrip .sv-add'); false if
//                                    the press found no element
//   PAL.type(q, { wait })            sets #palInput's value and dispatches its input event
//   PAL.read({ limit, groups })      the labels of the first `limit` rows of #palList; with groups, the group headers too,
//                                    each as '#' + its text
//   PAL.rowsOf(list)                 a read list without its group headers
//   PAL.search(q, { opener, limit, groups, wait })   open + type + read (null when the opener was not found)
//   PAL.highlight(list, label, { wait })   ArrowDown as many times as the label's row is below the first, `wait` after each;
//                                    -> { found, index }; a label that is not in the list presses nothing
//   PAL.pick(q, label, { opener, limit, wait, enter, name })   search + highlight + Enter (enter: false leaves the row
//                                    highlighted); -> { found, index, rows }; a label that is not among the rows fails the row
//                                    `name` through ok and presses neither ArrowDown nor Enter
// `wait` is what a suite settles with after each step: a function; the default is settled({}) (a state, not a sleep).
({ ev, key, clickSel, settled, ok }) => {
  const defaultWait = () => settled({});
  const rowsOf = (list) => (list || []).filter((x) => x[0] !== '#');
  const type = async (q, o = {}) => {
    await ev(`(() => { const i = document.getElementById('palInput'); i.value = ${JSON.stringify(q)}; i.dispatchEvent(new Event('input')); return 1; })()`);
    await (o.wait || defaultWait)();
  };
  const open = async (opener = '#cmdBtn', o = {}) => {
    await ev(`document.querySelector('.pop.palette') ? 1 : 0`) && await key('Escape');
    const r = await clickSel(opener);
    await (o.wait || defaultWait)();
    return typeof r !== 'string';
  };
  const read = ({ limit = 6, groups = false } = {}) => ev(groups
    ? `[...document.querySelectorAll('#palList .pal-group, #palList .pal-item')].slice(0, ${limit}).map((e) => e.classList.contains('pal-group') ? '#' + e.textContent : e.querySelector('.pal-label').textContent)`
    : `[...document.querySelectorAll('#palList .pal-item')].slice(0, ${limit}).map((e) => e.querySelector('.pal-label').textContent)`);
  const search = async (q, o = {}) => {
    if (!(await open(o.opener, o))) return null;
    await type(q, o);
    return read(o);
  };
  const highlight = async (list, label, o = {}) => {
    const index = rowsOf(list).indexOf(label);
    if (index < 0) return { found: false, index };
    for (let k = 0; k < index; k++) { await key('ArrowDown'); await (o.wait || defaultWait)(); }
    return { found: true, index };
  };
  const pick = async (q, label, o = {}) => {
    const rows = await search(q, o);
    const h = await highlight(rows, label, o);
    if (!h.found) {
      if (ok) ok(o.name || `the palette lists the row "${label}" for "${q}"`, false, rows);
      return { found: false, index: h.index, rows };
    }
    await (o.wait || defaultWait)();
    if (o.enter !== false) { await key('Enter'); await (o.wait || defaultWait)(); }
    return { found: true, index: h.index, rows };
  };
  return { open, type, read, rowsOf, search, highlight, pick };
}
