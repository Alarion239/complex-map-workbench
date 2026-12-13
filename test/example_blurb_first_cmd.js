// The Examples menu clamps each blurb to two lines, so the first sentence of a blurb must stand alone within two lines: what an
// example shows is read whole, and what is cut is only what follows. In en, ru and it, with the menu open at 1024 and 1440 px on
// the steps view (ci/suite_views.js), each blurb's first sentence (up to the first full stop followed by a capital letter, a quote or a bracket, or the end, so a factorial «n! grows» does not end it) is laid out in a
// copy of its box with no clamp, and it must be at most two lines. At least 20 blurbs are read in each (the count says the walk
// read them). A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, info }.
const PORT = (typeof process !== 'undefined' && process.env.CMW_PORT) || (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const fails = [], info = {};
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); };
const MIN = 20;
for (const lang of ['en', 'ru', 'it']) for (const [w, h] of [[1024, 768], [1440, 900]]) {
  const tag = `${lang} ${w}`;
  await view(w, h, false, false);
  await go(`http://localhost:${PORT}/test.html?view=steps&lang=${lang}&ns=ebf${w}${lang}${Date.now() % 100000}`);
  await settled({ max: 30000, until: 'typeof __cmwSteps === "function" && !!document.getElementById("examplesBtn")' });
  await ev(`document.getElementById('examplesBtn').click(); 1`);
  await settled({ max: 10000, until: '!!document.querySelector("#popHost .examples .ex-blurb")' });
  const rows = await ev(`[...document.querySelectorAll('#popHost .examples .ex-item')].map((b) => {
    const bl = b.querySelector('.ex-blurb'), whole = (bl.textContent || '').trim(), m = /^[\\s\\S]*?[.!?](?=\\s+[A-ZА-ЯЁÀ-Ý«(]|\\s*$)/u.exec(whole), first = m ? m[0] : whole;
    const c = bl.cloneNode(false); c.textContent = first; c.style.cssText = 'display:block;-webkit-line-clamp:none;max-height:none;overflow:visible;position:absolute;visibility:hidden;width:' + bl.getBoundingClientRect().width + 'px';
    bl.parentNode.appendChild(c);
    const lines = Math.round(c.getBoundingClientRect().height / parseFloat(getComputedStyle(bl).lineHeight));
    c.remove();
    return { name: (b.querySelector('.ex-name') || {}).textContent, lines, first: first.slice(0, 50) };
  })`);
  ok(`${tag}: at least ${MIN} blurbs were read`, rows.length >= MIN, rows.length);
  ok(`${tag}: every first sentence was laid out (a line count of at least 1)`, rows.every((x) => x.lines >= 1), rows.filter((x) => !(x.lines >= 1)));
  const long = rows.filter((x) => x.lines > 2);
  ok(`${tag}: every blurb's first sentence stands alone within two lines`, long.length === 0, long);
  info[tag] = { read: rows.length, over: long.length };
}
return { pass: fails.length === 0, fails: fails.slice(0, 40), info };
