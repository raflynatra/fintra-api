import { Request, Response } from "express";
import { AccountService } from "./account.service";
import {
  asyncHandler,
  resolveParam,
  sendSuccess,
  sendCreated,
  sendNoContent,
} from "@/utils";
import { CreateAccountBody, UpdateAccountBody } from "./account.validation";

export class AccountController {
  private accountService: AccountService;

  constructor() {
    this.accountService = new AccountService();
  }

  /**
   * GET /api/accounts?includeArchived=
   * Returns the user's accounts, each with its derived current balance.
   */
  getAll = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.user!.id;
    // validate() parses a copy of the request, so req.query is still raw strings.
    const includeArchived = req.query.includeArchived === "true";

    const accounts = await this.accountService.list(userId, { includeArchived });

    return sendSuccess(res, accounts);
  });

  /**
   * GET /api/accounts/:id
   */
  get = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.user!.id;

    const account = await this.accountService.get(
      resolveParam(req.params.id),
      userId,
    );

    return sendSuccess(res, account);
  });

  /**
   * POST /api/accounts
   * Body: { name, type, initialBalance? }
   */
  create = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.user!.id;
    const payload = req.body as CreateAccountBody;

    const account = await this.accountService.create(userId, payload);

    return sendCreated(res, account, "Account created successfully");
  });

  /**
   * PUT /api/accounts/:id
   * Body: { name?, type?, initialBalance?, isArchived? }
   */
  update = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.user!.id;
    const payload = req.body as UpdateAccountBody;

    const account = await this.accountService.update(
      resolveParam(req.params.id),
      userId,
      payload,
    );

    return sendSuccess(res, account, "Account updated successfully");
  });

  /**
   * DELETE /api/accounts/:id  (archives the account — history is kept)
   */
  delete = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.user!.id;

    await this.accountService.archive(resolveParam(req.params.id), userId);

    return sendNoContent(res);
  });
}
