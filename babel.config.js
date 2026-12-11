const path = require('path');

module.exports = {
  presets: [
    [
      '@babel/preset-env',
      { modules: false },
    ],
  ],
  plugins: [
    path.join(__dirname, 'tools/babel-plugin-simple-commonjs.js'), '@babel/plugin-transform-runtime',
  ],
};
