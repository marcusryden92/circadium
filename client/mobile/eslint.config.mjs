import js from "@eslint/js";
import globals from "globals";
import tseslintParser from "@typescript-eslint/parser";
import tseslintPlugin from "@typescript-eslint/eslint-plugin";
import reactPlugin from "eslint-plugin-react";
import jestPlugin from "eslint-plugin-jest";

// web's eslint.config.mjs minus its Next and theme-token layers, plus the
// import boundary that keeps the engine and the assistant out of the bundle.
export default [
  {
    ignores: [
      "node_modules/",
      ".expo/",
      "dist/",
      "coverage/",
      "*.config.{js,mjs}",
      "*.d.ts",
    ],
  },
  {
    files: ["**/*.{ts,tsx}"],
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "module",
      parser: tseslintParser,
      parserOptions: {
        ecmaFeatures: { jsx: true },
        project: ["./tsconfig.json", "./tsconfig.test.json"],
      },
      globals: {
        ...globals.browser,
        ...globals.node,
        __DEV__: "readonly",
      },
    },
    plugins: {
      "@typescript-eslint": tseslintPlugin,
      react: reactPlugin,
    },
    rules: {
      ...js.configs.recommended.rules,
      ...tseslintPlugin.configs.recommended.rules,
      ...tseslintPlugin.configs["recommended-type-checked"].rules,
      ...reactPlugin.configs.recommended.rules,
      "react/react-in-jsx-scope": "off",
      "react/prop-types": "off",
      "no-undef": "error",
      "@typescript-eslint/no-misused-promises": [
        "error",
        { checksVoidReturn: false },
      ],
      "@typescript-eslint/no-floating-promises": "off",
      "@typescript-eslint/no-unused-vars": [
        "warn",
        {
          varsIgnorePattern: "^_",
          argsIgnorePattern: "^_",
        },
      ],
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: [
                "@circadium/shared/engine*",
                "@circadium/shared/engine/**",
                "@circadium/shared/draft*",
                "@circadium/shared/draft/**",
                "@circadium/shared/state/thunks*",
                "@circadium/shared/state/thunks/**",
                "@circadium/shared/calendar-core/eventHandlers*",
                "@circadium/shared/calendar-core/interaction*",
                "@circadium/shared/calendar-core/interaction/**",
                "@circadium/shared/calendar-core/edit*",
                "@circadium/shared/calendar-core/edit/**",
              ],
              message:
                "Pulls the scheduling engine, the assistant or editing code into the mobile bundle.",
            },
          ],
        },
      ],
    },
    settings: {
      react: {
        version: "19.3",
      },
    },
  },
  {
    files: ["__tests__/**/*.{ts,tsx}"],
    languageOptions: {
      globals: {
        ...globals.jest,
      },
    },
    plugins: {
      jest: jestPlugin,
    },
    rules: {
      "jest/no-disabled-tests": "warn",
      "jest/valid-expect": "error",
      "@typescript-eslint/unbound-method": "off",
      "jest/unbound-method": "error",
      "@typescript-eslint/no-unsafe-assignment": "off",
      "@typescript-eslint/no-unsafe-call": "off",
      "@typescript-eslint/no-unsafe-return": "off",
      "@typescript-eslint/no-unsafe-member-access": "off",
      "@typescript-eslint/no-unsafe-argument": "off",
    },
  },
];
