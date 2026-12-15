import "dotenv/config";
import bcrypt from "bcryptjs";
import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";
import { db } from "../src/prisma/db.ts";

const terminal = createInterface({ input: stdin, output: stdout });

async function main() {
  const fullName = (await terminal.question("Administrator full name: ")).trim();
  const email = (await terminal.question("Administrator email: "))
    .trim()
    .toLowerCase();
const password = process.env.ADMIN_INITIAL_PASSWORD ?? "";

if (!password) {
  throw new Error("ADMIN_INITIAL_PASSWORD was not provided.");
}

  if (!fullName || !email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error("Enter a valid name and email address.");
  }

  if (password.length < 12) {
    throw new Error("Password must contain at least 12 characters.");
  }

  await db.connect();

  try {
    const existingUser = await db.orm.public.User
      .where({ email })
      .first();

    if (existingUser) {
      throw new Error(
        "This email already belongs to an account. No account was created.",
      );
    }

    const passwordHash = await bcrypt.hash(password, 12);

    await db.orm.public.User.create({
      email,
      fullName,
      passwordHash,
      role: "admin",
      isActive: true,
    });

    console.log("\nAdministrator account created successfully.");
    console.log(`Email: ${email}`);
  } finally {
    await db.close();
  }
}

main()
  .catch((error) => {
    console.error("\nAdministrator creation failed:", error);
    process.exitCode = 1;
  })
  .finally(() => {
    terminal.close();
  });
