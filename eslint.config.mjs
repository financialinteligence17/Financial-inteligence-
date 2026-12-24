import firebaseRulesPlugin from '@firebase/eslint-plugin-security-rules';

export default [
  {
    ignores: ['dist/**/*', 'node_modules/**/*', 'desktop-windows/**/*', 'src-tauri/**/*'],
  },
  firebaseRulesPlugin.configs['flat/recommended'],
];
