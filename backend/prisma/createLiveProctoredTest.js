import 'dotenv/config';
import prisma from '../src/config/prisma.js';

function getNextIstTime(hour, minute) {
  const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
  const now = new Date();
  const nowIst = new Date(now.getTime() + IST_OFFSET_MS);

  const datePart = nowIst.toISOString().slice(0, 10);
  let target = new Date(`${datePart}T${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}:00+05:30`);

  if (target <= now) {
    const tomorrowIst = new Date(nowIst.getTime() + 24 * 60 * 60 * 1000);
    const tomorrowDatePart = tomorrowIst.toISOString().slice(0, 10);
    target = new Date(`${tomorrowDatePart}T${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}:00+05:30`);
  }

  return target;
}

async function main() {
  const users = await prisma.user.findMany({
    where: { role: 'USER' },
    select: { id: true, name: true, email: true },
    orderBy: { id: 'asc' },
  });

  if (users.length === 0) {
    throw new Error('No USER accounts found to assign the test.');
  }

  const startDate = getNextIstTime(23, 5); // 11:05 PM IST next occurrence
  const duration = 90;
  const endDate = new Date(startDate.getTime() + duration * 60 * 1000);

  const test = await prisma.test.create({
    data: {
      title: 'Live Proctored Hybrid Assessment',
      description: 'MCQ + Coding test with shown and hidden cases. Full proctoring enabled.',
      testType: 'HYBRID',
      difficulty: 'MEDIUM',
      tags: 'live,proctored,hybrid,mcq,coding',
      duration,
      startDate,
      endDate,
      totalMarks: 100,
      totalQuestions: 3,
      tabSwitchingPolicy: 'RESTRICTED',
      webcamProctoring: true,
      microphoneProctoring: true,
      screenSharing: true,
      shuffleQuestions: true,
      autoSubmit: true,
      maxAttempts: 1,
      status: 'PUBLISHED',
      questions: {
        create: [
          {
            type: 'MCQ',
            marks: 10,
            questionText: 'Which React hook is used for side effects like fetching data?',
            options: JSON.stringify(['useMemo', 'useRef', 'useEffect', 'useContext']),
            correctAnswer: '3',
          },
          {
            type: 'MCQ',
            marks: 10,
            questionText: 'What is the time complexity of binary search on a sorted array?',
            options: JSON.stringify(['O(n)', 'O(log n)', 'O(n log n)', 'O(1)']),
            correctAnswer: '2',
          },
          {
            type: 'CODING',
            marks: 80,
            problemStatement: 'Given a string s, return true if it is a palindrome after converting letters to lowercase and removing non-alphanumeric characters; otherwise return false.',
            inputFormat: 'Single line string s.',
            outputFormat: 'Print true or false (lowercase).',
            constraints: '1 <= s.length <= 2 * 10^5',
            sampleTestCases: JSON.stringify([
              { input: 'A man, a plan, a canal: Panama', expectedOutput: 'true' },
              { input: 'race a car', expectedOutput: 'false' },
              { input: ' ', expectedOutput: 'true' },
            ]),
            hiddenTestCases: JSON.stringify([
              { input: '0P', expectedOutput: 'false' },
              { input: 'No lemon, no melon', expectedOutput: 'true' },
              { input: 'ab_a', expectedOutput: 'true' },
              { input: 'abc', expectedOutput: 'false' },
              { input: 'Able was I ere I saw Elba', expectedOutput: 'true' },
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
    data: users.map((u) => ({
      testId: test.id,
      userId: u.id,
      status: 'PENDING',
    })),
  });

  console.log('Live proctored hybrid test created and published successfully.');
  console.log(`Test ID: ${test.id}`);
  console.log(`Status: ${test.status}`);
  console.log(`Start (UTC): ${startDate.toISOString()}`);
  console.log(`End   (UTC): ${endDate.toISOString()}`);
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
