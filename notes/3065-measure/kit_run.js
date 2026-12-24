#!/usr/bin/env node
'use strict';
// Runs a tool with the renderer kit's lavapipe environment, as ci/browser.js resolves it (test/cdp_kit/renderer.js, through
// ci/gate.js's lavapipeEnv for launchers that read only CMW_ANGLE and CMW_CHROME_ARGS): node notes/3065-measure/kit_run.js <tool> [args]
const path = require('path');
const { spawnSync } = require('child_process');
const ROOT = path.resolve(__dirname, '..', '..');
const { resolveRenderer } = require(path.join(ROOT, 'test', 'cdp_kit', 'renderer.js'));
const { lavapipeEnv } = require(path.join(ROOT, 'ci', 'gate.js'));
const env = Object.assign({}, process.env, lavapipeEnv(Object.assign({}, process.env, { CMW_CHROME_ARGS: process.env.CMW_CHROME_ARGS || '--no-sandbox' }), resolveRenderer));
console.log(`[kit_run] CMW_ANGLE=${env.CMW_ANGLE} CMW_CHROME_ARGS='${env.CMW_CHROME_ARGS}' VK_ICD_FILENAMES=${env.VK_ICD_FILENAMES} GALLIUM_OVERRIDE_CPU_CAPS=${env.GALLIUM_OVERRIDE_CPU_CAPS} CHROMIUM_WEBGL_RENDERER='${env.CHROMIUM_WEBGL_RENDERER}'`);
const r = spawnSync(process.execPath, process.argv.slice(2), { cwd: ROOT, env, stdio: 'inherit' });
process.exit(r.status == null ? 1 : r.status);
