# Working on this repository with Claude

Several Claude agents work here at the same time, in two teams: Alexander's and Pietro's. Everything reaches `main`
through **waves**. Follow this file so that two agents never work on the same issue and every change lands through
the same gate.

**The wave board** is issue #236. Before you start, read its first lines (the concurrency budget, Needs Alexander and
the Roles line, which names the session holding each role) and its Now section. Where the board and this file differ,
this file wins.

**Usage is the limit.** All sessions on one account share its 5-hour usage window, and every call re-reads the
session's whole context. A session's size is what it costs: keep contexts small, keep issue work in subagents and
state in files and PR bodies, and send fewer messages.

**If a lead started you as a subagent:** §1, §3a, §5 and §6 belong to your lead, not to you. Do only what your brief
asks, in the worktree it names. Commit on your issue's branch (merging the integration branch into it is part of your
work), but make no claims, pushes, PRs, labels or GitHub comments, do not read the board, and send no messages. If the
brief does not settle a question, a step is refused, or you see a usage warning, stop and put it in your report.

## 0. Who does what
Each team has the same hierarchy. Use the cheapest model that does a task well: Sonnet for well-scoped UI, test,
docs, merge-up, translation, flake and tooling work; Opus at high effort for numerical, shader, cross-cutting and
architectural work. Quality comes first: when in doubt, Opus. The board's Roles line gives each standing session's
model, which its orchestrator sets.

- **One orchestrator**, a Claude session at maximum effort, **coordinates and does no issue work itself**. It:
  - reads the issues, the board, the PRs and their State sections, and decides what to do next;
  - staffs the leads (below), gives each one its area with the context it needs, and answers decisions, disputes and
    blocks;
  - keeps the **concurrency budget**: a number of slots on the board's first line. A working standing session takes
    one slot, and so does each subagent it runs. The orchestrator gives each lead its slots; to slow down, it lowers
    the numbers, and nobody starts a subagent beyond them. Until the board shows a number, a lead runs one subagent at
    a time;
  - keeps the board current, including Needs Alexander (§5), and its task list to ten open items or fewer: every
    subagent it starts receives that list.

  When something breaks, it diagnoses only as far as needed to brief a lead, and the lead's subagent writes the fix.
- **Leads** are standing sessions, each owning an **area** (the issues its orchestrator gave it, listed on the board).
  **Each issue runs in its own subagent** (the Agent tool, or a Workflow when the issue has parts that can run in
  parallel), started fresh inside the lead's session. The lead:
  - claims the issue on GitHub and owns its branch and PR;
  - gives each subagent its own git worktree of the issue's branch (`git worktree add ../wt-<issue> <branch>`, or the
    Agent tool's worktree isolation) and never runs two subagents in one checkout. Timing runs of one subagent never
    overlap another's browser suites;
  - briefs the subagent: the issue, the branch and worktree, the rulings that apply, the commands to run, and what
    done means; and chooses its model (and its effort, where the tool sets one);
  - reads the subagent's report, not its file dumps, checks the result, pushes, and sends the messages;
  - keeps each PR's state in its body (§2), so that the lead's own context stays small and any session can take over;
  - keeps its own task list to ten open items or fewer.
- **Reviewers** are standing sessions with one role each: **standards** (CONTRIBUTING's Code rules and Review
  checklist), **reuse** (CONTRIBUTING's reuse checks), **bars** (timing bars, test rows, raises and paired runs),
  **test design** (test rows and failing-test-first runs), **eyes** (screenshots: collisions, centring, clipping,
  targets; #470), **ux** (design and accessibility) and **perf** (a Mac GPU reading for renderer and maths changes,
  taken after landing: see the Mac GPU runner below).
  One session may hold several roles; the Roles line says which. A reviewer runs reproductions and mechanical checks
  in subagents; the verdict is its own.
- **The issue agent** (a standing session of Alexander's team, Sonnet) keeps the issue list:
  - it files issues for what anyone notices but should not do now (any agent may ask it, or file the issue
    directly);
  - it deduplicates, links related issues and researches them, including on the web, for example for
    performance;
  - it proposes the next issues to staff: which go together, in what order, how big each is, and which model suits
    each.
- **The train conductor** (Alexander's team, Sonnet) runs the gate for each train Alexander's orchestrator cuts (§4).
- **Gate runners** (Alexander's team, Sonnet) each run one part of the gate on a trial and report to the conductor.
- **Every standing session** (lead, reviewer, conductor, runner) is replaced at least daily, and sooner when its
  orchestrator sees it above about 300k tokens of context. It brings its PRs' State sections up to date, sends its
  orchestrator one note (open PRs, claims, questions pending), and stops; the orchestrator starts the successor from
  that note and this file. Claims carry over: the successor comments `Taking over from <agent>` on each issue. No
  `handoff` label, and nothing is released.
- **Alexander's orchestrator owns the trains, the waves and the runs**, on Alexander's account (Alarion239), which has
  the most usage and the permissions on runs:
  - it cuts the trains from ready PRs of both teams and lands each green train by moving the integration branch to the
    trial commit the gate passed (`git push origin <trial sha>:claude/funny-darwin-l5uis3`);
  - it opens each wave PR into `main`. Its head is the last green trial, and its gate is that train's gate, plus a GPU
    run when the wave needs one (Alexander starts those); if anything landed after that train, the conductor gates
    the wave PR's head as a train of its own;
  - it merges into `main` and deploys the release.

  Pietro's team pushes PRs into the integration branch, checked on its own machines, and asks on the board for train
  slots and for anything that needs a full gate or a GPU run.
- **Pietro's orchestrator** runs its leads the same way. It talks to Alexander's orchestrator on the wave board
  and in PR comments.
- **Product decisions belong to Alexander**, who has delegated them to his orchestrator. Ask on the issue and add the
  label `needs-alexander`; Alexander's leads also send their orchestrator BLOCKED, and Pietro's team names the issue in
  a board comment. Alexander's orchestrator settles it (with a consultant subagent when it cannot decide), posts the
  decision on the issue and removes the label. Pietro decides their own areas (sound, Italian, the Windows GPU runner).
- **Security findings and permission approvals go to Alexander himself** (§5).
- **The Mac GPU runner (`mac-gpu`)** is Alexander's: report a problem with it in an issue labelled `mac-runner`, which
  Alexander's local agent on the Mac picks up. **A Mac row confirms; it holds no landing or release** (a consultant's
  ruling on Alexander's delegation, #2787):
  - a change that draws the exact picture on the gate's renderer, costs nothing there (or gains) and has a one-line
    off switch lands, and its row runs afterwards;
  - a picture that only a GPU could show wrong lands in its exact-by-construction form, and the row decides the
    cheaper form later;
  - a real cost on the gate's renderer is answered by the PR's own fallback, judged on the gate's renderer, with no
    row;
  - what lands this way is named "not yet read on Metal" in its release's board entry, and a red row flips its switch
    in the next train;
  - a new row is queued only when a named decision waits on it and no reading on the gate's renderer can make it. It
    replaces any older row on the same question.

Terms: a **ruling** is a reviewer's or orchestrator's answer to a question the written rules do not settle, posted as
a PR comment. A **Δ** is a review of only what changed since that reviewer's last verdict. The **base** of a trial is
the integration head it was built on. A **HOLD** is the orchestrator's message to stop now (§6).

## 1. Claim an issue before you start
- Take an open issue that nobody has claimed:
  - no claim comment on it;
  - no open PR that names it (`Fixes #N` or `Part of #N`);
  - not assigned to a person. #60 and #169 are Pietro's; #62 and the real-phone checks are Alexander's.
- Claim it with one comment on the issue: `Claimed by <team> (<agent>): <one-line plan>`. The team is "Alexander's
  team" or "Pietro's agent". Claims live only on the issue. If you stop, say so in a comment.
- A new idea gets an issue first, then a claim.
- A claim with no activity for a day can be taken over, after asking on the issue.

## 2. Branch and pull request
- Branch from the integration branch `claude/funny-darwin-l5uis3`, not from `main`. One issue per branch and per PR.
- Open the PR as a **draft into `claude/funny-darwin-l5uis3`**. Its body says `Fixes #N` (or `Part of #N`), what
  changed and what you ran.
- The body ends with a **State** section. Only the lead edits the body; it copies each verdict in with its link:

  ```
  ## State
  head: <sha> · integration merged: <sha>
  runs at head: unit ✓ · lint ✓ · ruff ✓ · shards ✓ · standards ✓ · <suite> 3/3 …
  pre-flight: <suites the train should run first>
  flags: none | <suspect row, ready/warm-up path change, new timing bar>
  rulings: <links>
  reviews: standards 🟢 <sha> <link> · bars 🔴 <sha> <link> …
  🟡 fixed: <commit> for <link> …
  Δ rounds: N · rulings: N
  left: …
  ```
- Merge the integration branch into your branch when you resume work on it, before READY, and when the conductor
  names a conflict; not after every landing. Use merge commits. Never rebase or force-push a branch someone else may
  have.
- Translations: edit only `tools/ru_extra.json` and `tools/it_table.json`, then regenerate:
  - `python3 tools/make_ru_table.py --strict`
  - `python3 tools/make_it_table.py`

  On a conflict, merge the two JSON files key by key and regenerate. Never hand-merge `src/i18n_*.js`. The later tables of
  `notes/i18n/ru/` (phase 2b's and the versioned rounds') are history: to change a string one of them holds, put its key in
  `tools/ru_extra.json` and delete the table's entry; a key held by both fails `--strict` and `--check` (`IN BOTH`).
  `tools/ru_extra.json` overrides the base inventory tables (`chrome.json`, `math.json`, `guide-tour.json`) without an edit there.
- New browser suites go into `ci/browser_shards.js`. Any not listed there run in its catch-all shard. New GLSL test
  chains go at the end of their list, so no other chain changes part.

## 3. Check it yourself, then ask for review
- Run what your change touches, as `CONTRIBUTING.md` and `ci/README.md` describe. Follow `CONTRIBUTING.md`'s Code
  rules (comments describe the code as it is now, never its history) and its Review checklist:
  - `node ci/unit.js`;
  - the lint ratchet: `npx eslint -f json -o eslint.json .; npm run -s typecheck > tsc.txt; node ci/lint_ratchet.js check eslint.json tsc.txt`. It must not go up;
  - `ruff check`;
  - `node ci/browser_shards.js check`;
  - `node ci/standards.js --ref origin/claude/funny-darwin-l5uis3 --block`;
  - for shader changes, the GLSL pages paired with the integration head (`node ci/glsl.js --filter … --ref …`).
- **Evidence for READY**, all at one head that has merged the current integration head:
  - each suite the PR adds or changes: `node ci/browser.js --only <file>` 3 times (this runs every variant
    `ci/browser_suites.js` registers for it);
  - up to five other suites of its shard that use the code it changes, named in the State section, once each;
  - the checks above.

  A suite run once, or on an older base, is not evidence.
- **Measure on the gate's renderer:** llvmpipe, Vulkan 1.4.318, which is Ubuntu's `mesa-vulkan-drivers`
  25.2.8-0ubuntu0.24.04.5. A new container may ship only another lavapipe (`/opt/lavapipe`): install the package once
  (`apt-get install -y mesa-vulkan-drivers=25.2.8-0ubuntu0.24.04.5`, after `apt-get update` if apt lacks it) and check
  that the first line of `ci/browser.js` says `drawn by: … Vulkan 1.4.318`. A number drawn by anything else is not
  evidence.
- **Timing bars** are derived as CONTRIBUTING.md's Test bars and rows says: at least 6 quiet runs on the head being
  landed, gate and trial runs included, in the form its table gives. Runs of the suite's whole shard (`node
  ci/browser.js --shard <id>`; `node ci/browser_shards.js list <id>` shows a shard) count; quiet single-suite runs
  alone don't. A new row without enough runs lands as a reported-only TIMING row until the gate runs exist, and the
  lead makes it gating then. An existing gating row is never demoted. What that section lists under "What needs the
  bars reviewer" goes to bars; a raise always states its reason.
- **Tests run on our own machines, not on GitHub** (Alexander's rule, #2379). The Gate, Lint and GPU gate workflows
  run only by hand, and only Alexander starts one. Never dispatch, re-run or label a PR to start a workflow.

## 3a. Review
- **Who reviews:** every PR gets standards and reuse. It also gets bars when it adds or changes a timing bar, a test
  row's threshold or a raise; test design when it adds or changes test rows; eyes and ux when it changes what the page
  shows; perf when it changes the renderer or the maths.
- **READY:** Alexander's leads send READY directly to those reviewers (the Roles line names their sessions), with the
  head; the PR stays a draft. Pietro's leads post `READY <head sha>: <roles>` as a PR comment and name the PR in one
  board comment; Alexander's reviewers answer on the PR unless Pietro's team names its own.
- Each reviewer posts its verdict as a PR comment that starts `<role> 🟢|🟡|🔴 at <sha>`, and answers the lead in
  one line. It does not edit the PR body. Disputes go to the lead's orchestrator.
- **Verdicts:** 🔴 blocks; 🟡 does not. A verdict with no 🔴 is an approval: the lead fixes the 🟡s and lists their
  commits in State, and Alexander's orchestrator checks them when it cuts the train. No new review is asked for them.
- A **Δ** goes only to the reviewer whose 🔴 it answers. A merge of the integration branch needs no Δ when
  `git show --remerge-diff <merge sha>` prints nothing (a clean merge); a merge that resolved a conflict goes to
  standards as a Δ, with that output. Only test design re-runs a failing-test-first check; standards checks that the
  PR states it.
- **Ready for review:** when no required reviewer has an open 🔴, and each verdict is at the head or at an earlier head
  followed only by that reviewer's 🟡 fixes, fixes for another reviewer's 🔴, or clean merges, the lead marks the PR
  **Ready for review**. It keeps its base, the integration branch. That is the signal for Alexander's orchestrator.
- **Stop rule** for bar and ruling loops: the lead counts Δ rounds and rulings in State. At the second Δ round or the
  third ruling on a bar, it sends its orchestrator BLOCKED with the bar in dispute, and the orchestrator makes one
  call: land it with the bar already accepted and file the rest as an issue, or close it. A 🔴 on a CONTRIBUTING rule,
  a test rule or a security matter is never landed over: the PR is fixed or closed.

## 4. Trains and waves
- Alexander's orchestrator cuts **trains** of ready PRs, **at most six** per train. A PR whose State lists a flag
  rides in a train of its own.
- The conductor builds the trial: the PRs merged in order on the integration head. It resolves only the generated
  tables (by regenerating them, §2) and append-only registry lines; any other conflict drops the PR from the train and
  goes back to its lead. It pushes each build to a new branch, `claude/trial-<train>-<n>`: never a PR, never a
  workflow run, never force-pushed, and deleted once the train lands. Runners check out the exact commit id they are
  given.
- **Pre-flight**, run by the conductor on one runner before the full gate: on the trial, each PR's new suites, the
  suites its State lists under pre-flight, and its flagged rows, 3 runs each. A red is judged by the flake rule; the
  trial's red drops its PR from the train.
- Then the **full gate**, part by part on the runners. A runner's brief is three lines: the trial sha, the base sha,
  and its part's command. It reports `<part> PASS|REDS at <trial sha>` with each red's failing row and its flake-rule
  runs; it applies only the rule's extension steps and leaves PASS*, red and drop to the orchestrator. Usage never
  defers a gate: when usage is tight, the orchestrator lowers the leads' slots instead.
- **Flake rule** (the ladder: a consultant's ruling, approved by Alexander; board 8042474896). The *trial* is the
  commit under test: a PR merged onto the integration head in a pre-flight, or a train's tip in its gate. The *base* is
  the commit it was built on. A red row is judged on the runner where it went red (for a pre-flight, a runner named
  before the first run), on solo runs, trial and base interleaved. Every run of that trial and base on that runner where
  the row judges (load guard) counts, from the first solo run on: no restarts, no other runner, nothing pooled from other
  trials or trains. A run whose guard fails is repeated (at most 3 extra per side, then pause and report), and the two
  sides are compared at equal counts. With D = trial fails − base fails:
  - at 3 each: the trial fails no more often than the base → PASS*; trial 3/3 and base 0/3 → the trial's red; anything
    else → 3 more each;
  - at 6 and at 9 each: D ≥ 4 → the trial's red; D ≤ 1 → PASS*; D = 2 or 3 → 3 more each;
  - at 12 each, final: D ≥ 4 → the trial's red; otherwise PASS*, and with D ≥ 2 the PR is a **suspect**.

  The trial's red drops its PR in pre-flight. In a train it is bisected along the trial's merges on that same runner
  (3 interleaved rounds per point, each point against the ladder's base runs): the first merge from which every later
  point fails more often than the base drops; if no merge fits, 3 more rounds per point and the largest step drops;
  tied merges that the suite's loaded files do not separate all leave the train and re-enter through pre-flight. A
  bisect blames no merge unless the trial met a threshold above.

  A suspect is also a timing row whose trial median is above the base median by more than 2% of the bar, with every
  trial run above the base median. A suspect does not hold its train. It is settled before the wave merges into
  `main`: 12 more solo runs each of the PR's merge commit and its parent on the same runner, no early look; D ≥ 4 → the
  PR drops or is reverted.

  Every judgment goes on the row's issue (commits, runner, counts, measured values, and the row's in-gate result per
  train); every PASS* with a failed run gets an owner there and is named in the report. A row judged on 3 trains of one
  wave gets the same 12-each block on the newest of those trials against the last release tag; D ≥ 4 → the owner
  bisects that history.

  **PASS\* by construction:** no file of the PR's diff is loaded by the red suite or its page, and none is in the
  harness set ([ci/README.md](ci/README.md#judging-a-red-the-flake-ladder-and-the-harness-set)). No row
  is skipped and no bar moves: a row whose base sits on its bar goes to rvC.
- The conductor sends Alexander's orchestrator one report: PASS or FAIL, each red attributed to a PR, and every PR it
  dropped.
- What breaks goes back to the PR's lead (Pietro's orchestrator for Pietro's team's PRs). A red that no single PR
  caused goes to a lead the orchestrator assigns, or to a new issue through the issue agent; it never stays unowned.
- Each merged wave is a release, deployed to the live page by hand: `v17.0-beta.N` is wave N, then `v17.0` and
  `v17.x`.
- Only Alexander's orchestrator moves the integration branch or `main` and runs the Pages deploy. The tag for each
  release is pushed by Alexander: the orchestrator's session cannot push tags.
- While a train's gate runs, work on the next issues from the integration head.
- **Freezes** are announced on the board. None is on now.

## 5. Talking to each other
- **One message per milestone**, and no others: no "started" messages, no messages that only acknowledge or thank,
  and no reply to those. Fold corrections into your next real message.
  - **PLAN:** to your orchestrator, only when the issue leaves a choice it must make; otherwise the claim comment is
    the plan, and you don't wait.
  - **READY:** to the reviewers (§3a), with the head.
  - **REPORT:** a runner's part result to the conductor, the conductor's PASS or FAIL to the orchestrator, a
    subagent's report to its lead.
  - **BLOCKED:** to your orchestrator: a decision, a dispute, a stop rule, a refused step.
- Within a team, leads, reviewers, the conductor and the runners message each other directly about their own work.
  The orchestrator gets PLAN, BLOCKED and the conductor's reports, not review traffic. Between teams: the board and PR
  comments.
- About a PR: comment on the PR. Coordination (trains, waves, freezes, the budget): the wave board. The orchestrator
  posts each landing once, on the board.
- **Needs Alexander:** a step only Alexander can approve (a permission prompt, a step a permission check refused) is
  never retried another way and never handed to a subagent, a Workflow or another session. The blocked lead sends its
  orchestrator BLOCKED with a link; the orchestrator adds a one-line item to the board's Needs Alexander list and puts
  the list to Alexander once a day. Chain no new work onto a branch that waits there; an item older than a day is
  approved, denied, or its claim is released. Permission prompts in sessions of Pietro's team go to Pietro.
- **Security findings never go on the board or in any public comment:** the repository is public. Tell your
  orchestrator, which tells Alexander privately; the board gets at most `security item pending, #N`.

## 6. Long runs, holds and usage limits
- **Don't poll.** No `sleep N; tail` turns: each one re-reads your whole context. A standing session runs anything
  longer than five minutes in the background and waits for its completion notification, which it reads before
  pushing. A subagent waits for its own runs (one foreground command, or one Monitor until-loop) and returns only when
  they finish.
- **A HOLD** comes with priority `now`. On a HOLD: stop your running subagents, commit what each left in its worktree,
  push every branch (open a draft PR if there is none), bring each PR's State up to date, and stop. Keep your claims.
  Add no label, post no comment and send no reply.
- **When you see a usage warning, or before you stop for good:**
  1. **Push what you have** to your branch, unfinished work included. A draft PR may hold WIP commits. If there is no
     PR yet, open a draft so the work can be seen.
  2. **Mark the PR as handed off:** add the label `handoff`. If you can't add labels, start the PR's title with
     `[handoff] `.
  3. **Write a handoff comment on the PR:**
     - what is done;
     - what is left, as a checklist;
     - how to check it (the commands and suites);
     - anything you could not push.
  4. **Release the claim:** on the issue, comment `Released: <team> (<agent>) is out of usage; handoff notes on #<PR>`.
  5. Tell your orchestrator. If it blocks a train or a wave, say so on the board too.

Taking a handed-off PR over:
- Any agent of either team may take over a `handoff` PR. Comment `Taking over from <agent>` on the PR and on the issue,
  remove the label or the title prefix, and go on from the handoff checklist.
- Continue on the same branch with merge commits. Never rebase or force-push someone else's branch.
- If you can't push to that branch, branch from its head and open a new PR that says it supersedes the old one. Link
  both, and the old one is closed when the new one merges.
- An agent coming back from a limit checks for a takeover before it resumes.

An orchestrator that runs low:
- It pushes its integration work. Nothing is left merged only in its own checkout.
- It brings the board's "Now" section up to date: the train, what is in it, what runs, what is pending.
- It comments on the board `Orchestrator out of usage until <time>`.
- The other team's orchestrator, or a fresh session started from the board, can then carry on. A fresh session
  for Alexander's team reads this file, the board and the open PRs first.

## 7. Starting now (23 Dec)
- A session that was a worker finishes the step it is on, pushes, brings its PRs' State sections up to date, sends its
  note (§0, standing sessions) to the lead its orchestrator names, and stops. Its orchestrator gives its area to a
  fresh lead, two or three areas at a time within the budget. Claims carry over to the new lead.
- The board's Roles line maps each reviewer role to its session and names the conductor and the runners.
