import globals from "globals";
import base from "./base.js";

/** NestJS / Node services. */
export default [
  ...base,
  {
    languageOptions: { globals: globals.node },
    rules: {
      "@typescript-eslint/explicit-function-return-type": "off",
      "@typescript-eslint/explicit-module-boundary-types": "off",
    },
  },
];
