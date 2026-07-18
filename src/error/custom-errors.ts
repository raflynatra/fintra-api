import { HttpStatus, ErrorCode, ErrorCodeType } from "@/constants";

export interface ErrorDetails {
  field?: string; // Field name that caused the error
  value?: any; // The invalid value (sanitized)
  constraint?: string; // What constraint was violated
  message?: string; // Field-specific error message
  [key: string]: any; // Allow additional properties
}

/**
 * Base error class that all custom errors extend.
 *
 * Provides:
 * - HTTP status code (for response)
 * - Error code (for programmatic handling)
 * - Operational flag (distinguishes user vs programming errors)
 * - Error details (additional context)
 * - Stack trace (for debugging)
 */
export class BaseError extends Error {
  public readonly statusCode: number;
  public readonly code: ErrorCodeType;
  public readonly isOperational: boolean;
  public readonly details?: ErrorDetails[];

  constructor(
    message: string,
    statusCode: number,
    code: ErrorCodeType,
    details?: ErrorDetails[],
    isOperational = true,
  ) {
    super(message);

    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    this.isOperational = isOperational;

    Object.setPrototypeOf(this, new.target.prototype);

    Error.captureStackTrace(this);
  }
}

/**
 * Authentication failed — invalid login credentials.
 * Status: 401 · Code: AUTH_INVALID_CREDENTIALS
 */
export class AuthenticationError extends BaseError {
  constructor(message = "Authentication failed", details?: ErrorDetails[]) {
    super(
      message,
      HttpStatus.UNAUTHORIZED,
      ErrorCode.AUTH_INVALID_CREDENTIALS,
      details,
    );
  }
}

/**
 * JWT token not provided in the request.
 * Status: 401 · Code: AUTH_TOKEN_MISSING
 */
export class TokenMissingError extends BaseError {
  constructor(message = "Authentication token is missing") {
    super(message, HttpStatus.UNAUTHORIZED, ErrorCode.AUTH_TOKEN_MISSING);
  }
}

/**
 * JWT token malformed, expired, or invalid.
 * Status: 401 · Code: AUTH_TOKEN_INVALID
 */
export class TokenInvalidError extends BaseError {
  constructor(message = "Authentication token is invalid or expired") {
    super(message, HttpStatus.UNAUTHORIZED, ErrorCode.AUTH_TOKEN_INVALID);
  }
}

/**
 * Requested user doesn't exist.
 * Status: 404 · Code: USER_NOT_FOUND
 */
export class UserNotFoundError extends BaseError {
  constructor(message = "User not found", details?: ErrorDetails[]) {
    super(message, HttpStatus.NOT_FOUND, ErrorCode.USER_NOT_FOUND, details);
  }
}

/**
 * Trying to register a user with an already-registered email.
 * Status: 409 · Code: USER_ALREADY_EXISTS
 */
export class UserAlreadyExistsError extends BaseError {
  constructor(message = "User already exists with this email") {
    super(message, HttpStatus.CONFLICT, ErrorCode.USER_ALREADY_EXISTS);
  }
}

/**
 * Input validation failed (one or more fields).
 * Status: 422 · Code: VALIDATION_ERROR
 */
export class ValidationError extends BaseError {
  constructor(message = "Validation failed", details?: ErrorDetails[]) {
    super(
      message,
      HttpStatus.UNPROCESSABLE_ENTITY,
      ErrorCode.VALIDATION_ERROR,
      details,
    );
  }
}

/**
 * Requested transaction doesn't exist or belongs to another user.
 * Status: 404 · Code: TRANSACTION_NOT_FOUND
 */
export class TransactionNotFoundError extends BaseError {
  constructor(message = "Transaction not found", details?: ErrorDetails[]) {
    super(
      message,
      HttpStatus.NOT_FOUND,
      ErrorCode.TRANSACTION_NOT_FOUND,
      details,
    );
  }
}

/**
 * A transfer's source and destination accounts must differ.
 * Status: 422 · Code: TRANSFER_SAME_ACCOUNT
 */
export class TransferSameAccountError extends BaseError {
  constructor(
    message = "A transfer's source and destination must be different accounts",
  ) {
    super(
      message,
      HttpStatus.UNPROCESSABLE_ENTITY,
      ErrorCode.TRANSFER_SAME_ACCOUNT,
    );
  }
}

/**
 * A transaction cannot be converted into or out of a transfer — the shapes
 * differ, so the conversion is ambiguous.
 * Status: 409 · Code: TRANSFER_TYPE_IMMUTABLE
 */
export class TransferTypeImmutableError extends BaseError {
  constructor(
    message = "A transaction cannot be changed into or out of a transfer",
  ) {
    super(message, HttpStatus.CONFLICT, ErrorCode.TRANSFER_TYPE_IMMUTABLE);
  }
}

/**
 * Requested account doesn't exist or belongs to another user.
 * Status: 404 · Code: ACCOUNT_NOT_FOUND
 */
export class AccountNotFoundError extends BaseError {
  constructor(message = "Account not found") {
    super(message, HttpStatus.NOT_FOUND, ErrorCode.ACCOUNT_NOT_FOUND);
  }
}

/**
 * An active account with the same name already exists for this user.
 * Status: 409 · Code: ACCOUNT_ALREADY_EXISTS
 */
export class AccountAlreadyExistsError extends BaseError {
  constructor(message = "Account already exists") {
    super(message, HttpStatus.CONFLICT, ErrorCode.ACCOUNT_ALREADY_EXISTS);
  }
}

/**
 * The referenced account is archived and can no longer take transactions.
 * Status: 409 · Code: ACCOUNT_ARCHIVED
 */
export class AccountArchivedError extends BaseError {
  constructor(message = "Account is archived") {
    super(message, HttpStatus.CONFLICT, ErrorCode.ACCOUNT_ARCHIVED);
  }
}

/**
 * Requested category doesn't exist (or isn't available to this user).
 * Status: 404 · Code: CATEGORY_NOT_FOUND
 */
export class CategoryNotFoundError extends BaseError {
  constructor(message = "Category not found") {
    super(message, HttpStatus.NOT_FOUND, ErrorCode.CATEGORY_NOT_FOUND);
  }
}

/**
 * A category with the same name/type already exists for this user.
 * Status: 409 · Code: CATEGORY_ALREADY_EXISTS
 */
export class CategoryAlreadyExistsError extends BaseError {
  constructor(message = "Category already exists") {
    super(message, HttpStatus.CONFLICT, ErrorCode.CATEGORY_ALREADY_EXISTS);
  }
}

/**
 * Requested budget doesn't exist or belongs to another user.
 * Status: 404 · Code: BUDGET_NOT_FOUND
 */
export class BudgetNotFoundError extends BaseError {
  constructor(message = "Budget not found") {
    super(message, HttpStatus.NOT_FOUND, ErrorCode.BUDGET_NOT_FOUND);
  }
}

/**
 * A budget already exists for this category and period.
 * Status: 409 · Code: BUDGET_ALREADY_EXISTS
 */
export class BudgetAlreadyExistsError extends BaseError {
  constructor(message = "A budget already exists for this category and period") {
    super(message, HttpStatus.CONFLICT, ErrorCode.BUDGET_ALREADY_EXISTS);
  }
}

/**
 * Google ID token could not be verified (bad signature, audience, or expiry).
 * Status: 401 · Code: OAUTH_TOKEN_INVALID
 */
export class OAuthTokenInvalidError extends BaseError {
  constructor(message = "Invalid or unverifiable OAuth token") {
    super(message, HttpStatus.UNAUTHORIZED, ErrorCode.OAUTH_TOKEN_INVALID);
  }
}

/**
 * The account is linked to a different OAuth identity than the one presented.
 * Status: 409 · Code: OAUTH_PROVIDER_MISMATCH
 */
export class OAuthProviderMismatchError extends BaseError {
  constructor(message = "Account is linked to a different provider identity") {
    super(message, HttpStatus.CONFLICT, ErrorCode.OAUTH_PROVIDER_MISMATCH);
  }
}

/**
 * A password operation was attempted on an OAuth-only account (no password set).
 * Status: 400 · Code: AUTH_PASSWORD_NOT_SET
 */
export class PasswordNotSetError extends BaseError {
  constructor(
    message = "This account has no password set; sign in with your provider",
  ) {
    super(message, HttpStatus.BAD_REQUEST, ErrorCode.AUTH_PASSWORD_NOT_SET);
  }
}
