import { Response, Request } from "express";
import { UserService } from "./user.service";
import { asyncHandler, sendSuccess, sendNoContent } from "@/utils";
import { UpdateUserRequest } from "./user.types";

export class UserController {
  private userService: UserService;

  constructor() {
    this.userService = new UserService();
  }

  getMe = asyncHandler(async (req: Request, res: Response) => {
    const user = await this.userService.getMe(req.user!.id);

    return sendSuccess(res, user);
  });

  updateMe = asyncHandler(async (req: Request, res: Response) => {
    const payload = req.body as UpdateUserRequest;

    const user = await this.userService.updateMe(req.user!.id, payload);

    return sendSuccess(res, user, "Profile updated successfully");
  });

  deleteMe = asyncHandler(async (req: Request, res: Response) => {
    await this.userService.deleteMe(req.user!.id);

    return sendNoContent(res);
  });
}
