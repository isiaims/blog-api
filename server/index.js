import express from "express";
import "dotenv/config";
import passport from "passport";
import authRouter from "./routes/auth.js";
import { requireAdmin } from "./db/passport.js";

const app = express();
const PORT = process.env.PORT;

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(passport.initialize());

app.use("/auth", authRouter);

app.post("/posts", requireAdmin, async (req, res) => {
  res.json({ message: "This is an admin only route" });
});

app.listen(PORT, (error) =>
  error ? console.error(error) : console.log(`Port started at ${PORT}`),
);
