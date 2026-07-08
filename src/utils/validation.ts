import { z } from "zod";

/**
 * Shared Zod field schemas — import these in module validation files to avoid
 * duplicating the email/password rules.
 */
export const emailFieldSchema = z
  .string({ message: "Email is required" })
  .min(1, "Email is required")
  .email("Please enter a valid email address")
  .toLowerCase()
  .trim()
  .max(255, "Email must be less than 255 characters");

export const passwordFieldSchema = z
  .string({ message: "Password is required" })
  .min(8, "Password must be at least 8 characters long")
  .max(100, "Password must be less than 100 characters")
  .regex(
    /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/,
    "Password must contain at least one uppercase letter, one lowercase letter, and one number",
  );
