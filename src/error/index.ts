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
 * OAuth / password errors
 * - OAuthTokenInvalidError: Google ID token failed verification
 * - OAuthProviderMismatchError: account linked to a different provider identity
 * - PasswordNotSetError: password operation on an OAuth-only account
 */
export {
  OAuthTokenInvalidError,
  OAuthProviderMismatchError,
  PasswordNotSetError,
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

/**
 * Transfer errors
 * - TransferSameAccountError: source and destination are the same account
 * - TransferTypeImmutableError: cannot convert a transaction into/out of a transfer
 */
export {
  TransferSameAccountError,
  TransferTypeImmutableError,
} from "./custom-errors";

/**
 * Account errors
 * - AccountNotFoundError: account doesn't exist or belongs to another user
 * - AccountAlreadyExistsError: duplicate active name for the user
 * - AccountArchivedError: account is archived and rejects new transactions
 */
export {
  AccountNotFoundError,
  AccountAlreadyExistsError,
  AccountArchivedError,
} from "./custom-errors";

/**
 * Category errors
 * - CategoryNotFoundError: category doesn't exist / not available to the user
 * - CategoryAlreadyExistsError: duplicate name/type for the user
 */
export {
  CategoryNotFoundError,
  CategoryAlreadyExistsError,
} from "./custom-errors";

/**
 * Budget errors
 * - BudgetNotFoundError: budget doesn't exist or belongs to another user
 * - BudgetAlreadyExistsError: duplicate budget for a category and period
 */
export { BudgetNotFoundError, BudgetAlreadyExistsError } from "./custom-errors";
