import { z } from "zod";
import { categoryFieldSchema } from "@/utils";

const typeSchema = z.enum(["income", "expense"], {
  message: "Type must be either 'income' or 'expense'",
});

export const createCategorySchema = z.object({
  body: z.object({
    name: categoryFieldSchema,
    type: typeSchema,
  }),
});

export const deleteCategorySchema = z.object({
  params: z.object({
    id: z.uuid("Invalid category ID format"),
  }),
});

export const listCategoriesSchema = z.object({
  query: z.object({
    type: typeSchema.optional(),
  }),
});

type CreateCategoryInput = z.infer<typeof createCategorySchema>;
export type CreateCategoryBody = CreateCategoryInput["body"];
