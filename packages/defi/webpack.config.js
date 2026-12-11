const path = require('path');
const webpack = require('webpack');

const date = new Date().toUTCString();

const banner = `/*
    --------------------------------------------------------------
    defi.js v${process.env.npm_package_version} (${date})
    By Andrey Gubanov http://github.com/finom
    Released under the MIT license
    More info: https://defi.js.org
    --------------------------------------------------------------
*/
`;

// defi.min.js and the same bundle not minified as defi.js
module.exports = [true, false].map((minimize) => ({
    devtool: 'source-map',
    target: ['web', 'es5'],
    entry: './src/index',
    output: {
        path: path.resolve(__dirname, '../../bundle'),
        filename: minimize ? 'defi.min.js' : 'defi.js',
        libraryTarget: 'var',
        library: 'defi'
    },
    optimization: { minimize },
    module: {
        rules: [{
            test: /\.js$/,
            use: ['babel-loader']
        }]
    },
    plugins: [
        // added after minification, so the minifier keeps it
        new webpack.BannerPlugin({
            banner,
            raw: true,
            stage: webpack.Compilation.PROCESS_ASSETS_STAGE_REPORT
        })
    ]
}));
