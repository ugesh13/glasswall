import hooks from "eslint-plugin-react-hooks";
import tseslint from "typescript-eslint";

export default tseslint.config(
  { ignores: ["dist/**", ".next/**", ".vinext/**", ".wrangler/**", ".scratch/**", "test-results/**", "next-env.d.ts"] },
  ...tseslint.configs.recommended,
  hooks.configs.flat["recommended-latest"],
  {
    rules: {
      "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_", varsIgnorePattern: "^_" }],
    },
  },
  {
    // Business rules get the time passed in, so the demo clock moves everything at once (docs/Architecture.md).
    files: ["src/lib/**/*.ts", "src/app/api/**/*.ts"],
    rules: { "no-restricted-syntax": ["error",
      { selector: "CallExpression[callee.object.name='Date'][callee.property.name='now']", message: "Use now(tx) from lib/clock.ts." },
      { selector: "NewExpression[callee.name='Date'][arguments.length=0]", message: "Use now(tx) from lib/clock.ts." }] },
  },
);
