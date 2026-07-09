import { Request, Response } from "express";
import { CategoryService } from "./category.service";
import {
  asyncHandler,
  resolveParam,
  sendSuccess,
  sendCreated,
  sendNoContent,
} from "@/utils";
import { CreateCategoryBody } from "./category.validation";
import { CategoryType } from "./category.types";

export class CategoryController {
  private categoryService: CategoryService;

  constructor() {
    this.categoryService = new CategoryService();
  }

  /**
   * GET /api/categories?type=
   * Returns the user's categories plus shared system defaults.
   */
  getAll = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.user!.id;
    const type = req.query.type as CategoryType | undefined;

    const categories = await this.categoryService.list(userId, type);

    return sendSuccess(res, categories);
  });

  /**
   * POST /api/categories
   * Body: { name, type }
   */
  create = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.user!.id;
    const payload = req.body as CreateCategoryBody;

    const category = await this.categoryService.create(userId, payload);

    return sendCreated(res, category, "Category created successfully");
  });

  /**
   * DELETE /api/categories/:id  (user-owned categories only)
   */
  delete = asyncHandler(async (req: Request, res: Response) => {
    const userId = req.user!.id;

    await this.categoryService.delete(resolveParam(req.params.id), userId);

    return sendNoContent(res);
  });
}
