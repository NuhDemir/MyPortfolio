import { z } from "zod";

/** Express router ağacını gezip OpenAPI 3.1 üretir; şemalar validateRequest'teki Zod'dan gelir. */
const toPath = (path) => path.replace(/:(\w+)/g, "{$1}").replace(/\/$/, "") || "/";

const jsonSchema = (schema) => {
  try {
    return z.toJSONSchema(schema, { unrepresentable: "any", io: "input" });
  } catch {
    return { type: "object" };
  }
};

export const buildOpenApi = (mounts) => {
  const paths = {};
  for (const { prefix, router } of mounts) {
    for (const layer of router.stack) {
      const { route } = layer;
      if (!route || typeof route.path !== "string") continue;
      const path = toPath(`${prefix}${route.path === "/" ? "" : route.path}`);
      const handlers = route.stack.map((item) => item.handle);
      const isAdmin = handlers.some((handler) => handler.isAdminGate);
      const schema = handlers.find((handler) => handler.schema)?.schema;
      for (const method of Object.keys(route.methods)) {
        paths[path] ??= {};
        paths[path][method] = {
          tags: [prefix.slice(1)],
          operationId: `${method}_${path.replace(/[^\w]+/g, "_")}`,
          ...(isAdmin ? { security: [{ session: [] }, { apiKey: [] }] } : {}),
          parameters: [...path.matchAll(/\{(\w+)\}/g)].map(([, name]) => ({ name, in: "path", required: true, schema: { type: "string" } })),
          ...(schema ? { requestBody: { content: { "application/json": { schema: jsonSchema(schema) } } } } : {}),
          responses: { 200: { description: "Başarılı" }, ...(isAdmin ? { 401: { description: "Oturum yok" }, 403: { description: "Yetki yok" } } : {}) },
        };
      }
    }
  }
  return {
    openapi: "3.1.0",
    info: { title: "Portfolio API", version: "1.0.0" },
    servers: [{ url: "/api/v1" }],
    components: {
      securitySchemes: {
        session: { type: "apiKey", in: "cookie", name: "portfolio_access" },
        apiKey: { type: "apiKey", in: "header", name: "X-Api-Key" },
      },
    },
    paths,
  };
};
