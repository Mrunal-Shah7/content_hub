import { PrismaClient, Role } from "@prisma/client";
import bcrypt from "bcrypt";
import { seedDefaultTemplates } from "./seedDefaultTemplates";

const prisma = new PrismaClient();

const SALT_ROUNDS = 12;

async function main() {
  const email = "admin@agency.com";
  const passwordHash = await bcrypt.hash("admin123", SALT_ROUNDS);

  await prisma.user.upsert({
    where: { email },
    create: {
      email,
      name: "Admin",
      passwordHash,
      role: Role.ADMIN,
      isActive: true,
    },
    update: {
      name: "Admin",
      passwordHash,
      role: Role.ADMIN,
      isActive: true,
    },
  });

  await seedDefaultTemplates(prisma);
  console.log("Seed complete: admin@agency.com (password: admin123), 24 default templates");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
