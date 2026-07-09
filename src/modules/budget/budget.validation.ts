import { z } from "zod";
import { amountFieldSchema } from "@/utils";

const budgetIdSchema = z.uuid("Invalid budget ID format");

const periodStartSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "periodStart must be in YYYY-MM-DD format");

export const createBudgetSchema = z.object({
  body: z.object({
    categoryId: z.uuid("Invalid category ID format").nullish(), // null/omitted = overall budget
    amount: amountFieldSchema,
    periodStart: periodStartSchema,
  }),
});

export const updateBudgetSchema = z.object({
  params: z.object({ id: budgetIdSchema }),
  body: z.object({ amount: amountFieldSchema }),
});

export const getBudgetSchema = z.object({
  params: z.object({ id: budgetIdSchema }),
});

export const deleteBudgetSchema = z.object({
  params: z.object({ id: budgetIdSchema }),
});

export const listBudgetsSchema = z.object({
  query: z.object({
    periodStart: periodStartSchema.optional(),
  }),
});

type CreateBudgetInput = z.infer<typeof createBudgetSchema>;
type UpdateBudgetInput = z.infer<typeof updateBudgetSchema>;

export type CreateBudgetBody = CreateBudgetInput["body"];
export type UpdateBudgetBody = UpdateBudgetInput["body"];
