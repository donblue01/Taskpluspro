import { GetConfigFn } from '../../types.js';
import { TanStackStartVitePluginCoreOptions } from '../types.js';
import { PluginOption } from 'vite';
import { TanStackStartInputConfig } from '../../schema.js';
export declare function tanStackStartRouter(startPluginOpts: TanStackStartInputConfig, getConfig: GetConfigFn, corePluginOpts: TanStackStartVitePluginCoreOptions, 
/**
 * Whether Vitest resolves the config to run tests. The route tree is then
 * generated once, at startup, and only for a project that has routes; route
 * files are never written; and a route file does not have to be known to
 * the generator to lose its server-only options in client code.
 */
isTestRun: () => boolean): Array<PluginOption>;
