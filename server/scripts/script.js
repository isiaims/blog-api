import "dotenv/config";
import { prisma } from "../db/prisma.js";
import { genPassword } from "../db/passwordUtils.js";

async function main() {
  const username = process.env.ADMIN_USERNAME;
  const password = process.env.ADMIN_PASSWORD;

  if (!username || !password) {
    throw new Error(
      "Set ADMIN_USERNAME and ADMIN_PASSWORD before running setup",
    );
  }

  if (Buffer.byteLength(password, "utf8") > 72) {
    throw new Error("ADMIN_PASSWORD must be at most 72 UTF-8 bytes");
  }

  const userCount = await prisma.user.count();

  if (userCount > 0) {
    throw new Error("A user already exists, request rejected");
  }

  const { hash: passwordHash } = await genPassword(password);

  const user = await prisma.user.create({
    data: { username, passwordHash },
    select: { id: true, username: true, createdAt: true },
  });

  console.log(`Created admin account "${user.username}" (id ${user.id})`);
}

try {
  await main();
} catch (error) {
  console.error("Admin setup failed:", error.message);
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
