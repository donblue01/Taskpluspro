import { ENTRY_POINTS } from "../constants.js";
import { isVitestRun } from "../test-mode.js";
import { createVirtualModule } from "./createVirtualModule.js";
// src/vite/test-run.ts
/**
* Leaves the given plugins out of a config that Vitest resolves to run
* tests. They serve the app, which a test run does not do. The plugins must
* not have an `apply` of their own: it would be replaced.
*/
function excludeFromTestRuns(option) {
	if (Array.isArray(option)) return option.map(excludeFromTestRuns);
	return {
		...option,
		apply: (_config, env) => !isVitestRun(env)
	};
}
/**
* Answers the import of the router entry in a test run of a project that has
* none, such as a package that only uses Start's compile-time APIs. Start's
* server code imports the entry, and without an answer Vite fails to load
* that code at all. A project with a router entry has an alias for the
* import, which wins over this placeholder.
*/
function testRunRouterEntryPlugin() {
	return createVirtualModule({
		name: "tanstack-start-core:test-run-router-entry",
		moduleId: ENTRY_POINTS.router,
		enforce: "pre",
		apply: (_config, env) => isVitestRun(env),
		load: () => "export function getRouter() {}\n"
	});
}
export { excludeFromTestRuns, testRunRouterEntryPlugin };

//# sourceMappingURL=test-run.js.map