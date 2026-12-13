// The Examples menu clamps each blurb to two lines. Where a blurb's text is cut (its height or its width overflows its box),
// the blurb's own title is the whole description, as the DOM holds it, and the item has none (its accessible name already holds the blurb, which a title on the item would have a screen reader read again); where it fits whole, neither has a title. In en, ru and it,
// at 1024 and 1440 px, the menu open on the steps view (ci/suite_views.js): at least 5 blurbs cut in each (the count says the
// walk read them), at least 5 whole, and none cut without its title, and no item with a title of its own. A command file for a CDP daemon (test/cdp_kit README);
// prints { pass, fails, info }.
const PORT = (typeof process !== 'undefined' && process.env.CMW_PORT) || (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const fails = [], info = {};
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); };
const MIN = 5;
for (const lang of ['en', 'ru', 'it']) for (const [w, h] of [[1024, 768], [1440, 900]]) {
  const tag = `${lang} ${w}`;
  await view(w, h, false, false);
  await go(`http://localhost:${PORT}/test.html?view=steps&lang=${lang}&ns=ebt${w}${lang}${Date.now() % 100000}`);
  await settled({ max: 30000, until: 'typeof __cmwSteps === "function" && !!document.getElementById("examplesBtn")' });
  await ev(`document.getElementById('examplesBtn').click(); 1`);
  await settled({ max: 10000, until: '!!document.querySelector("#popHost .examples .ex-blurb")' });
  const items = info[tag] = await ev(`[...document.querySelectorAll('#popHost .examples .ex-item')].map((b) => {
    const bl = b.querySelector('.ex-blurb'), whole = (bl.textContent || '').trim();
    return { name: (b.querySelector('.ex-name') || {}).textContent, whole, title: bl.title || '', itemTitle: b.title || '', cut: bl.scrollWidth > bl.clientWidth + 1 || bl.scrollHeight > bl.clientHeight + 1 };
  })`);
  const cut = items.filter((x) => x.cut), fit = items.filter((x) => !x.cut && x.whole);
  ok(`${tag}: at least ${MIN} blurbs are cut by the clamp`, cut.length >= MIN, cut.length);
  ok(`${tag}: at least ${MIN} blurbs fit whole`, fit.length >= MIN, fit.length);
  ok(`${tag}: every cut blurb has the whole description as its own title`, cut.every((x) => x.title === x.whole), cut.filter((x) => x.title !== x.whole).map((x) => x.name));
  ok(`${tag}: no item carries a title of its own (a screen reader would read the blurb twice)`, items.every((x) => !x.itemTitle), items.filter((x) => x.itemTitle).map((x) => x.name));
  ok(`${tag}: a blurb that fits whole has no title`, fit.every((x) => !x.title), fit.filter((x) => x.title).map((x) => x.name));
  info[tag] = { cut: cut.length, fit: fit.length };
}
return { pass: fails.length === 0, fails: fails.slice(0, 40), info };
