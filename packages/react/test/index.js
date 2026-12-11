const Jasmine = require('jasmine');

const jasmine = new Jasmine();

jasmine.loadConfig({
  // specs are compiled by babel-node, so load them with require
  jsLoader: 'require',
  spec_dir: 'test',
  spec_files: ['spec/*.spec.js'],
});

jasmine.execute();
