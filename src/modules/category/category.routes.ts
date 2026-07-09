import { Router } from "express";
import { CategoryController } from "./category.controller";
import { authenticate } from "@/middlewares/auth-middleware";
import { validate } from "@/middlewares/validate-middleware";
import {
  createCategorySchema,
  deleteCategorySchema,
  listCategoriesSchema,
} from "./category.validation";

const router = Router();
const categoryController = new CategoryController();

router.get(
  "/",
  authenticate,
  validate(listCategoriesSchema),
  categoryController.getAll,
);

router.post(
  "/",
  authenticate,
  validate(createCategorySchema),
  categoryController.create,
);

router.delete(
  "/:id",
  authenticate,
  validate(deleteCategorySchema),
  categoryController.delete,
);

export { router as categoryRouter };
