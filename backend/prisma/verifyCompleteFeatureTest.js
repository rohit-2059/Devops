import 'dotenv/config';
import prisma from '../src/config/prisma.js';

async function main() {
  const test = await prisma.test.findFirst({
    where: { title: { startsWith: 'Complete Feature Verification Test' } },
    orderBy: { id: 'desc' },
    include: {
      _count: { select: { questions: true, assignments: true } },
    },
  });

  if (!test) {
    console.log('No complete feature verification test found.');
    return;
  }

  console.log(JSON.stringify({
    id: test.id,
    title: test.title,
    status: test.status,
    testType: test.testType,
    tabSwitchingPolicy: test.tabSwitchingPolicy,
    webcamProctoring: test.webcamProctoring,
    microphoneProctoring: test.microphoneProctoring,
    screenSharing: test.screenSharing,
    startDateUTC: test.startDate,
    endDateUTC: test.endDate,
    totalQuestions: test.totalQuestions,
    totalMarks: test.totalMarks,
    questionCount: test._count.questions,
    assignedUsers: test._count.assignments,
  }, null, 2));
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
