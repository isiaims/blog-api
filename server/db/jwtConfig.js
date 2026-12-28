import "dotenv/config";

const secret = process.env.JWT_SECRET;

if (!secret || Buffer.byteLength(secret, "utf-8") < 32) {
  throw new Error("JWT_SECRET must be set and at least 32 bytes long");
}

const jwtConfig = {
  secret,
  issuer: "blog-api",
  audience: "blog-admin",
};

export default jwtConfig;
