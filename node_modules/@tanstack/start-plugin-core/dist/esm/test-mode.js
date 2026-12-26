// src/test-mode.ts
/**
* Whether a bundler config is being resolved by Vitest in order to run tests.
*
* Vitest resolves its config with the `serve` command and, unless the user
* picks another one, the `test` mode. `process.env.VITEST` alone is not
* enough: it is also set in the processes that run the test files, where a
* test may start a real dev server or a build of the app.
*/
function isVitestRun(env) {
	return env.command === "serve" && env.mode === "test" && !!process.env.VITEST;
}
export { isVitestRun };

//# sourceMappingURL=test-mode.js.map