import { z } from "zod";
import { emailFieldSchema, passwordFieldSchema } from "@/utils";

const loginPasswordField = z
  .string({ message: "Password is required" })
  .min(1, "Password is required");

const nameField = z
  .string({ message: "Name is required" })
  .min(1, "Name is required")
  .max(100, "Name must be less than 100 characters")
  .trim();

export const registerValidation = z.object({
  body: z.object({
    email: emailFieldSchema,
    name: nameField,
    password: passwordFieldSchema,
  }),
});

export const loginValidation = z.object({
  body: z.object({
    email: emailFieldSchema,
    password: loginPasswordField,
  }),
});

export const changePasswordValidation = z.object({
  body: z.object({
    currentPassword: z
      .string({ message: "Current password is required" })
      .min(1, "Current password is required"),
    newPassword: passwordFieldSchema,
  }),
});

export const googleLoginValidation = z.object({
  body: z.object({
    idToken: z
      .string({ message: "idToken is required" })
      .min(1, "idToken is required"),
  }),
});

export const refreshValidation = z.object({
  cookies: z.object({
    refresh_token: z
      .string({ message: "Refresh token is required" })
      .min(1, "Refresh token is required"),
  }),
});

export const logoutValidation = z.object({
  cookies: z.object({
    refresh_token: z
      .string({ message: "Refresh token is required" })
      .min(1, "Refresh token is required"),
  }),
});

export type RegisterInput = z.infer<typeof registerValidation>;
export type LoginInput = z.infer<typeof loginValidation>;
export type RefreshInput = z.infer<typeof refreshValidation>;
export type LogoutInput = z.infer<typeof logoutValidation>;

export type ChangePasswordInput = z.infer<typeof changePasswordValidation>;
export type ChangePasswordBody = ChangePasswordInput["body"];

export type GoogleLoginInput = z.infer<typeof googleLoginValidation>;
export type GoogleLoginBody = GoogleLoginInput["body"];

export type RegisterBody = RegisterInput["body"];
export type LoginBody = LoginInput["body"];
