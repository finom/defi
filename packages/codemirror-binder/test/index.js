const Jasmine = require('jasmine');
const { JSDOM } = require('jsdom');

const jasmine = new Jasmine();

global.window = new JSDOM('<!doctype html><html><body></body></html>', {
  url: 'http://localhost',
}).window;

global.document = global.window.document;

// Node.js 21+ has a read-only global navigator
Object.defineProperty(global, 'navigator', { value: global.window.navigator, configurable: true });

global.document.createRange = () => ({
  setEnd() {},
  setStart() {},
  getBoundingClientRect() {
    return { right: 0 };
  },
  getClientRects() {
    return { right: 0 };
  },
});

jasmine.loadConfig({
  // specs are compiled by babel-node, so load them with require
  jsLoader: 'require',
  spec_dir: 'test/spec',
  spec_files: [
    '**/**_spec.js',
  ],
});

jasmine.execute();
