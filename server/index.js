import express from "express";
import "dotenv/config";
import passport from "passport";
import cors from "cors";
import authRouter from "./routes/auth.js";
import userRouter from "./routes/user.js";
import indexRouter from "./routes/index.js";
import cookieParser from "cookie-parser";
import { prisma } from "./db/prisma.js";

const app = express();

app.set("trust proxy", 1);
const PORT = process.env.PORT;

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(passport.initialize());
app.use(cookieParser());

const allowedOrigins = new Set(
  [process.env.ADMIN_ORIGINS, "http://localhost:5173"].filter(Boolean),
);

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.has(origin))
        return this.callback(null, true);

      return callback(new Error("Origin not allowed by CORS"));
    },
    allowedHeaders: ["Content-Type", "Authorization"],
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
  }),
);

app.get("/health", (_req, res) => {
  res.status(200).json({ status: "ok" });
});

app.get("/ready", async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return res.status(200).json({ status: "ready" });
  } catch (error) {
    return res.status(503).json({ status: "unavailable" });
  }
});

app.use("/v1/auth", authRouter);

app.use("/v1", indexRouter);

app.use("/v1/user", userRouter);

app.listen(PORT, (error) =>
  error ? console.error(error) : console.log(`Port started at ${PORT}`),
);
