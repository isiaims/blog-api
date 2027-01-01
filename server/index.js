import express from "express";
import "dotenv/config";
import passport from "passport";
import authRouter from "./routes/auth.js";
import userRouter from "./routes/user.js";
import indexRouter from "./routes/index.js";
import cookieParser from "cookie-parser";

const app = express();

app.set("trust proxy", 1);
const PORT = process.env.PORT;

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(passport.initialize());
app.use(cookieParser());

app.use("/v1/auth", authRouter);

app.use("/v1", indexRouter);

app.use("/v1/user", userRouter);

app.listen(PORT, (error) =>
  error ? console.error(error) : console.log(`Port started at ${PORT}`),
);
