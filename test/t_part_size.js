'use strict';
// node test/t_part_size.js : the size check of a split file's parts (eslint.config.js's closure processor, #3781). Each part is
// linted as the joined file it is part of, and its own size (max-lines: its SIZE_BUDGET entry, else the 1,500-line aim) is
// checked on its own text, parsed alone as the function body it is. Rows, through ESLint and the repo's config, on the last
// part of each split file but app (the parts whose text ends in the closure's top-level return):
// - the part as it is has no max-lines message and none that says its size could not be checked;
// - the part grown past its limit (lines of code put before its text) has the max-lines message;
// and, on made-up messages, the size check's filter (sizeMessages): max-lines' messages kept, a parse it could not make kept
// as an error on the part (unless the part's own messages already hold a fatal one), every other message dropped.
const path = require('path');
const fs = require('fs');
const { ESLint } = require('eslint');

const ROOT = path.join(__dirname, '..');
const config = require(path.join(ROOT, 'eslint.config.js'));
const PARTS = ['src/gl/07-inverse-api.js', 'src/figure/07-dialog.js', 'src/sound/05-hear.js', 'src/construct/06-export-keys.js', 'src/tour/04-panels.js'];
const AIM = 1500;
const UNPARSED = /the size check could not parse this part/;
let pass = 0, fail = 0;
const ok = (name, cond, got) => { if (cond) pass++; else { fail++; console.log(`FAIL ${name}: ${JSON.stringify(got)}`); } };

(async () => {
  const eslint = new ESLint({ cwd: ROOT });
  for (const part of PARTS) {
    const file = path.join(ROOT, part), text = fs.readFileSync(file, 'utf8');
    const [own] = await eslint.lintText(text, { filePath: file });
    const sizeOf = (r) => r.messages.filter((m) => m.ruleId === 'max-lines' || UNPARSED.test(m.message)).map((m) => `${m.line}: ${m.message}`);
    ok(`${part} as it is: no max-lines message and none that its size could not be checked`, sizeOf(own).length === 0, sizeOf(own));
    // (more lines of code before its text than any limit it has: the aim, or a SIZE_BUDGET entry, which is above the aim)
    const [grown] = await eslint.lintText('void 0;\n'.repeat(AIM * 3) + text, { filePath: file });
    const ml = grown.messages.filter((m) => m.ruleId === 'max-lines');
    ok(`${part} grown past its limit: max-lines reports it`, ml.length === 1, sizeOf(grown));
  }
  ok('eslint.config.js gives its size check\'s message filter (sizeMessages)', typeof config.sizeMessages === 'function', typeof config.sizeMessages);
  if (typeof config.sizeMessages === 'function') {
    const S = config.sizeMessages;
    const parse = { fatal: true, severity: 2, line: 9, message: 'Parsing error: \'return\' outside of function' };
    const lines = { ruleId: 'max-lines', severity: 1, line: 1, message: 'File has too many lines (1600). Maximum allowed is 1500.' };
    const other = { ruleId: 'no-unused-vars', severity: 2, line: 3, message: 'x is defined but never used' };
    const got = S([parse, lines, other], []);
    ok('sizeMessages keeps max-lines and a parse it could not make, and drops the rest', got.length === 2 && got.some((m) => m.ruleId === 'max-lines') && got.some((m) => m.fatal), got);
    const f = got.find((m) => m.fatal);
    ok('a parse the size check could not make is an error on the part, saying so', !!f && f.severity === 2 && UNPARSED.test(f.message) && f.line === 9, f);
    ok('one the part\'s own messages already hold (a fatal one) is not reported twice', S([parse], [{ fatal: true, line: 9 }]).length === 0, S([parse], [{ fatal: true, line: 9 }]));
  }
  console.log(`t_part_size: ${pass}/${pass + fail} passed`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.log('FAIL t_part_size threw ' + (e && e.stack)); process.exit(1); });
