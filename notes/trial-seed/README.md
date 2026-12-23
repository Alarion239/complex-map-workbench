# Trial-merge scripts (seed)

These are the scripts Alexander's orchestrator used to build train trials 32ac and 32ac2 by hand. They are source
material for the committed train tooling (the conductor's script and ci/GATE_RUNNER.md), not tooling in their own
right. They hard-code one train's base and PR list.

- `trial32ac.sh`: merges `PRS32AC="n:sha …"` in order on a base. It resolves only the suite lists of
  `ci/browser_shards.js` (shard by shard), additions to `ci/suite_views.js`, `ci/impact.js`, the test-hook
  registrations and the generated i18n tables (by regenerating them), and refuses any other conflict. With `WANT=<sha>`,
  it checks that the build reproduces.
- `*_resolve.py`: the per-file resolvers it calls. `tis_repin.py` re-pins a trial's dates and authors so that
  rebuilds give the same commit ids.
- `make_trial32ac.py`: builds the self-contained script that runners received.

Delete this folder once the committed tooling covers it.
