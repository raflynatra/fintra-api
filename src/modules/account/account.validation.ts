import { z } from "zod";

const accountIdSchema = z.uuid("Invalid account ID format");

const nameSchema = z
  .string({ message: "Name is required" })
  .min(1, "Name is required")
  .max(100, "Name must not exceed 100 characters")
  .trim();

const typeSchema = z.enum(["cash", "bank", "ewallet", "credit_card"], {
  message: "Type must be one of: cash, bank, ewallet, credit_card",
});

// Not amountFieldSchema — that is .positive(), but an opening balance may be
// zero or negative (credit cards, overdrafts).
const initialBalanceSchema = z
  .number({ message: "Initial balance must be a number" })
  .min(-999_999_999.99, "Initial balance is too small")
  .max(999_999_999.99, "Initial balance is too large");

export const createAccountSchema = z.object({
  body: z.object({
    name: nameSchema,
    type: typeSchema,
    initialBalance: initialBalanceSchema.optional(),
  }),
});

export const updateAccountSchema = z.object({
  params: z.object({
    id: accountIdSchema,
  }),
  body: z
    .object({
      name: nameSchema.optional(),
      type: typeSchema.optional(),
      initialBalance: initialBalanceSchema.optional(),
      isArchived: z.boolean().optional(), // false un-archives
    })
    .refine((body) => Object.keys(body).length > 0, {
      message: "At least one field must be provided",
    }),
});

export const getAccountSchema = z.object({
  params: z.object({
    id: accountIdSchema,
  }),
});

export const deleteAccountSchema = z.object({
  params: z.object({
    id: accountIdSchema,
  }),
});

export const listAccountsSchema = z.object({
  query: z.object({
    includeArchived: z.enum(["true", "false"]).optional().default("false"),
  }),
});

type CreateAccountInput = z.infer<typeof createAccountSchema>;
type UpdateAccountInput = z.infer<typeof updateAccountSchema>;

export type CreateAccountBody = CreateAccountInput["body"];
export type UpdateAccountBody = UpdateAccountInput["body"];
