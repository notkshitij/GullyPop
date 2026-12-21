# Business Finder regression tests

Run `npm test` from the project root with Chrome and an existing Playwright Core installation. If Playwright Core is outside this project, point PLAYWRIGHT_CORE_PATH to its absolute index.mjs file. For this workspace, use the following command.

    PLAYWRIGHT_CORE_PATH=/tmp/bf-ui-test/node_modules/playwright-core/index.mjs npm test

For a production check, run `npm run build` first and add `TEST_PREVIEW=1` to the test environment. The suite starts a separate loopback server and uses isolated Chrome contexts. It does not modify the directory or personal bookmarks. External links are checked for URL structure and binding. A mocked Google Maps response tests opening a new tab.

The Ajmer totals and French Brew Cafe case intentionally describe the current dataset. Recheck these expectations when importing new data.
