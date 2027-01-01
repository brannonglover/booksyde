// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*'],
  },
  {
    files: ['src/**/*.tsx'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: 'react-native',
              importNames: ['Text', 'TextInput'],
              message: "Import it from '@/components/text', which limits how large text can grow.",
            },
            {
              name: 'expo-router',
              importNames: ['Link'],
              message: "Import it from '@/components/text', which limits how large text can grow.",
            },
          ],
        },
      ],
    },
  },
]);
