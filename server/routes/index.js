import { Router } from "express";
import {
  createComment,
  createPostComment,
  getArchivedPosts,
  getCommentReplies,
  getDraftPosts,
  getPostComments,
  getPostReactionSummary,
  getPublishedPosts,
  getRemovedPosts,
  getScheduledPosts,
  paginate,
  setPostReaction,
} from "../controllers/index.js";
import { requireAdmin } from "../db/passport.js";

const indexRouter = Router();

indexRouter.get("/published", paginate(), getPublishedPosts);

indexRouter.get("/scheduled", requireAdmin, paginate(), getScheduledPosts);

indexRouter.get("/drafts", requireAdmin, paginate(), getDraftPosts);

indexRouter.get("/archive", requireAdmin, paginate(), getArchivedPosts);

indexRouter.get("/removed", requireAdmin, paginate(), getRemovedPosts);

indexRouter.post("/posts/:id/comments", createPostComment);

indexRouter.post("/comments/:id/replies", createComment);

indexRouter.get("/posts/:id/comments", paginate(20, 100), getPostComments);

indexRouter.get("/comments/:id/replies", paginate(20, 100), getCommentReplies);

indexRouter.put("/posts/:id/reaction", setPostReaction);

indexRouter.post("/posts/:id/reaction", getPostReactionSummary);

export default indexRouter;
