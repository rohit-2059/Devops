import 'dotenv/config';
import prisma from '../src/config/prisma.js';

async function main() {
  const users = await prisma.user.findMany({
    where: { role: 'USER' },
    select: { id: true, name: true, email: true },
    orderBy: { id: 'asc' },
  });

  if (users.length === 0) {
    throw new Error('No USER accounts found to assign the test.');
  }

  const now = new Date();
  const startDate = new Date(now.getTime() - 60 * 1000);
  const duration = 90;
  const endDate = new Date(now.getTime() + duration * 60 * 1000);
  const stamp = now.toISOString().slice(0, 16).replace(/[:T]/g, '-');

  const test = await prisma.test.create({
    data: {
      title: `Complete Feature Verification Test ${stamp}`,
      description: 'Covers hybrid format, hidden coding cases, proctoring, scheduling window, and assignment tracking.',
      testType: 'HYBRID',
      difficulty: 'MEDIUM',
      tags: 'complete,feature,hybrid,proctoring,tracking',
      duration,
      startDate,
      endDate,
      totalMarks: 100,
      totalQuestions: 4,
      tabSwitchingPolicy: 'RESTRICTED',
      webcamProctoring: true,
      microphoneProctoring: true,
      screenSharing: false,
      shuffleQuestions: true,
      autoSubmit: true,
      negativeMarking: false,
      maxAttempts: 1,
      status: 'PUBLISHED',
      questions: {
        create: [
          {
            type: 'MCQ',
            marks: 10,
            questionText: 'Which React hook is used to run side effects in functional components?',
            options: JSON.stringify(['useMemo', 'useEffect', 'useRef', 'useContext']),
            correctAnswer: '2',
          },
          {
            type: 'MCQ',
            marks: 10,
            questionText: 'What is the average time complexity of hash map lookup?',
            options: JSON.stringify(['O(1)', 'O(log n)', 'O(n)', 'O(n log n)']),
            correctAnswer: '1',
          },
          {
            type: 'CODING',
            marks: 40,
            problemStatement: 'Given an integer array, return the sum of all even numbers.',
            inputFormat: 'First line: n, second line: n space-separated integers.',
            outputFormat: 'Print one integer: sum of even values.',
            constraints: '1 <= n <= 100000, -1e9 <= arr[i] <= 1e9',
            sampleTestCases: JSON.stringify([
              { input: '5\n1 2 3 4 5', expectedOutput: '6' },
              { input: '4\n2 2 2 2', expectedOutput: '8' },
            ]),
            hiddenTestCases: JSON.stringify([
              { input: '3\n1 3 5', expectedOutput: '0' },
              { input: '6\n-2 -3 -4 10 11 12', expectedOutput: '16' },
              { input: '1\n0', expectedOutput: '0' },
            ]),
            supportedLangs: JSON.stringify(['javascript', 'python', 'cpp', 'java']),
            timeLimit: 2,
            memoryLimit: 256,
          },
          {
            type: 'CODING',
            marks: 40,
            problemStatement: 'Given a string s, check if it is a palindrome ignoring non-alphanumeric characters and case.',
            inputFormat: 'Single string s.',
            outputFormat: 'Print true or false in lowercase.',
            constraints: '1 <= s.length <= 200000',
            sampleTestCases: JSON.stringify([
              { input: 'A man, a plan, a canal: Panama', expectedOutput: 'true' },
              { input: 'race a car', expectedOutput: 'false' },
            ]),
            hiddenTestCases: JSON.stringify([
              { input: '0P', expectedOutput: 'false' },
              { input: 'No lemon, no melon', expectedOutput: 'true' },
              { input: ' ', expectedOutput: 'true' },
            ]),
            supportedLangs: JSON.stringify(['javascript', 'python', 'cpp', 'java']),
            timeLimit: 2,
            memoryLimit: 256,
          },
        ],
      },
    },
    include: {
      _count: { select: { questions: true } },
    },
  });

  await prisma.testAssignment.createMany({
    data: users.map((u) => ({
      testId: test.id,
      userId: u.id,
      status: 'PENDING',
    })),
  });

  console.log('Complete feature test created successfully.');
  console.log(`Test ID: ${test.id}`);
  console.log(`Title: ${test.title}`);
  console.log(`Status: PUBLISHED`);
  console.log(`Start (UTC): ${startDate.toISOString()}`);
  console.log(`End   (UTC): ${endDate.toISOString()}`);
  console.log(`Questions: ${test._count.questions}`);
  console.log(`Assigned users: ${users.length}`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
