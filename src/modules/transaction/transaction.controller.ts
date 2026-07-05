import { Request, Response } from "express";
import { TransactionService } from "./transaction.service";
import {
  asyncHandler,
  resolveParam,
  sendSuccess,
  sendCreated,
  sendNoContent,
  sendPaginated,
} from "@/utils";
import {
  CreateTransactionBody,
  UpdateTransactionBody,
} from "./transaction.validation";
import { ListTransactionsQuery } from "./transaction.types";

/**
 * Transaction Controller Class
 * Handles all HTTP requests for income and expense transactions
 */
export class TransactionController {
  private transactionService: TransactionService;

  constructor() {
    this.transactionService = new TransactionService();
  }

  /**
   * Get paginated transactions with optional filters
   *
   * Endpoint: GET /api/transactions
   * Query: page, size, type, category, dateFrom, dateTo, amountMin, amountMax
   * Response: 200 OK with paginated transaction list
   */
  getAll = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.user!.id;
    const query = req.query as ListTransactionsQuery;

    const { transactions, pagination } = await this.transactionService.getAll(
      userId,
      {
        type: query.type,
        category: query.category,
        dateFrom: query.dateFrom,
        dateTo: query.dateTo,
        amountMin: query.amountMin ? parseFloat(query.amountMin) : undefined,
        amountMax: query.amountMax ? parseFloat(query.amountMax) : undefined,
        page: parseInt(query.page ?? "1") || 1,
        size: parseInt(query.size ?? "10") || 10,
      },
    );

    return sendPaginated(res, transactions, pagination);
  });

  /**
   * Get a single transaction by ID
   *
   * Endpoint: GET /api/transactions/:id
   * Response: 200 OK with transaction data
   */
  get = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.user!.id;

    const transaction = await this.transactionService.get(
      resolveParam(req.params.id),
      userId,
    );

    return sendSuccess(res, transaction);
  });

  /**
   * Create a new transaction
   *
   * Endpoint: POST /api/transactions
   * Body: { type, amount, category, description?, date? }
   * Response: 201 Created with transaction data
   */
  create = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.user!.id;
    const payload = req.body as CreateTransactionBody;

    const transaction = await this.transactionService.create(userId, payload);

    return sendCreated(res, transaction, "Transaction created successfully");
  });

  /**
   * Update an existing transaction
   *
   * Endpoint: PUT /api/transactions/:id
   * Body: { type?, amount?, category?, description?, date? }
   * Response: 200 OK with updated transaction data
   */
  update = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.user!.id;
    const payload = req.body as UpdateTransactionBody;

    const transaction = await this.transactionService.update(
      resolveParam(req.params.id),
      userId,
      payload,
    );

    return sendSuccess(res, transaction, "Transaction updated successfully");
  });

  /**
   * Delete a transaction
   *
   * Endpoint: DELETE /api/transactions/:id
   * Response: 204 No Content
   */
  delete = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.user!.id;

    await this.transactionService.delete(resolveParam(req.params.id), userId);

    return sendNoContent(res);
  });

  /**
   * Get all-time income, expense totals and balance
   *
   * Endpoint: GET /api/transactions/summary
   * Response: 200 OK with { totalIncome, totalExpense, balance }
   */
  getSummary = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.user!.id;

    const summary = await this.transactionService.getSummary(userId);

    return sendSuccess(res, summary);
  });

  /**
   * Get income, expense totals and balance within a date range
   *
   * Endpoint: GET /api/transactions/summary/date-range
   * Query: dateFrom (YYYY-MM-DD), dateTo (YYYY-MM-DD)
   * Response: 200 OK with { totalIncome, totalExpense, balance }
   */
  getSummaryByDateRange = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.user!.id;
    const dateFrom = req.query.dateFrom as string;
    const dateTo = req.query.dateTo as string;

    const summary = await this.transactionService.getSummaryByDateRange(
      userId,
      dateFrom,
      dateTo,
    );

    return sendSuccess(res, summary);
  });

  /**
   * Get per-category totals and transaction counts
   *
   * Endpoint: GET /api/transactions/summary/categories
   * Response: 200 OK with array of { category, type, total, count }
   */
  getCategorySummary = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.user!.id;

    const categories = await this.transactionService.getCategorySummary(userId);

    return sendSuccess(res, categories);
  });

  /**
   * Get monthly income, expense and balance trend
   *
   * Endpoint: GET /api/transactions/trend/monthly
   * Query: months (1–24, default 12)
   * Response: 200 OK with array of { month, income, expense, balance }
   */
  getMonthlyTrend = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.user!.id;
    const months = parseInt(req.query.months as string) || 12;

    const trend = await this.transactionService.getMonthlyTrend(userId, months);

    return sendSuccess(res, trend);
  });

  /**
   * Get distinct category names used by the authenticated user
   *
   * Endpoint: GET /api/transactions/categories
   * Response: 200 OK with array of category strings
   */
  getCategories = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.user!.id;

    const categories = await this.transactionService.getCategories(userId);

    return sendSuccess(res, categories);
  });
}
