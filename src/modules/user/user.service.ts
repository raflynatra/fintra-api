import { UserRepository } from "./user.repository";
import { UserNotFoundError, ValidationError } from "@/error";
import { logWarn, logError } from "@/configs";
import { UpdateUserRequest } from "./user.types";

export class UserService {
  private userRepo: UserRepository;

  constructor() {
    this.userRepo = new UserRepository();
  }

  async getMe(userId: string) {
    try {
      const user = await this.userRepo.findById(userId);

      if (!user) {
        logWarn("Get profile failed - user not found", { userId });
        throw new UserNotFoundError("User not found");
      }

      return user;
    } catch (error) {
      if (error instanceof UserNotFoundError) throw error;
      logError("Get profile failed - unexpected error", error, { userId });
      throw error;
    }
  }

  async updateMe(userId: string, payload: UpdateUserRequest) {
    try {
      const updatedUser = await this.userRepo.updateById(userId, payload);

      if (!updatedUser) {
        logWarn("Update profile failed - user not found", { userId });
        throw new UserNotFoundError("User not found");
      }

      return updatedUser;
    } catch (error) {
      if (
        error instanceof UserNotFoundError ||
        error instanceof ValidationError
      ) {
        throw error;
      }
      logError("Update profile failed - unexpected error", error, { userId });
      throw error;
    }
  }

  async deleteMe(userId: string) {
    try {
      const deletedUser = await this.userRepo.delete(userId);

      if (!deletedUser) {
        logWarn("Delete profile failed - user not found", { userId });
        throw new UserNotFoundError("User not found");
      }

      return deletedUser;
    } catch (error) {
      if (error instanceof UserNotFoundError) throw error;
      logError("Delete profile failed - unexpected error", error, { userId });
      throw error;
    }
  }
}
