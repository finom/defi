const path = require('path');

module.exports = {
  devtool: 'source-map',
  target: ['web', 'es5'],
  entry: './src',
  externals: {
    // the bundle is a plain script, so CodeMirror comes from the global variable
    codemirror: 'CodeMirror',
  },
  output: {
    path: path.resolve(__dirname, '../../bundle'),
    filename: 'codemirror-binder.min.js',
    libraryTarget: 'var',
    library: 'codeMirrorBinder',
  },
  module: {
    rules: [
      {
        test: /\.js$/,
        use: ['babel-loader'],
      },
    ],
  },
};
