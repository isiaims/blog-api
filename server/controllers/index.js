import { body, matchedData, validationResult } from "express-validator";
import { prisma } from "../db/prisma.js";
import { randomUUID } from "node:crypto";

export const paginate = (defaultLimit = 10, maxLimit = 100) => {
  return (req, res, next) => {
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(
      maxLimit,
      Math.max(1, Number.parseInt(req.query.limit, 10) || defaultLimit),
    );

    req.pagination = { skip: (page - 1) * limit, take: limit };

    res.paginate = (data, totalItems) => {
      const totalPages = Math.ceil(totalItems / limit);

      return res.json({
        data,
        pagination: {
          currentPage: page,
          totalPages,
          totalItems,
          itemsPerPage: limit,
          hasNextPage: page < totalPages,
          hasPreviousPage: page > 1,
        },
      });
    };

    next();
  };
};

export const getPublishedPosts = async (req, res, next) => {
  try {
    const now = new Date();

    await prisma.post.updateMany({
      where: {
        status: "Scheduled",
        scheduledAt: { lte: now },
      },
      data: {
        status: "Published",
        publishedAt: now,
        scheduledAt: null,
      },
    });

    const [post, totalItems] = await prisma.$transaction([
      prisma.post.findMany({
        where: { status: "Published" },
        ...req.pagination,
        orderBy: { createdAt: "desc" },
      }),
      prisma.post.count({ where: { status: "Published" } }),
    ]);

    res.paginate(post, totalItems);
  } catch (error) {
    next(error);
  }
};

export const getScheduledPosts = async (req, res, next) => {
  try {
    const [posts, totalItems] = await prisma.$transaction([
      prisma.post.findMany({
        where: { status: "Scheduled" },
        ...req.pagination,
        orderBy: { scheduledAt: "asc" },
      }),

      prisma.post.count({ where: { status: "Scheduled" } }),
    ]);

    return res.paginate(posts, totalItems);
  } catch (error) {
    next(error);
  }
};

export const getDraftPosts = async (req, res, next) => {
  try {
    const [posts, totalItems] = await prisma.$transaction([
      prisma.post.findMany({
        where: { status: "Draft" },
        ...req.pagination,
        orderBy: { createdAt: "asc" },
      }),

      prisma.post.count({ where: { status: "Draft" } }),
    ]);

    return res.paginate(posts, totalItems);
  } catch (error) {
    next(error);
  }
};

export const getRemovedPosts = async (req, res, next) => {
  try {
    const [posts, totalItems] = await prisma.$transaction([
      prisma.post.findMany({
        where: { status: "Removed" },
        ...req.pagination,
        orderBy: { removedAt: "desc" },
      }),

      prisma.post.count({ where: { status: "Removed" } }),
    ]);

    return res.paginate(posts, totalItems);
  } catch (error) {
    next(error);
  }
};

export const getArchivedPosts = async (req, res, next) => {
  try {
    const [posts, totalItems] = await prisma.$transaction([
      prisma.post.findMany({
        where: { status: "Archived" },
        ...req.pagination,
      }),

      prisma.post.count({ where: { status: "Archived" } }),
    ]);

    return res.paginate(posts, totalItems);
  } catch (error) {
    next(error);
  }
};

export const getPostComments = async (req, res, next) => {
  const postId = Number(req.params.id);

  if (!Number.isSafeInteger(postId) || postId < 1) {
    return res.status(400).json({ error: "Invalid post ID" });
  }

  try {
    const where = { postId };
    const post = await prisma.post.findFirst({
      where: { id: postId, status: "Published" },
      select: { id: true },
    });

    if (!post) return res.status(404).json({ error: "Post not found." });

    const [comments, totalItems] = await prisma.$transaction([
      prisma.comment.findMany({
        where,
        ...req.pagination,
        orderBy: [{ createdAt: "asc" }, { id: "asc" }],
        select: {
          id: true,
          username: true,
          content: true,
          parentId: true,
          createdAt: true,
          updatedAt: true,
          _count: { select: { replies: true } },
        },
      }),
      prisma.comment.count({ where }),
    ]);

    const commentsWithReplyCount = comments.map(({ _count, ...comment }) => ({
      ...comment,
      hasReplies: _count.replies > 0,
    }));

    return res.paginate(commentsWithReplyCount, totalItems);
  } catch (error) {
    return next(error);
  }
};

export const getCommentReplies = async (req, res, next) => {
  const commentId = Number(req.params.id);

  if (!Number.isSafeInteger(commentId) || commentId < 1) {
    return res.status(400).json({ error: "Invalid comment ID" });
  }

  try {
    const publishedPostFilter = {
      post: { is: { status: "Published" } },
    };

    const parent = await prisma.comment.findFirst({
      where: { id: commentId, ...publishedPostFilter },
      select: { id: true },
    });

    if (!parent) {
      return res.status(404).json({ error: "Comment not found" });
    }

    const where = {
      parentId: commentId,
      ...publishedPostFilter,
    };

    const [replies, totalItems] = await prisma.$transaction([
      prisma.comment.findMany({
        where,
        ...req.pagination,
        orderBy: [{ createdAt: "asc" }, { id: "asc" }],
        select: {
          id: true,
          username: true,
          content: true,
          parentId: true,
          createdAt: true,
          updatedAt: true,
          _count: { select: { replies: true } },
        },
      }),
      prisma.comment.count({ where }),
    ]);

    const result = replies.map(({ _count, ...reply }) => ({
      ...reply,
      hasReplies: _count.replies > 0,
    }));

    return res.paginate(result, totalItems);
  } catch (error) {
    return next(error);
  }
};

const validateComment = [
  body("username")
    .optional()
    .isString()
    .bail()
    .trim()
    .isLength({ max: 15 })
    .withMessage("Username cannot exceed 15 characters"),
  body("content")
    .isString()
    .bail()
    .trim()
    .notEmpty()
    .withMessage("Comment cannot be empty"),
];

export const createPostComment = [
  ...validateComment,
  async (req, res, next) => {
    const errors = validationResult(req);

    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const postId = Number(req.params.id);
    if (!Number.isSafeInteger(postId) || postId < 1) {
      return res.status(400).json({ error: "Invalid post ID" });
    }
    const { username, content } = matchedData(req);

    try {
      const comment = await prisma.$transaction(async (tx) => {
        const post = await tx.post.findFirst({
          where: { id: postId, status: "Published" },
          select: { id: true },
        });

        if (!post) return null;

        return tx.comment.create({
          data: { username: username?.trim() || null, content, postId },
          select: {
            id: true,
            username: true,
            content: true,
            postId: true,
            createdAt: true,
          },
        });
      });

      if (!comment) return res.status(404).json({ error: "Post not found." });

      return res.status(201).json(comment);
    } catch (error) {
      return next(error);
    }
  },
];

export const createComment = [
  ...validateComment,
  async (req, res, next) => {
    const errors = validationResult(req);

    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const parentId = Number(req.params.id);
    if (!Number.isSafeInteger(parentId) || parentId < 1) {
      return res.status(400).json({ error: "Invalid post ID" });
    }
    const { username, content } = matchedData(req);

    try {
      const reply = await prisma.$transaction(async (tx) => {
        const parent = await tx.comment.findFirst({
          where: { id: parentId, post: { is: { status: "Published" } } },
          select: { id: true, postId: true },
        });

        if (!parent) return null;

        return tx.comment.create({
          data: {
            username: username?.trim() || null,
            content,
            postId: parent.postId,
            parentId: parent.id,
          },
          select: {
            id: true,
            username: true,
            content: true,
            postId: true,
            parentId: true,
            createdAt: true,
          },
        });
      });

      if (!reply) return res.status(404).json({ error: "Comment not found." });

      return res.status(201).json(reply);
    } catch (error) {
      return next(error);
    }
  },
];

const reactionTypes = ["Like", "Love", "Dislike", "Insightful"];

export const setPostReaction = [
  body("type").isIn(reactionTypes).withMessage("Invalid reaction type"),

  async (req, res, next) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const postId = Number(req.params.id);
    if (!Number.isSafeInteger(postId) || postId < 1) {
      return res.status(400).json({ error: "Invalid post ID" });
    }

    try {
      const post = await prisma.post.findFirst({
        where: { id: postId, status: "Published" },
        select: { id: true },
      });

      if (!post) {
        return res.status(404).json({ error: "Post not found" });
      }

      let visitorToken = req.cookies?.reactionVisitor;

      if (
        typeof visitorToken !== "string" ||
        !/^[0-9a-f-]{36}$/i.test(visitorToken)
      ) {
        visitorToken = randomUUID();
        res.cookie("reactionVisitor", visitorToken, {
          httpOnly: true,
          secure: process.env.NODE_ENV === "production",
          sameSite: "lax",
          path: "/",
          maxAge: 365 * 24 * 60 * 60 * 1000,
        });
      }

      const { type } = matchedData(req);

      const reaction = await prisma.postReaction.upsert({
        where: {
          postId_visitorToken: { postId, visitorToken },
        },
        create: { postId, visitorToken, type },
        update: { type },
        select: {
          postId: true,
          type: true,
          createdAt: true,
        },
      });

      return res.json(reaction);
    } catch (error) {
      return next(error);
    }
  },
];

export const getPostReactionSummary = async (req, res, next) => {
  const postId = Number(req.params.id);

  if (!Number.isSafeInteger(postId) || postId < 1) {
    return res.status(400).json({ error: "Invalid post ID" });
  }

  try {
    const post = await prisma.post.findFirst({
      where: { id: postId, status: "Published" },
      select: { id: true },
    });

    if (!post) {
      return res.status(404).json({ error: "Post not found" });
    }

    const visitorToken = req.cookies?.reactionVisitor;

    const [groups, myReaction] = await Promise.all([
      prisma.postReaction.groupBy({
        by: ["type"],
        where: { postId },
        _count: { _all: true },
      }),
      visitorToken
        ? prisma.postReaction.findUnique({
            where: { postId_visitorToken: { postId, visitorToken } },
            select: { type: true },
          })
        : null,
    ]);

    const counts = Object.fromEntries(reactionTypes.map((type) => [type, 0]));
    for (const group of groups) {
      counts[group.type] = group._count._all;
    }

    return res.json({
      counts,
      total: Object.values(counts).reduce((sum, count) => sum + count, 0),
      myReaction: myReaction?.type ?? null,
    });
  } catch (error) {
    return next(error);
  }
};
