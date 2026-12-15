export default [{
 files: ["**/*.js","**/*.mjs"],
 languageOptions: { ecmaVersion:"latest",sourceType:"module" },
 rules: {"no-dupe-keys":"error","no-duplicate-imports":"error","no-unreachable":"error","no-const-assign":"error","no-func-assign":"error","no-async-promise-executor":"error","no-self-assign":"error","valid-typeof":"error"}
}];
