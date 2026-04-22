import 'dotenv/config';
import prisma from '../src/config/prisma.js';

async function main() {
  const users = await prisma.user.findMany({
    select: { id: true, name: true, email: true, role: true },
    orderBy: { id: 'asc' },
  });

  const tests = await prisma.test.findMany({
    select: { id: true, title: true, status: true, createdAt: true },
    orderBy: { id: 'desc' },
  });

  const assignments = await prisma.testAssignment.findMany({
    select: { id: true, userId: true, testId: true, status: true, score: true },
    orderBy: { id: 'asc' },
  });

  console.log(JSON.stringify({ users, tests, assignments }, null, 2));
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
