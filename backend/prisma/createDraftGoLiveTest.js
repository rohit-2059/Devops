import 'dotenv/config';
import prisma from '../src/config/prisma.js';

function minutesFromNow(mins) {
  return new Date(Date.now() + mins * 60 * 1000);
}

async function main() {
  const users = await prisma.user.findMany({
    where: { role: 'USER' },
    select: { id: true },
    orderBy: { id: 'asc' },
  });

  if (!users.length) {
    throw new Error('No USER accounts found for assignments.');
  }

  const startDate = minutesFromNow(20);
  const duration = 60;
  const endDate = new Date(startDate.getTime() + duration * 60 * 1000);
  const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');

  const test = await prisma.test.create({
    data: {
      title: `Draft Go Live Verification ${stamp}`,
      description: 'Draft test to validate Go Live and Go Live Now admin actions.',
      testType: 'HYBRID',
      difficulty: 'MEDIUM',
      duration,
      startDate,
      endDate,
      totalMarks: 50,
      totalQuestions: 2,
      tabSwitchingPolicy: 'RESTRICTED',
      webcamProctoring: true,
      microphoneProctoring: true,
      screenSharing: false,
      shuffleQuestions: true,
      autoSubmit: true,
      maxAttempts: 1,
      status: 'DRAFT',
      questions: {
        create: [
          {
            type: 'MCQ',
            marks: 10,
            questionText: 'Which hook is used for side effects?',
            options: JSON.stringify(['useMemo', 'useEffect', 'useRef', 'useState']),
            correctAnswer: '2',
          },
          {
            type: 'CODING',
            marks: 40,
            problemStatement: 'Return sum of two integers from input.',
            inputFormat: 'Two integers a b',
            outputFormat: 'Single integer a+b',
            constraints: '-1e9 <= a,b <= 1e9',
            sampleTestCases: JSON.stringify([
              { input: '2 3', expectedOutput: '5' },
              { input: '-1 1', expectedOutput: '0' }
            ]),
            hiddenTestCases: JSON.stringify([
              { input: '100 250', expectedOutput: '350' },
              { input: '-7 -3', expectedOutput: '-10' }
            ]),
            supportedLangs: JSON.stringify(['javascript', 'python', 'cpp', 'java']),
            timeLimit: 2,
            memoryLimit: 256,
          }
        ]
      }
    }
  });

  await prisma.testAssignment.createMany({
    data: users.map((u) => ({
      testId: test.id,
      userId: u.id,
      status: 'PENDING',
    }))
  });

  console.log('Draft Go Live verification test created.');
  console.log(`Test ID: ${test.id}`);
  console.log(`Status: ${test.status}`);
  console.log(`Start (UTC): ${startDate.toISOString()}`);
  console.log(`End   (UTC): ${endDate.toISOString()}`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
