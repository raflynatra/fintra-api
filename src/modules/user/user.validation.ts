import { z } from "zod";

const nameSchema = z
  .string({
    message: "Name must be a string",
  })
  .nonempty("Name cannot be empty")
  .max(100, "Name must not exceed 100 characters")
  .trim();

export const updateMeSchema = z.object({
  body: z.object({
    name: nameSchema,
  }),
});

export type UpdateMeBody = z.infer<typeof updateMeSchema>["body"];
