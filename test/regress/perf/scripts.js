'use strict';
// The perf runner's node scripts: every .js file in this folder but inject.js (the page code injected into the app) and the
// *_cmd.js command files a CDP daemon runs. test/t_size_budget.js and test/t_regress_steps.js read this list.
const fs = require('fs');

const runnerScripts = () => fs.readdirSync(__dirname).filter((f) => f.endsWith('.js') && f !== 'inject.js' && !f.endsWith('_cmd.js')).sort();

module.exports = { runnerScripts };
