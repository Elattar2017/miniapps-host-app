module.exports = {
  preset: 'react-native',
  watchman: false,
  transformIgnorePatterns: [
    'node_modules/(?!((jest-)?react-native|@react-native|@react-navigation|@react-native-community|react-native-[^/]+|use-latest-callback)/)',
  ],
  moduleNameMapper: {
    '^@react-native-community/netinfo$': '<rootDir>/node_modules/@react-native-community/netinfo/jest/netinfo-mock.js',
    '^react$': '<rootDir>/node_modules/react',
    '^react/(jsx-runtime|jsx-dev-runtime)$': '<rootDir>/node_modules/react/$1',
    '^react-native$': '<rootDir>/node_modules/react-native',
  },
};
