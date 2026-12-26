import { VITE_ENVIRONMENT_NAMES } from "../../constants.js";
import { startGeneratorConfig } from "../../start-router-plugin/generator-config.js";
import { pruneServerOnlySubtrees } from "../../start-router-plugin/pruneServerOnlySubtrees.js";
import "../../start-router-plugin/constants.js";
import { escapeRegExp } from "../../utils.js";
import { existsSync } from "node:fs";
import path from "pathe";
import { normalizePath } from "vite";
import { createRouterPluginContext } from "@tanstack/router-plugin/context";
import { tanStackRouterCodeSplitter, tanstackRouterGenerator } from "@tanstack/router-plugin/vite";
// src/vite/start-router-plugin/plugin.ts
function isServerOnlyNode(node) {
	if (!node?.createFileRouteProps) return false;
	return node.createFileRouteProps.has("server") && node.createFileRouteProps.size === 1;
}
function tanStackStartRouter(startPluginOpts, getConfig, corePluginOpts, isTestRun) {
	const routerPluginContext = createRouterPluginContext();
	const getGeneratedRouteTreePath = () => {
		const { startConfig } = getConfig();
		return path.resolve(startConfig.router.generatedRouteTree);
	};
	let clientEnvironment = null;
	function invalidate() {
		if (!clientEnvironment) return;
		const mod = clientEnvironment.moduleGraph.getModuleById(getGeneratedRouteTreePath());
		if (mod) clientEnvironment.moduleGraph.invalidateModule(mod);
		clientEnvironment.hot.send({
			type: "full-reload",
			path: "*"
		});
	}
	let generatorInstance = null;
	const clientTreeGeneratorPlugin = {
		name: "start-client-tree-plugin",
		init({ generator }) {
			generatorInstance = generator;
		},
		afterTransform({ node, prevNode }) {
			if (isServerOnlyNode(node) !== isServerOnlyNode(prevNode)) invalidate();
		}
	};
	let resolvedGeneratedRouteTreePath = null;
	const isGeneratedRouteTree = (id) => normalizePath(id.replace(/\?.*$/, "")) === resolvedGeneratedRouteTreePath;
	const clientTreePlugin = {
		name: "tanstack-start:route-tree-client-plugin",
		enforce: "pre",
		applyToEnvironment: (env) => env.name === VITE_ENVIRONMENT_NAMES.client,
		configureServer(server) {
			clientEnvironment = server.environments[VITE_ENVIRONMENT_NAMES.client];
		},
		configureVitest({ defineCacheKeyGenerator }) {
			defineCacheKeyGenerator(({ environment, id }) => {
				if (environment.name === VITE_ENVIRONMENT_NAMES.client && isGeneratedRouteTree(id)) return false;
			});
		},
		config() {
			resolvedGeneratedRouteTreePath = normalizePath(getGeneratedRouteTreePath());
			clientTreePlugin.load.filter = { id: { include: new RegExp(`^${escapeRegExp(resolvedGeneratedRouteTreePath)}(?:\\?.*)?$`) } };
		},
		load: {
			filter: {},
			async handler(id) {
				if (!isGeneratedRouteTree(id)) return null;
				if (!generatorInstance) {
					if (isTestRun()) return null;
					throw new Error("Generator instance not initialized");
				}
				const crawlingResult = await generatorInstance.getCrawlingResult();
				if (!crawlingResult) throw new Error("Crawling result not available");
				const prunedAcc = pruneServerOnlySubtrees(crawlingResult);
				const acc = {
					...crawlingResult.acc,
					...prunedAcc
				};
				return {
					code: generatorInstance.buildRouteTree({
						...crawlingResult,
						acc,
						config: {
							disableTypes: true,
							enableRouteTreeFormatting: false,
							routeTreeFileHeader: [],
							routeTreeFileFooter: []
						}
					}).routeTreeContent,
					map: null
				};
			}
		}
	};
	return [
		clientTreePlugin,
		tanstackRouterGenerator(() => startGeneratorConfig({
			getConfig,
			corePluginOpts,
			prerender: startPluginOpts.prerender?.enabled === true,
			clientRouteTree: clientTreeGeneratorPlugin
		}), routerPluginContext, (config) => isTestRun() ? {
			enabled: !!getConfig().resolvedStartConfig.routerFilePath && (!!config.virtualRouteConfig || existsSync(config.routesDirectory)),
			watch: false,
			writeRouteFiles: false
		} : {}),
		tanStackRouterCodeSplitter(() => {
			const routerConfig = getConfig().startConfig.router;
			return {
				...routerConfig,
				codeSplittingOptions: {
					...routerConfig.codeSplittingOptions,
					deleteNodes: [
						"ssr",
						"server",
						"headers"
					],
					addHmr: !isTestRun(),
					deleteNodesInUnknownRoutes: isTestRun()
				},
				plugin: { vite: { environmentName: VITE_ENVIRONMENT_NAMES.client } }
			};
		}, routerPluginContext),
		tanStackRouterCodeSplitter(() => {
			const routerConfig = getConfig().startConfig.router;
			return {
				...routerConfig,
				codeSplittingOptions: {
					...routerConfig.codeSplittingOptions,
					addHmr: false
				},
				plugin: { vite: { environmentName: VITE_ENVIRONMENT_NAMES.server } }
			};
		}, routerPluginContext)
	];
}
export { tanStackStartRouter };

//# sourceMappingURL=plugin.js.map