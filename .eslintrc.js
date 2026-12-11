module.exports = {
  parser: '@babel/eslint-parser',
  extends: [
    'airbnb-base',
  ],
  rules: {
    // rules added in eslint-config-airbnb-base 15 that this code does not follow on purpose
    'import/no-relative-packages': 0,
    'no-constructor-return': 0,
    'no-setter-return': 0,
    'no-promise-executor-return': 0,
    indent: ['error', 2, { SwitchCase: 1 }],
    'no-var': 'error',
    'import/no-extraneous-dependencies': 0,
    'no-plusplus': ['error', { allowForLoopAfterthoughts: true }],
  },
  env: {
    jasmine: true,
  },
  globals: {
    window: true,
  },
};
