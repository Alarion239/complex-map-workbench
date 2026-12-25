git worktree add --detach ../g-bq cf6e2a4400b1a10f1bf18241d63aed7c4e7b95c7 && (cd ../g-bq && npm ci && python3 build.py)
cd ../g-bq
# 1. as shipped, both DPRs
for D in 1 2; do
node tools/glide_perf.js --dist ../g-bq/dist --dpr $D --scenes poly,rat,def,defin,pull,land,gamma,dh --reps 3 --label bq-ship-d$D --out bq-ship-d$D.json
done
# 2. governor off, DPR 2, the per-draw split
node tools/glide_attrib.js --dist ../g-bq/dist --dpr 2 --scenes gamma,def,pull --setup "__cmwSteps({ half: false })" --draws --out bq-attrib-d2.json
node tools/glide_attrib.js --dist ../g-bq/dist --dpr 2 --scenes def --setup "__cmwSteps({ half: false })" --draws --surf land --out bq-attrib-land-d2.json
# the added command for #4038's gate (comment 8040489487), after step 2
node tools/glide_attrib.js --dist ../g-bq/dist --dpr 2 --scenes gamma --setup "__cmwSteps({ half: false })" --draws --vs-only --out bq-attrib-gamma-vsonly-d2.json
# 3. def and pull, eager against lazy shading, DPR 2, governor off: eager, lazy, eager, lazy (round 2's files get .r2 so round 1's are kept)
node tools/glide_perf.js --dist ../g-bq/dist --dpr 2 --scenes def,pull --reps 3 --setup "__cmwSteps({ half: false }), GLR.setLazyShade(false)" --label bq-eager-d2 --out bq-eager-d2.json
node tools/glide_perf.js --dist ../g-bq/dist --dpr 2 --scenes def,pull --reps 3 --setup "__cmwSteps({ half: false })" --label bq-lazy-d2 --out bq-lazy-d2.json
node tools/glide_perf.js --dist ../g-bq/dist --dpr 2 --scenes def,pull --reps 3 --setup "__cmwSteps({ half: false }), GLR.setLazyShade(false)" --label bq-eager-d2 --out bq-eager-d2.r2.json
node tools/glide_perf.js --dist ../g-bq/dist --dpr 2 --scenes def,pull --reps 3 --setup "__cmwSteps({ half: false })" --label bq-lazy-d2 --out bq-lazy-d2.r2.json
cd -
