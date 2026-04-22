import 'dotenv/config';
import bcrypt from 'bcrypt';
import prisma from '../src/config/prisma.js';

async function main() {
  const adminEmail = 'admin@test.com';
  const defaultAdminPassword = 'admin123';

  // Keep only admin account, wipe all non-admin data and all tests/results.
  await prisma.$transaction([
    prisma.testAssignment.deleteMany({}),
    prisma.question.deleteMany({}),
    prisma.test.deleteMany({}),
    prisma.user.deleteMany({ where: { role: 'USER' } }),
  ]);

  let admin = await prisma.user.findUnique({ where: { email: adminEmail } });
  if (!admin) {
    const adminHash = await bcrypt.hash(defaultAdminPassword, 10);
    admin = await prisma.user.create({
      data: {
        name: 'Admin',
        email: adminEmail,
        password: adminHash,
        role: 'ADMIN',
      },
    });
  }

  const userPasswordRaw = 'Password123';
  const userPasswordHash = await bcrypt.hash(userPasswordRaw, 10);

  const user1 = await prisma.user.create({
    data: {
      name: 'Rohan Singh',
      email: 'rohan.user@test.com',
      password: userPasswordHash,
      role: 'USER',
    },
  });

  const user2 = await prisma.user.create({
    data: {
      name: 'Aisha Khan',
      email: 'aisha.user@test.com',
      password: userPasswordHash,
      role: 'USER',
    },
  });

  const draftTest = await prisma.test.create({
    data: {
      title: 'Palindrome Coding Assessment',
      description: 'Return true if the given string is a palindrome after sanitization.',
      testType: 'CODING',
      difficulty: 'EASY',
      duration: 30,
      totalMarks: 100,
      totalQuestions: 1,
      autoSubmit: true,
      status: 'DRAFT',
      questions: {
        create: [
          {
            type: 'CODING',
            marks: 100,
            negativeMarks: 0,
            problemStatement:
              'Given a string s, return true if it is a palindrome, or false otherwise. Ignore non-alphanumeric characters and case.',
            inputFormat: 'A single string s.',
            outputFormat: 'Print true or false.',
            constraints: '1 <= s.length <= 2 * 10^5',
            sampleTestCases: JSON.stringify([
              { input: 'A man, a plan, a canal: Panama', expectedOutput: 'true' },
            ]),
            hiddenTestCases: JSON.stringify([
              { input: 'race a car', expectedOutput: 'false' },
              { input: ' ', expectedOutput: 'true' },
            ]),
            supportedLangs: JSON.stringify(['javascript', 'python', 'cpp', 'java']),
            timeLimit: 2,
            memoryLimit: 256,
          },
        ],
      },
    },
    include: { questions: true },
  });

  await prisma.testAssignment.createMany({
    data: [
      { testId: draftTest.id, userId: user1.id, status: 'PENDING' },
      { testId: draftTest.id, userId: user2.id, status: 'PENDING' },
    ],
  });

  console.log('Demo data prepared successfully.');
  console.log(`Admin: ${admin.email} / ${defaultAdminPassword}`);
  console.log(`User 1: ${user1.email} / ${userPasswordRaw}`);
  console.log(`User 2: ${user2.email} / ${userPasswordRaw}`);
  console.log(`Draft test id: ${draftTest.id} (status: ${draftTest.status})`);
  console.log('Users are assigned but test is still DRAFT (not visible to users until published).');
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
