import { Response, Request } from "express";
import { UserService } from "./user.service";
import { asyncHandler, resolveParam, sendSuccess, sendNoContent, sendCreated } from "@/utils";
import { CreateUserRequest, UpdateUserRequest } from "./user.types";

export class UserController {
  private userService: UserService;

  constructor() {
    this.userService = new UserService();
  }

  getAll = asyncHandler(async (_req: Request, res: Response) => {
    const users = await this.userService.getAll();

    return sendSuccess(res, users);
  });

  get = asyncHandler(async (req: Request, res: Response) => {
    const user = await this.userService.get(resolveParam(req.params.id));

    return sendSuccess(res, user);
  });

  create = asyncHandler(async (req: Request, res: Response) => {
    const payload = req.body as CreateUserRequest;

    await this.userService.create(payload);

    return sendCreated(res, null, "User created successfully");
  });

  update = asyncHandler(async (req: Request, res: Response) => {
    const request = req.body as UpdateUserRequest;

    await this.userService.update(resolveParam(req.params.id), request);

    return sendSuccess(res, null, "User updated successfully");
  });

  delete = asyncHandler(async (req: Request, res: Response) => {
    await this.userService.delete(resolveParam(req.params.id));

    return sendNoContent(res);
  });
}
