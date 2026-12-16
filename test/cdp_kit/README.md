# Headless Chrome harness (real WebGL2 via ANGLE Metal; on Windows ANGLE Direct3D 11; on Linux lavapipe through ANGLE Vulkan where installed, else SwiftShader: renderer.js)

On Windows (or anywhere without zsh) use `node test/<you>_cdp/q.js /path/to/cmd.js` in place of `q.sh`; `CHROME_BIN`
overrides the browser's path, `CMW_ANGLE` its ANGLE back end, `CMW_CHROME_ARGS` adds flags (ci/README.md) and `CMW_DPR`
sets the device pixel ratio `view()` emulates (1 by default; 2 as on the Mac's screen). CI runs
every suite this way, each in a fresh copy on its own port: `node ci/browser.js` (ci/README.md, Browser suites).

The in-app Browser pane currently has no WebGL2, so GPU views must be tested here.

1. Copy this folder to your own directory: `cp -R test/cdp_kit test/<you>_cdp` (never share a folder: the queue is per folder).
2. Start the daemon in the background: `node test/<you>_cdp/cdpd.js` (Bash run_in_background). Wait for `test/<you>_cdp/q/READY`.
3. Run a command file: `test/<you>_cdp/q.sh /path/to/cmd.js` prints the JSON result. The file is the BODY of an async
   function with these helpers in scope: `ev(expr)` (evaluate in the page, returns the value; a promise the expression returns is awaited, and a rejection or a promise still pending after the timeout answers `{ __exc }`), `evJson(expr)` (ev of an expression that answers a JSON string, parsed; a page exception or a non-string answer throws an Error that names the expression and the exception), `nav(url)` (navigates and waits for the load event, for the app's page its start-up and quiet, and through the reload of a `#cmw=` link: a suite does not sleep after it, and `test/t_nav_waits.js` fails on a fixed wait straight after `nav(`, unless a `nav-sleep: <why>` comment says what only time can show),
   `view(w, h, dark, mobile)`, `shot(name, clip?)` (PNG saved to `<folder>/shots/<name>.png`, view it with Read),
   `key(k, mods)` (mods: 1 Alt, 2 Ctrl, 4 Meta, 8 Shift; a real key, through the browser's input), `escIn(css)` (Escape dispatched in the page on the element css finds, or the focused one for null, cancelable and bubbling as a real key is; answers whether a handler took it, `defaultPrevented`), `type(text)`, `click(x, y)`, `move(x, y)`, `drag(x0, y0, x1, y1, n, dt, rel)` (rel `{ x, y, moves }`: the release point and how many of the n moves are sent),
   `clickSel(css)`, `center(css, { min, shown })` (the centre [x, y] of the first match, null where it is absent or not laid out; `min` px: also null where it is smaller; `shown`: the first match that is laid out and has an offsetParent), `clickId(id)` (clicks the element with that id: false where there is none, true after the click), `toggleId(id)` (clicks a checkbox or switch by id: null where there is none, else its checked state after the click), `choose(css, value)` (the steps view's Speed or Order button set through its menu), `load(ns, state, extra, view, { limitMs, stallMs, origin })` (writes a saved state for ?ns=<ns>, opens the app and waits until it has built the saved chain; throws after `limitMs`, 60 s, naming the page's state when it is not ready, and opens a stalled document again after `stallMs`, 15 s; `origin` names another server for the pages),
   `loadView(view, ns, state, { lang })` (the same, with the app's first load in 'classic' or 'steps' whatever the pin is; with no
   view, in the pinned view), `seed(ns, state)` (only the saved state, written from the helper page), `isSteps()` (whether the page
   shows the steps view), `exampleNames()` (the examples' English names in the order `__cmwExample(i)` opens them),
   `logs()` (console + exceptions
   since the last call; the daemon's own `cdp` entries name the navigations and crashes it saw), `forgetCause()` (forgets the last one, for a check that a failure with none says so; a call the page went under fails with `[method: the event that came first]` appended), `send(method, params)` (raw CDP; the scripts a command file adds with `Page.addScriptToEvaluateOnNewDocument` are removed when the file ends, `added_scripts.js`, so a later command file's pages never run them), `browserTrace(categories)` (starts a trace of the browser in those categories and answers `stop()`, which ends it and answers its events), `sleep(ms)`.
   Instead of a fixed sleep (#504): `go(url)` navigates and waits for the page's load event (a change of the hash
   alone fires none: `go` then waits its 15 s and logs it, so use `nav` or `ev` for that; a document whose body stops arriving
   is opened again after 5 s, at most twice; a `#cmw=` link's document is reloaded the same way only while the page still has the hash (the
   app has not read the link yet), and its second document, which its open reloads into, is never opened again: a navigation then would find the
   saved figure and ask instead of opening it; `go` waits on that one for its limit and logs the stall). A suite that sends `Page.navigate` itself has none of this: `test/t_raw_navigates.js` counts those sites against `test/raw_navigates_baseline.json`, so open a page with `go` / `load` / `loadView`, or give a `raw-navigate: <why>` reason; `settled({ until, floor,
   max, panes, faces })` waits until two animation frames find the page loaded, neither pane's GPU frame pending or
   compiling, nor the left pane fading a glide's last carried frame into the plane's (unless `panes: false`), no finite animation running and `until` (an expression) true, at most `max` ms
   (8000), and answers `{ ok, ms, busy }` (a wait that ran out on running finite animations adds `anims`: up to five, each with its `name`, `id`, `target`, `duration`, `iterations` and `currentTime`, and the fault's text lists them); with `faces: true` it also waits for the page's font faces to land (the layout is flushed first: a face is requested when its text is laid out).
   A document still loading `LOAD_GRACE_MS` (5 s) after its DOMContentLoaded, with the app's hooks up, and a request nothing answers (a script, sheet, preload, non-lazy image, iframe, object or embed with no resource entry yet: a CDN that hangs where it would refuse; `holdCdn(true)` and `holdSheet(ms)` hold one): the wait then goes on the page's own state, the answer's `hung` names the unanswered scripts and sheets, the log warns, and the suite's result lists it as `kitHung` (`ci/browser.js` prints it, not gated). A document with no DOMContentLoaded or no hooks, or one whose every listed request has answered (a slowed CPU), stays `loading` to the end of the wait.
   `animDescribe` is the page-side source of the describer behind `settled`'s `anims` (a running finite animation named by its animation or property, target, duration, iterations and currentTime), for a suite's own `ev` (`${animDescribe}`).
   `reloaded(old, readyExpr, { limitMs })` waits for the page a reload brings: a document other than the one that began at `old` (its
   `performance.timeOrigin`, read before the reload was asked for), loaded, with `readyExpr` true (one that throws is not true yet); a call the
   reload cuts off is asked again, any other error is thrown, and after `limitMs` (20 s) it throws naming what is missing.
   `injectGone(n)` makes the next `n` probes of `reloaded` fail with the page-gone error, to check that it asks again; `goneLeft()` says how
   many are unconsumed (each command file starts with none).
   A frame held with `__cmwSteps({ x })` (a scrub not let go) keeps `__cmwSteps().moving` true on every surface, plane, Sphere
   and Landscape alike: never wait on `!__cmwSteps().moving` after a held `x`. The wait for a held frame is
   `__cmwSteps().ready.ready` (the frame's programs linked and warm) as `settled`'s `until`, with its pane checks left on.
   A glide run to its end (`go`) does end with `moving` false.
   A key pressed in the page by `new KeyboardEvent('keydown', …)` is cancelable only when asked: the `preventDefault` of the
   handler that takes it is lost, and a later handler that reads `defaultPrevented` acts as no person's key would make it (an
   Esc on a focused menu item closes the menu and, with it, the message under it, #3664; a real Esc closes the menu alone). To
   press a key as a person does, use `key()`; to press Escape in the page on a given element, `escIn(css)`
   (test/kit_escape_cmd.js shows the three side by side).
   window.__qa (qa_inject.js) has helpers: lamps(), state(), toasts(), frames(ms), txt(sel), vis(sel).
   Every page opens in the steps view (pin_view.js, #443): add `&view=classic` to the URL for the classic view (or run with `CMW_VIEW=classic`).
4. Always open the app as http://localhost:8793/test.html?ns=<your-name> (namespaced storage).
5. Stop the daemon at the end: `touch test/<you>_cdp/q/QUIT`.
