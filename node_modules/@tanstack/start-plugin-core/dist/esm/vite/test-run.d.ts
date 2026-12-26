import { Plugin, PluginOption } from 'vite';
/**
 * Leaves the given plugins out of a config that Vitest resolves to run
 * tests. They serve the app, which a test run does not do. The plugins must
 * not have an `apply` of their own: it would be replaced.
 */
export declare function excludeFromTestRuns(option: PluginOption): PluginOption;
/**
 * Answers the import of the router entry in a test run of a project that has
 * none, such as a package that only uses Start's compile-time APIs. Start's
 * server code imports the entry, and without an answer Vite fails to load
 * that code at all. A project with a router entry has an alias for the
 * import, which wins over this placeholder.
 */
export declare function testRunRouterEntryPlugin(): Plugin;
