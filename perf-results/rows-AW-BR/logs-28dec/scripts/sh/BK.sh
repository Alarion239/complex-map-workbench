cd ../g-bq
node ci/browser.js --only '^steps_rest_front_cmd\.js$' > rowBK.txt 2>&1; echo "suite exit $?" >> rowBK.txt
cp .ci/browser/steps_rest_front_cmd.js.json rowBK_info.json
