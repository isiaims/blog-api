import { rateLimit } from "express-rate-limit";

const makeLimiter = (limit, windowMs, message) =>
  rateLimit({
    windowMs,
    limit,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: message },
  });

export const loginLimiter = makeLimiter(
  5,
  15 * 60 * 1000,
  "Too many attempts. Try again later.",
);

export const commentLimiter = makeLimiter(
  5,
  10 * 60 * 1000,
  "Too many attempts. Try again later.",
);

export const reactionLimiter = makeLimiter(
  30,
  60 * 1000,
  "Too many attempts. Try again shortly.",
);
