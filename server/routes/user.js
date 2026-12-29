import { Router } from "express";
import { requireAdmin } from "../db/passport.js";
import {
  archivePost,
  createPost,
  publishPost,
  removePost,
  schedulePost,
  unArchivePost,
  updatePost,
} from "../controllers/user.js";

const userRouter = Router();

userRouter.post("/posts", requireAdmin, createPost);

userRouter.put("/posts/:id", requireAdmin, updatePost);

userRouter.patch("/posts/:id/publish", requireAdmin, publishPost);

userRouter.patch("/posts/:id/unpublish", requireAdmin, removePost);

userRouter.patch("/posts/:id/archive", requireAdmin, archivePost);

userRouter.patch("/posts/:id/unarchive", requireAdmin, unArchivePost);

userRouter.patch("/posts/:id/schedule", requireAdmin, schedulePost);

export default userRouter;
