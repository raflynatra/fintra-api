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

/**
 * Monetary amount — positive, capped, shared by transactions and budgets.
 */
export const amountFieldSchema = z
  .number({ message: "Amount must be a number" })
  .positive("Amount must be greater than 0")
  .max(999_999_999.99, "Amount is too large");

/**
 * Free-text category label — shared by transactions, budgets, and categories.
 */
export const categoryFieldSchema = z
  .string({ message: "Category is required" })
  .min(1, "Category is required")
  .max(100, "Category must not exceed 100 characters")
  .trim();
