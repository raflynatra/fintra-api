// Placeholder secrets must be set before any `@/` import pulls in constants.
import "./_bootstrap-env";

import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { z, ZodSchema } from "zod";

import { API_ROUTES } from "@/register-routes";
import { authenticate } from "@/middlewares/auth-middleware";
import { APP, PORT } from "@/constants";

/**
 * Generates an OpenAPI 3.1 document by introspecting the Express routers in
 * `API_ROUTES`. For each route it reads:
 *   - the HTTP method + path (Express `:id` → OpenAPI `{id}`)
 *   - whether the `authenticate` middleware is present (→ bearer security)
 *   - the Zod schema attached to the `validate()` middleware (→ params/query/
 *     cookies parameters and the JSON request body)
 *
 * Output: `openapi.json` at the repo root. Import it into Postman
 * (File → Import) or serve it via swagger-ui.
 */

type HttpMethod = "get" | "post" | "put" | "patch" | "delete";

interface RouteInfo {
  method: HttpMethod;
  path: string;
  tag: string;
  requiresAuth: boolean;
  schema?: ZodSchema;
}

const OUTPUT_FILE = resolve(process.cwd(), "openapi.json");
const HTTP_METHODS: HttpMethod[] = ["get", "post", "put", "patch", "delete"];

/** Convert an Express path segment (`/:id`) to an OpenAPI path (`/{id}`). */
function toOpenApiPath(base: string, relativePath: string): string {
  const combined = `${base}${relativePath === "/" ? "" : relativePath}`;
  return combined.replace(/:([A-Za-z0-9_]+)/g, "{$1}");
}

/** Remove keys that are valid in JSON Schema but noise inside an OpenAPI doc. */
function stripSchemaMeta(schema: Record<string, unknown>): Record<string, unknown> {
  const { $schema, ...rest } = schema;
  return rest;
}

/** Convert a Zod schema to JSON Schema (input side), tolerating transforms. */
function toJsonSchema(schema: ZodSchema): Record<string, unknown> {
  try {
    return stripSchemaMeta(
      z.toJSONSchema(schema, {
        io: "input",
        unrepresentable: "any",
      }) as Record<string, unknown>,
    );
  } catch {
    // A schema we can't represent shouldn't abort the whole generation.
    return {};
  }
}

/** Walk every router in API_ROUTES and flatten its layers into RouteInfo[]. */
function collectRoutes(): RouteInfo[] {
  const routes: RouteInfo[] = [];

  for (const { path: base, router, tag } of API_ROUTES) {
    const stack = (router as unknown as { stack: ExpressLayer[] }).stack ?? [];

    for (const layer of stack) {
      const route = layer.route;
      if (!route) continue;

      const { requiresAuth, schema } = inspectHandlers(route.stack ?? []);
      const fullPath = toOpenApiPath(base, route.path);
      const methods = Object.keys(route.methods ?? {}).filter(
        (method): method is HttpMethod =>
          (HTTP_METHODS as string[]).includes(method),
      );

      for (const method of methods) {
        routes.push({ method, path: fullPath, tag, requiresAuth, schema });
      }
    }
  }

  return routes;
}

/** Detect the auth middleware and the validate() schema in a route's stack. */
function inspectHandlers(
  handlers: Array<{ handle?: unknown }>,
): { requiresAuth: boolean; schema?: ZodSchema } {
  let requiresAuth = false;
  let schema: ZodSchema | undefined;

  for (const { handle } of handlers) {
    if (handle === authenticate) requiresAuth = true;
    if (typeof handle === "function" && "schema" in handle) {
      schema = (handle as { schema: ZodSchema }).schema;
    }
  }

  return { requiresAuth, schema };
}

/** Build OpenAPI parameters from one part of the validation wrapper schema. */
function parametersFrom(
  wrapperShape: Record<string, ZodSchema | undefined>,
  key: "params" | "query" | "cookies",
  location: "path" | "query" | "cookie",
): OpenApiParameter[] {
  const sub = wrapperShape[key];
  if (!sub) return [];

  const jsonSchema = toJsonSchema(sub);
  const properties = (jsonSchema.properties ?? {}) as Record<string, object>;
  const required = (jsonSchema.required ?? []) as string[];

  return Object.entries(properties).map(([name, propertySchema]) => ({
    name,
    in: location,
    required: location === "path" || required.includes(name),
    schema: propertySchema,
  }));
}

/** Build a JSON request body from the `body` part of the wrapper schema. */
function requestBodyFrom(
  wrapperShape: Record<string, ZodSchema | undefined>,
): OpenApiRequestBody | undefined {
  const body = wrapperShape.body;
  if (!body) return undefined;

  return {
    required: true,
    content: { "application/json": { schema: toJsonSchema(body) } },
  };
}

const SUCCESS_RESPONSE = {
  description: "Successful response",
  content: {
    "application/json": { schema: { $ref: "#/components/schemas/ApiSuccess" } },
  },
};

function errorResponse(description: string) {
  return {
    description,
    content: {
      "application/json": { schema: { $ref: "#/components/schemas/ApiError" } },
    },
  };
}

/**
 * Success status codes that don't match the default heuristic
 * (POST→201, DELETE→204, else→200). Keyed by `"<METHOD> <path>"`. Keep in sync
 * with the controllers when an endpoint's `send*` helper changes.
 */
const SUCCESS_STATUS_OVERRIDES: Record<string, number> = {
  "POST /api/auth/register": 204, // sendNoContent
  "POST /api/auth/login": 200, // sendSuccess
  "POST /api/auth/google": 200, // sendSuccess
  "POST /api/auth/refresh": 200, // sendSuccess
  "POST /api/auth/logout": 204, // sendNoContent
  "PATCH /api/auth/password": 204, // sendNoContent
};

function successStatusFor(route: RouteInfo): number {
  const override = SUCCESS_STATUS_OVERRIDES[`${route.method.toUpperCase()} ${route.path}`];
  if (override) return override;
  if (route.method === "delete") return 204;
  if (route.method === "post") return 201;
  return 200;
}

function buildResponses(route: RouteInfo): Record<string, unknown> {
  const responses: Record<string, unknown> = {};

  const successStatus = successStatusFor(route);
  responses[String(successStatus)] =
    successStatus === 204 ? { description: "No Content" } : SUCCESS_RESPONSE;

  const wrapperShape = (route.schema as unknown as { shape?: Record<string, ZodSchema> })?.shape;
  if (wrapperShape?.body) responses["400"] = errorResponse("Validation error");
  if (route.requiresAuth) responses["401"] = errorResponse("Unauthorized");

  return responses;
}

function buildOperation(route: RouteInfo): Record<string, unknown> {
  const operation: Record<string, unknown> = {
    tags: [route.tag],
    summary: `${route.method.toUpperCase()} ${route.path}`,
    responses: buildResponses(route),
  };

  if (route.requiresAuth) operation.security = [{ bearerAuth: [] }];

  if (route.schema) {
    const wrapperShape =
      (route.schema as unknown as { shape?: Record<string, ZodSchema> }).shape ?? {};
    const parameters = [
      ...parametersFrom(wrapperShape, "params", "path"),
      ...parametersFrom(wrapperShape, "query", "query"),
      ...parametersFrom(wrapperShape, "cookies", "cookie"),
    ];
    if (parameters.length > 0) operation.parameters = parameters;

    const requestBody = requestBodyFrom(wrapperShape);
    if (requestBody) operation.requestBody = requestBody;
  }

  return operation;
}

const COMPONENT_SCHEMAS = {
  ApiSuccess: {
    type: "object",
    properties: {
      success: { type: "boolean", const: true },
      data: { description: "Response payload (shape varies per endpoint)" },
      message: { type: "string" },
    },
    required: ["success", "data"],
  },
  ApiError: {
    type: "object",
    properties: {
      success: { type: "boolean", const: false },
      error: {
        type: "object",
        properties: {
          code: { type: "string" },
          message: { type: "string" },
          details: { type: "array", items: {} },
        },
        required: ["code", "message"],
      },
    },
    required: ["success", "error"],
  },
};

const HEALTH_PATH = {
  "/api/health": {
    get: {
      tags: ["Health"],
      summary: "Health check",
      responses: { "200": SUCCESS_RESPONSE },
    },
  },
};

function buildDocument() {
  const paths: Record<string, Record<string, unknown>> = { ...HEALTH_PATH };

  for (const route of collectRoutes()) {
    paths[route.path] ??= {};
    paths[route.path][route.method] = buildOperation(route);
  }

  return {
    openapi: "3.1.0",
    info: {
      title: APP.NAME,
      version: APP.VERSION,
      description: APP.DESCRIPTION,
    },
    servers: [{ url: `http://localhost:${PORT}`, description: "Local development" }],
    tags: [
      { name: "Health" },
      ...API_ROUTES.map((route) => ({ name: route.tag })),
    ],
    components: {
      securitySchemes: {
        bearerAuth: { type: "http", scheme: "bearer", bearerFormat: "JWT" },
      },
      schemas: COMPONENT_SCHEMAS,
    },
    paths,
  };
}

const document = buildDocument();
writeFileSync(OUTPUT_FILE, JSON.stringify(document, null, 2));

const operationCount = Object.values(document.paths).reduce(
  (total, methods) => total + Object.keys(methods).length,
  0,
);
// eslint-disable-next-line no-console
console.log(`Wrote ${operationCount} operations to ${OUTPUT_FILE}`);

// Route introspection touches the DB pool module (created lazily, never
// connected); exit explicitly so the idle pool doesn't keep the process alive.
process.exit(0);

interface ExpressLayer {
  route?: {
    path: string;
    methods?: Record<string, boolean>;
    stack?: Array<{ handle?: unknown }>;
  };
}

interface OpenApiParameter {
  name: string;
  in: "path" | "query" | "cookie";
  required: boolean;
  schema: object;
}

interface OpenApiRequestBody {
  required: boolean;
  content: { "application/json": { schema: object } };
}
