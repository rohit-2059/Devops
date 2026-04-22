import 'dotenv/config';
import prisma from '../src/config/prisma.js';

async function main() {
  const users = await prisma.user.findMany({
    where: { role: 'USER' },
    select: { id: true, email: true, name: true },
    orderBy: { id: 'asc' },
  });

  if (users.length < 2) {
    throw new Error('Need at least 2 USER accounts before recreating test.');
  }

  await prisma.$transaction([
    prisma.testAssignment.deleteMany({}),
    prisma.question.deleteMany({}),
    prisma.test.deleteMany({}),
  ]);

  const test = await prisma.test.create({
    data: {
      title: 'Hybrid Assessment: Logic + Coding',
      description:
        'Part A: MCQ fundamentals. Part B: coding with strict output matching and hidden evaluation cases.',
      testType: 'HYBRID',
      difficulty: 'MEDIUM',
      tags: 'hybrid,mcq,coding,palindrome',
      duration: 45,
      totalMarks: 110,
      totalQuestions: 2,
      tabSwitchingPolicy: 'MONITORED',
      autoSubmit: true,
      maxAttempts: 1,
      status: 'DRAFT',
      questions: {
        create: [
          {
            type: 'MCQ',
            marks: 10,
            negativeMarks: 0,
            questionText:
              'In React, which hook should be used to run side effects such as API calls after render?',
            options: JSON.stringify(['useState', 'useEffect', 'useMemo', 'useRef']),
            correctAnswer: '2',
          },
          {
            type: 'CODING',
            marks: 100,
            negativeMarks: 0,
            problemStatement:
              'Given a string s, determine whether it is a palindrome after converting uppercase letters to lowercase and removing all non-alphanumeric characters. Print true if it is a palindrome, otherwise print false.',
            inputFormat:
              'A single line containing the string s. The string may include spaces, punctuation, digits, and letters.',
            outputFormat:
              'Print exactly one token: true or false (lowercase). Do not print extra spaces or lines.',
            constraints:
              '1 <= s.length <= 2 * 10^5\nUse O(n) time and O(1) or O(n) extra space.',
            sampleTestCases: JSON.stringify([
              {
                input: 'A man, a plan, a canal: Panama',
                expectedOutput: 'true',
              },
              {
                input: 'race a car',
                expectedOutput: 'false',
              },
            ]),
            hiddenTestCases: JSON.stringify([
              { input: ' ', expectedOutput: 'true' },
              { input: '0P', expectedOutput: 'false' },
              { input: 'No lemon, no melon', expectedOutput: 'true' },
              { input: 'ab_a', expectedOutput: 'true' },
              { input: 'abc', expectedOutput: 'false' },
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
    data: users.slice(0, 2).map((u) => ({
      testId: test.id,
      userId: u.id,
      status: 'PENDING',
    })),
  });

  console.log('Recreated test successfully.');
  console.log(`New test id: ${test.id} (status: ${test.status})`);
  console.log('Assigned users:');
  users.slice(0, 2).forEach((u) => {
    console.log(`- ${u.id}: ${u.name} <${u.email}>`);
  });
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
