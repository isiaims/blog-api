import passport from "passport";
import { ExtractJwt, Strategy as JWTStrategy } from "passport-jwt";
import jwtConfig from "./jwtConfig.js";
import { prisma } from "./prisma.js";

passport.use(
  new JWTStrategy(
    {
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      secretOrKey: jwtConfig.secret,
      algorithms: ["HS256"],
      issuer: jwtConfig.issuer,
      audience: jwtConfig.audience,
    },
    async (payload, done) => {
      try {
        const id = Number(payload.sub);

        if (!Number.isSafeInteger(id) || id < 1) {
          return done(null, false);
        }

        const user = await prisma.user.findUnique({
          where: { id },
          select: { id: true, username: true, tokenVersion: true },
        });

        if (
          !user ||
          !Number.isSafeInteger(payload.tokenVersion) ||
          payload.tokenVersion !== user.tokenVersion
        ) {
          return done(null, false);
        }

        return done(null, { id: user.id, username: user.username });
      } catch (error) {
        return done(error);
      }
    },
  ),
);

export const requireAdmin = passport.authenticate("jwt", {
  session: false,
});
