import { Request, Response, NextFunction, RequestHandler } from "express";
import { ZodError, ZodSchema } from "zod";
import { ValidationError } from "@/error/custom-errors";
import { logWarn } from "@/configs/logger";

/**
 * Middleware to validate request data (body/params/query/cookies) against a
 * Zod schema. On failure, forwards a ValidationError with per-field details.
 *
 * @example
 * router.post('/register', validate(registerSchema), controller.register);
 */
export const validate = (schema: ZodSchema) => {
  const middleware = async (
    req: Request,
    _res: Response,
    next: NextFunction,
  ) => {
    try {
      await schema.parseAsync({
        body: req.body,
        params: req.params,
        query: req.query,
        cookies: req.cookies,
      });

      next();
    } catch (error) {
      if (error instanceof ZodError) {
        const details = error.issues.map((issue) => {
          const field =
            issue.path.length > 1
              ? issue.path.slice(1).join(".") || "body"
              : issue.path;
          // A missing value reads better as "x is required" than Zod's default.
          // `expected: "undefined"` is the opposite case — the field must be
          // absent — so its own message has to survive.
          const isMissingValue =
            issue.code === "invalid_type" &&
            issue.input === undefined &&
            issue.expected !== "undefined";

          const message = isMissingValue ? `${field} is required` : issue.message;

          return {
            field: issue.path.join("."),
            message: message,
          };
        });

        logWarn("Validation failed", {
          path: req.path,
          method: req.method,
          errors: details,
        });

        next(new ValidationError("Validation failed", details));
      } else {
        next(error);
      }
    }
  };

  // Expose the schema on the middleware so tooling (e.g. the OpenAPI
  // generator) can introspect a route's expected body/params/query/cookies.
  (middleware as ValidateMiddleware).schema = schema;

  return middleware;
};

/**
 * A `validate()` middleware with its Zod schema attached for introspection.
 */
export type ValidateMiddleware = RequestHandler & {
  schema: ZodSchema;
};
