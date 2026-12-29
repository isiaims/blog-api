import { body, matchedData, validationResult } from "express-validator";
import { randomUUID } from "node:crypto";
import { prisma } from "../db/prisma.js";
import { PostCategory } from "@prisma/client";

const allowedCategories = Object.values(PostCategory);

const validatePost = [
  body("title")
    .isString()
    .bail()
    .trim()
    .notEmpty()
    .withMessage("Post title cannot be empty")
    .isLength({ max: 250 })
    .withMessage("Post title cannot exceed 250 characters"),
  body("excerpt")
    .optional()
    .isString()
    .bail()
    .trim()
    .isLength({ max: 320 })
    .withMessage("Excerpt cannot exceed 320 characters"),
  body("content")
    .isString()
    .bail()
    .trim()
    .notEmpty()
    .withMessage("Post cannot be empty"),
  body("categories")
    .optional()
    .customSanitizer((value) => (Array.isArray(value) ? value : [value]))
    .isArray()
    .bail()
    .custom((values) =>
      values.every((value) => allowedCategories.includes(value)),
    )
    .withMessage("One or more categories are invalid"),
];

function slugify(value) {
  return value
    .normalize("NFKD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export const createPost = [
  ...validatePost,
  async (req, res, next) => {
    const errors = validationResult(req);

    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    try {
      const { title, excerpt, content, categories = [] } = matchedData(req);
      const slug = slugify(title) || `post-${randomUUID()}`;

      const post = await prisma.post.create({
        data: {
          title,
          slug,
          excerpt,
          content,
          categories,
          authorId: req.user.id,
        },
        select: {
          id: true,
          slug: true,
          title: true,
          excerpt: true,
          status: true,
          createdAt: true,
        },
      });

      return res.status(201).json(post);
    } catch (error) {
      if (error?.code === "P2002") {
        return res.status(409).json({
          error: "A post with this title already exists",
        });
      }
      return next(error);
    }
  },
];

export const updatePost = [
  ...validatePost,
  async (req, res, next) => {
    const postId = Number(req.params.id);

    if (!Number.isSafeInteger(postId) || postId < 1) {
      return res.status(400).json({ error: "Invalid post ID" });
    }

    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    try {
      const { title, excerpt, content, categories = [] } = matchedData(req);

      const post = await prisma.post.update({
        where: { id: postId },
        data: {
          title,
          excerpt: excerpt ?? null,
          content,
          categories,
        },
        select: {
          id: true,
          slug: true,
          title: true,
          excerpt: true,
          status: true,
          updatedAt: true,
        },
      });

      return res.json(post);
    } catch (error) {
      if (error?.code === "P2025") {
        return res.status(404).json({ error: "Post not found" });
      }

      if (error?.code === "P2002") {
        return res
          .status(409)
          .json({ error: "That post URL slug is already in use" });
      }
      return next(error);
    }
  },
];

export const publishPost = async (req, res, next) => {
  const postId = Number(req.params.id);

  if (!Number.isSafeInteger(postId) || postId < 1) {
    return res.status(400).json({ error: "Invalid post ID" });
  }

  try {
    const updatedPost = await prisma.post.update({
      where: { id: postId },
      data: {
        status: "Published",
        publishedAt: new Date(),
        scheduledAt: null,
        removedAt: null,
      },
      select: {
        publishedAt: true,
        id: true,
        title: true,
        slug: true,
        status: true,
      },
    });

    return res.json(updatedPost);
  } catch (error) {
    if (error?.code === "P2025") {
      return res.status(404).json({ error: "Post not found" });
    }

    return next(error);
  }
};

export const removePost = async (req, res, next) => {
  const postId = Number(req.params.id);

  if (!Number.isSafeInteger(postId) || postId < 1) {
    return res.status(400).json({ error: "Invalid post ID" });
  }

  try {
    const removedPost = await prisma.post.update({
      where: { id: postId },
      data: {
        status: "Removed",
        publishedAt: null,
        scheduledAt: null,
        removedAt: new Date(),
      },
      select: {
        removedAt: true,
        id: true,
        title: true,
        slug: true,
        status: true,
      },
    });

    return res.json(removedPost);
  } catch (error) {
    if (error?.code === "P2025") {
      return res.status(404).json({ error: "Post not found" });
    }

    return next(error);
  }
};

export const archivePost = async (req, res, next) => {
  const postId = Number(req.params.id);

  if (!Number.isSafeInteger(postId) || postId < 1) {
    return res.status(400).json({ error: "Invalid post ID" });
  }

  try {
    const archivedPost = await prisma.post.update({
      where: { id: postId },
      data: {
        status: "Archived",
      },
      select: {
        id: true,
        title: true,
        slug: true,
        status: true,
      },
    });

    return res.json(archivedPost);
  } catch (error) {
    if (error?.code === "P2025") {
      return res.status(404).json({ error: "Post not found" });
    }

    return next(error);
  }
};

export const unArchivePost = async (req, res, next) => {
  const postId = Number(req.params.id);

  if (!Number.isSafeInteger(postId) || postId < 1) {
    return res.status(400).json({ error: "Invalid post ID" });
  }

  try {
    const post = await prisma.post.findUnique({
      where: { id: postId },
      select: {
        status: true,
        publishedAt: true,
        scheduledAt: true,
      },
    });

    if (!post) {
      return res.status(404).json({ error: "Post not found" });
    }

    if (post.status !== "Archived") {
      return res.status(409).json({ error: "Post is not archived" });
    }

    const status = post.publishedAt
      ? "Published"
      : post.scheduledAt
        ? "Scheduled"
        : "Draft";

    const unarchivedPost = await prisma.post.update({
      where: { id: postId },
      data: { status },
      select: {
        id: true,
        title: true,
        slug: true,
        status: true,
        publishedAt: true,
        scheduledAt: true,
      },
    });

    return res.json(unarchivedPost);
  } catch (error) {
    return next(error);
  }
};

export const deletePost = async (req, res, next) => {
  const postId = Number(req.params.id);

  if (!Number.isSafeInteger(postId) || postId < 1) {
    return res.status(400).json({ error: "Invalid post ID" });
  }

  try {
    const deleted = await prisma.post.delete({
      where: { id: postId },
    });

    return res.sendStatus(204);
  } catch (error) {
    if (error?.code === "P2025") {
      return res.status(404).json({ error: "Post not found" });
    }
    return next(error);
  }
};

export const schedulePost = async (req, res, next) => {
  const postId = Number(req.params.id);

  if (!Number.isSafeInteger(postId) || postId < 1) {
    return res.status(400).json({ error: "Invalid post ID" });
  }

  const scheduledFor = req.body?.scheduledFor;

  if (typeof scheduledFor !== "string" || !scheduledFor.trim()) {
    return res
      .status(400)
      .json({ error: "Provide scheduledFor as a date string" });
  }

  const schedule = new Date(scheduledFor);

  if (!Number.isFinite(schedule.getTime())) {
    return res.status(400).json({ error: "Invalid scheduledFor date" });
  }

  if (schedule <= new Date()) {
    return res
      .status(400)
      .json({ error: "Scheduled date must be in the future" });
  }

  try {
    const scheduledPost = await prisma.post.update({
      where: { id: postId },
      data: {
        status: "Scheduled",
        scheduledAt: schedule,
        publishedAt: null,
        removedAt: null,
      },
      select: { id: true, status: true, title: true, scheduledAt: true },
    });

    return res.json(scheduledPost);
  } catch (error) {
    if (error?.code === "P2025") {
      return res.status(404).json({ error: "Post not found" });
    }
    return next(error);
  }
};
