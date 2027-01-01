import { Router } from "express";
import jwt from "jsonwebtoken";
import { prisma } from "../db/prisma.js";
import { validPassword } from "../db/passwordUtils.js";
import jwtConfig from "../db/jwtConfig.js";
import { requireAdmin } from "../db/passport.js";
import { loginLimiter } from "../middleware/rate-limit.js";

const authRouter = Router();

authRouter.post("/login", loginLimiter, async (req, res, next) => {
  try {
    const { username, password } = req.body ?? {};

    if (typeof username !== "string" || typeof password !== "string") {
      return res
        .status(400)
        .json({ error: "Username and password are required" });
    }

    const user = await prisma.user.findUnique({
      where: { username },
      select: {
        id: true,
        username: true,
        passwordHash: true,
        tokenVersion: true,
      },
    });

    if (!user || !(await validPassword(password, user.passwordHash))) {
      return res.status(401).json({ error: "Invalid username or password" });
    }

    const accessToken = jwt.sign(
      { tokenVersion: user.tokenVersion },
      jwtConfig.secret,
      {
        algorithm: "HS256",
        subject: String(user.id),
        issuer: jwtConfig.issuer,
        audience: jwtConfig.audience,
        expiresIn: "30m",
      },
    );

    return res.json({
      accessToken,
      tokenType: "Bearer",
      expiresIn: 1800,
    });
  } catch (error) {
    return next(error);
  }
});

authRouter.post("/logout", requireAdmin, async (req, res, next) => {
  try {
    await prisma.user.update({
      where: { id: req.user.id },
      data: { tokenVersion: { increment: 1 } },
    });

    return res.sendStatus(204);
  } catch (error) {
    return next(error);
  }
});

export default authRouter;
