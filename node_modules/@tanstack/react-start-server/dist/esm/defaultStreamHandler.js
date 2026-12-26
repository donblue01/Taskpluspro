import { StartServer } from "./StartServer.js";
import { jsx } from "react/jsx-runtime";
import { defineHandlerCallback, renderRouterToStream } from "@tanstack/react-router/ssr/server";
// src/defaultStreamHandler.tsx
var defaultStreamHandler = defineHandlerCallback(({ request, router, responseHeaders }) => renderRouterToStream({
	request,
	router,
	responseHeaders,
	children: /* @__PURE__ */ jsx(StartServer, { router })
}));
export { defaultStreamHandler };

//# sourceMappingURL=defaultStreamHandler.js.map