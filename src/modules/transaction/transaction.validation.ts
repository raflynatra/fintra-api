import { z } from "zod";

const transactionIdSchema = z.uuid("Invalid transaction ID format");

const typeSchema = z.enum(["income", "expense"], {
  message: "Type must be either 'income' or 'expense'",
});

const amountSchema = z
  .number({ message: "Amount must be a number" })
  .positive("Amount must be greater than 0")
  .max(999_999_999.99, "Amount is too large");

const categorySchema = z
  .string({ message: "Category is required" })
  .min(1, "Category is required")
  .max(100, "Category must not exceed 100 characters")
  .trim();

const descriptionSchema = z
  .string()
  .max(500, "Description must not exceed 500 characters")
  .trim()
  .optional();

const dateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be in YYYY-MM-DD format")
  .optional();

export const createTransactionSchema = z.object({
  body: z.object({
    type: typeSchema,
    amount: amountSchema,
    category: categorySchema,
    description: descriptionSchema,
    date: dateSchema,
  }),
});

export const updateTransactionSchema = z.object({
  params: z.object({
    id: transactionIdSchema,
  }),
  body: z.object({
    type: typeSchema.optional(),
    amount: amountSchema.optional(),
    category: categorySchema.optional(),
    description: descriptionSchema,
    date: dateSchema,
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
    type: z.enum(["income", "expense"]).optional(),
    category: z.string().trim().optional(),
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

