// A GLSL source's functions read as text: what test/t_glsl_logs.js (in node) and steps_mk_logs_cmd.js (on a page's
// stages) count call sites with. An expression for eval, as pixel_diff.js is:
// `const { body, sites } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'glsl_fn.js'), 'utf8'))`.
// - body(src, name): the text of the function named name in src (between its opening line and its closing brace at the
//   start of a line), or null when src has none;
// - sites(text, fn): the call sites of fn in text.
(() => {
  const body = (src, name) => {
    const m = new RegExp(`^(?:vec[24]|float|int|bool) ${name}\\([^\\n]*\\{\\n`, 'm').exec(src);
    if (!m) return null;
    const rest = src.slice(m.index + m[0].length);
    return rest.slice(0, rest.search(/^\}/m));
  };
  const sites = (text, fn) => (text.match(new RegExp(`\\b${fn}\\(`, 'g')) || []).length;
  return { body, sites };
})()
