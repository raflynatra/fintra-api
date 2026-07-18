import { z } from "zod";
import { amountFieldSchema } from "@/utils";

const transactionIdSchema = z.uuid("Invalid transaction ID format");

const categoryIdSchema = z.uuid("Invalid category ID format");

const accountIdSchema = z.uuid("Invalid account ID format");

const typeSchema = z.enum(["income", "expense", "transfer"], {
  message: "Type must be one of: income, expense, transfer",
});

const amountSchema = amountFieldSchema;

const descriptionSchema = z
  .string()
  .max(500, "Description must not exceed 500 characters")
  .trim()
  .optional();

const dateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be in YYYY-MM-DD format")
  .optional();

// Fields every transaction shape carries.
const commonTransactionFields = {
  amount: amountSchema,
  accountId: accountIdSchema,
  description: descriptionSchema,
  date: dateSchema,
};

/**
 * A transfer is a single row: money leaves `accountId` and lands in
 * `toAccountId`, and it has no category. Income and expense have a category and
 * no destination.
 *
 * The wrong-shape keys are typed z.undefined() rather than relying on a plain
 * z.object (which would silently strip them) or .strict() (which would reject
 * any unknown key, changing behaviour for existing clients). A silent drop is
 * worse than a 422.
 */
export const createTransactionSchema = z.object({
  body: z.discriminatedUnion("type", [
    z.object({
      type: z.literal("income"),
      ...commonTransactionFields,
      categoryId: categoryIdSchema.optional(),
      toAccountId: z.undefined({
        message: "toAccountId is only valid when type is 'transfer'",
      }),
    }),
    z.object({
      type: z.literal("expense"),
      ...commonTransactionFields,
      categoryId: categoryIdSchema.optional(),
      toAccountId: z.undefined({
        message: "toAccountId is only valid when type is 'transfer'",
      }),
    }),
    z.object({
      type: z.literal("transfer"),
      ...commonTransactionFields,
      toAccountId: accountIdSchema,
      categoryId: z.undefined({
        message: "categoryId is not allowed on a transfer",
      }),
    }),
  ]),
});

/**
 * A PUT body may omit `type` entirely, so a discriminated union can't express
 * it — the service enforces shape against the existing row instead.
 */
export const updateTransactionSchema = z.object({
  params: z.object({
    id: transactionIdSchema,
  }),
  body: z
    .object({
      type: typeSchema.optional(),
      amount: amountSchema.optional(),
      categoryId: categoryIdSchema.nullish(),
      accountId: accountIdSchema.optional(),
      // Not .nullish(): a transfer's destination can change but never be removed.
      toAccountId: accountIdSchema.optional(),
      description: descriptionSchema,
      date: dateSchema,
    })
    .refine((body) => Object.keys(body).length > 0, {
      message: "At least one field must be provided",
    }),
});

export const getTransactionSchema = z.object({
  params: z.object({
    id: transactionIdSchema,
  }),
});

export const deleteTransactionSchema = z.object({
  params: z.object({
    id: transactionIdSchema,
  }),
});

export const listTransactionsSchema = z.object({
  query: z.object({
    page: z
      .string()
      .optional()
      .default("1")
      .transform((val) => parseInt(val, 10))
      .pipe(z.number().int().positive().min(1).max(1000)),
    size: z
      .string()
      .optional()
      .default("10")
      .transform((val) => parseInt(val, 10))
      .pipe(z.number().int().positive().min(1).max(100)),
    type: typeSchema.optional(),
    categoryId: categoryIdSchema.optional(),
    accountId: accountIdSchema.optional(),
    dateFrom: dateSchema,
    dateTo: dateSchema,
    amountMin: z
      .string()
      .optional()
      .transform((val) => (val ? parseFloat(val) : undefined)),
    amountMax: z
      .string()
      .optional()
      .transform((val) => (val ? parseFloat(val) : undefined)),
  }),
});

export const dateRangeSummarySchema = z.object({
  query: z.object({
    dateFrom: z
      .string({ message: "dateFrom is required" })
      .regex(/^\d{4}-\d{2}-\d{2}$/, "dateFrom must be in YYYY-MM-DD format"),
    dateTo: z
      .string({ message: "dateTo is required" })
      .regex(/^\d{4}-\d{2}-\d{2}$/, "dateTo must be in YYYY-MM-DD format"),
  }),
});

export const monthlyTrendSchema = z.object({
  query: z.object({
    months: z
      .string()
      .optional()
      .default("12")
      .transform((val) => parseInt(val, 10))
      .pipe(z.number().int().positive().min(1).max(24)),
  }),
});

type CreateTransactionInput = z.infer<typeof createTransactionSchema>;
type UpdateTransactionInput = z.infer<typeof updateTransactionSchema>;

export type CreateTransactionBody = CreateTransactionInput["body"];
export type UpdateTransactionBody = UpdateTransactionInput["body"];

