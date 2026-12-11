// Builds the browser test bundle (test/webpack-test.config.js) and runs it with
// the current jasmine-core in headless Chrome (installed Chrome, or CHROME_BIN).
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import webpack from 'webpack';
import puppeteer from 'puppeteer-core';

const require = createRequire(import.meta.url);
const config = require('./webpack-test.config');
const jasmineFiles = require('jasmine-core').files;

const chromePaths = [
    process.env.CHROME_BIN,
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome',
    '/usr/bin/google-chrome-stable',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
];
const executablePath = chromePaths.find((p) => p && fs.existsSync(p));
if (!executablePath) throw new Error('Chrome not found, set CHROME_BIN');

const stats = await new Promise((resolve, reject) => {
    webpack({ ...config, mode: 'development' }, (error, result) => (error ? reject(error) : resolve(result)));
});
if (stats.hasErrors()) throw new Error(stats.toString('errors-only'));

const script = (file) => `<script src="${pathToFileURL(file).href}"></script>`;
const runner = path.join(config.output.path, 'runner.html');
fs.writeFileSync(runner, `<!doctype html>
<meta charset="utf-8">
${jasmineFiles.jsFiles.map((name) => script(path.join(jasmineFiles.path, name))).join('\n')}
${jasmineFiles.bootFiles.map((name) => script(path.join(jasmineFiles.bootDir, name))).join('\n')}
<script>
    window.specResults = [];
    jasmine.getEnv().addReporter({
        specDone(spec) {
            window.specResults.push({
                name: spec.fullName,
                status: spec.status,
                messages: spec.failedExpectations.map((e) => e.message)
            });
        },
        jasmineDone(result) { window.overallStatus = result.overallStatus; }
    });
</script>
${script(path.join(config.output.path, 'bundle.js'))}
`);

const browser = await puppeteer.launch({ executablePath, headless: true });
let specs;
let overall;
try {
    const page = await browser.newPage();
    page.on('pageerror', (error) => console.error(`[browser] ${error.message}`));
    await page.goto(pathToFileURL(runner).href);
    await page.waitForFunction(() => window.overallStatus, { timeout: 10 * 60 * 1000 });
    specs = await page.evaluate(() => window.specResults);
    overall = await page.evaluate(() => window.overallStatus);
} finally {
    await browser.close();
}

const count = (status) => specs.filter((spec) => spec.status === status).length;
specs.filter((spec) => spec.status === 'failed')
    .forEach((spec) => console.error(`FAILED ${spec.name}\n  ${spec.messages.join('\n  ')}`));
console.log(`${count('passed')} passed, ${count('failed')} failed, ${count('pending')} pending (${overall})`);
if (count('failed') || !specs.length || overall === 'failed') process.exitCode = 1;
