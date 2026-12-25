git fetch origin claude/load-4044-clog-sites claude/funny-darwin-l5uis3
git worktree add --detach ../g-br 4a327a2119a74cbb6e4f39e851c96befd36fdc04 && (cd ../g-br && npm ci && python3 build.py)
git worktree add --detach ../g-br-base 8344a55d54281ebd5ab68d62b8e741cac1a2ee68 && (cd ../g-br-base && npm ci && python3 build.py)
cd ../g-br
# (A) governor off, dpr 2: rounds i = 1..5, each base_a, head, base_b
for i in 1 2 3 4 5; do
node tools/glide_perf.js --dist ../g-br-base/dist --dpr 2 --scenes king --reps 3 --setup "__cmwSteps({ half: false })" --label br-off-a$i --out br-off-a$i.json
node tools/glide_perf.js --dist ../g-br/dist      --dpr 2 --scenes king --reps 3 --setup "__cmwSteps({ half: false })" --label br-off-h$i --out br-off-h$i.json
node tools/glide_perf.js --dist ../g-br-base/dist --dpr 2 --scenes king --reps 3 --setup "__cmwSteps({ half: false })" --label br-off-b$i --out br-off-b$i.json
done
# (B) as shipped, dpr 2: the same 5 rounds without --setup, labelled and output as br-ship-{a,h,b}$i
for i in 1 2 3 4 5; do
node tools/glide_perf.js --dist ../g-br-base/dist --dpr 2 --scenes king --reps 3 --label br-ship-a$i --out br-ship-a$i.json
node tools/glide_perf.js --dist ../g-br/dist      --dpr 2 --scenes king --reps 3 --label br-ship-h$i --out br-ship-h$i.json
node tools/glide_perf.js --dist ../g-br-base/dist --dpr 2 --scenes king --reps 3 --label br-ship-b$i --out br-ship-b$i.json
done
# (C) cold ready, the gain
DPR=2 node tools/first_visit_prof.js --dist ../g-br-base/dist --paired 6 --vs ../g-br/dist --need-renderer Apple --example 15 --out br-fv.json
cd -
