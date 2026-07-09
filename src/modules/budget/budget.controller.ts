import { Request, Response } from "express";
import { BudgetService } from "./budget.service";
import {
  asyncHandler,
  resolveParam,
  sendSuccess,
  sendCreated,
  sendNoContent,
} from "@/utils";
import { CreateBudgetBody, UpdateBudgetBody } from "./budget.validation";

export class BudgetController {
  private budgetService: BudgetService;

  constructor() {
    this.budgetService = new BudgetService();
  }

  /**
   * GET /api/budgets?periodStart=
   */
  getAll = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.user!.id;
    const periodStart = req.query.periodStart as string | undefined;

    const budgets = await this.budgetService.list(userId, { periodStart });

    return sendSuccess(res, budgets);
  });

  /**
   * GET /api/budgets/progress?periodStart=
   * Spend-vs-limit progress for all budgets.
   */
  getAllProgress = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.user!.id;
    const periodStart = req.query.periodStart as string | undefined;

    const progress = await this.budgetService.listProgress(userId, {
      periodStart,
    });

    return sendSuccess(res, progress);
  });

  /**
   * POST /api/budgets
   * Body: { category?, amount, periodStart }
   */
  create = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.user!.id;
    const payload = req.body as CreateBudgetBody;

    const budget = await this.budgetService.create(userId, payload);

    return sendCreated(res, budget, "Budget created successfully");
  });

  /**
   * GET /api/budgets/:id/progress
   */
  getProgress = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.user!.id;

    const progress = await this.budgetService.getProgress(
      resolveParam(req.params.id),
      userId,
    );

    return sendSuccess(res, progress);
  });

  /**
   * GET /api/budgets/:id
   */
  get = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.user!.id;

    const budget = await this.budgetService.get(
      resolveParam(req.params.id),
      userId,
    );

    return sendSuccess(res, budget);
  });

  /**
   * PUT /api/budgets/:id
   * Body: { amount }
   */
  update = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.user!.id;
    const { amount } = req.body as UpdateBudgetBody;

    const budget = await this.budgetService.update(
      resolveParam(req.params.id),
      userId,
      amount,
    );

    return sendSuccess(res, budget, "Budget updated successfully");
  });

  /**
   * DELETE /api/budgets/:id
   */
  delete = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.user!.id;

    await this.budgetService.delete(resolveParam(req.params.id), userId);

    return sendNoContent(res);
  });
}
