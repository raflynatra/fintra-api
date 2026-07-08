export { BaseError, type ErrorDetails } from "./custom-errors";

/**
 * Authentication errors
 * - AuthenticationError: login credentials invalid
 * - TokenMissingError: JWT token not provided
 * - TokenInvalidError: JWT token expired or malformed
 */
export {
  AuthenticationError,
  TokenMissingError,
  TokenInvalidError,
} from "./custom-errors";

/**
 * User errors
 * - UserNotFoundError: user doesn't exist
 * - UserAlreadyExistsError: email already registered
 */
export { UserNotFoundError, UserAlreadyExistsError } from "./custom-errors";

/**
 * Input validation error (can include multiple field details)
 */
export { ValidationError } from "./custom-errors";

/**
 * Transaction error
 * - TransactionNotFoundError: transaction doesn't exist or belongs to another user
 */
export { TransactionNotFoundError } from "./custom-errors";
