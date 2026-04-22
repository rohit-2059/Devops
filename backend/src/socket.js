import { Server } from 'socket.io';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export const initSocket = (server) => {
    const io = new Server(server, {
        cors: {
            origin: '*',
            methods: ['GET', 'POST', 'PUT']
        }
    });

    io.on('connection', (socket) => {
        console.log('Socket connected:', socket.id);

        /**
         * Candidate Setup
         */
        socket.on('join_test', async ({ assignmentId, userId, testId }) => {
            if (!assignmentId || !testId) return;

            // Group into a specific room for this test so admins can listen
            socket.join(`test_monitoring_${testId}`);
            
            socket.assignmentId = assignmentId;
            socket.userId = userId;
            socket.testId = testId;
            
            try {
                const assign = await prisma.testAssignment.findUnique({ where: { id: assignmentId } });
                if (!assign) return;

                if (!assign.startedAt && assign.status === 'PENDING') {
                    await prisma.testAssignment.update({
                        where: { id: assignmentId },
                        data: { status: 'ACTIVE', startedAt: new Date() }
                    });
                } else if (assign.status === 'PENDING') {
                    await prisma.testAssignment.update({
                        where: { id: assignmentId },
                        data: { status: 'ACTIVE' }
                    });
                }
                
                io.to(`test_monitoring_${testId}`).emit('candidate_status_update', {
                    assignmentId, userId, status: 'ACTIVE', timestamp: new Date()
                });
            } catch (err) {
                console.error("Error setting test assignment active:", err);
            }
        });

        /**
         * Generic tracking event emitted by Candidate boundaries
         */
        socket.on('candidate_event', async ({ assignmentId, testId, eventType, details }) => {
            if (!assignmentId) return;

            try {
                const ev = await prisma.proctorEvent.create({
                    data: {
                        assignmentId,
                        eventType,
                        details: details ? JSON.stringify(details) : null
                    }
                });

                // Broadcast exactly what was saved so admin sees it instantly
                io.to(`test_monitoring_${testId}`).emit('live_event', {
                    ...ev,
                    userId: socket.userId
                });
            } catch(e) {
                console.error("Failed to log proctor event", e);
            }
        });

        /**
         * Sent when Candidate test is rigidly terminated by logic (e.g., strikes out)
         */
        socket.on('candidate_terminated', async ({ assignmentId, testId, reason }) => {
             if (!assignmentId) return;
             try {
                await prisma.testAssignment.update({
                    where: { id: assignmentId },
                    data: { status: 'TERMINATED', completedAt: new Date(), score: 0 }
                });
                
                io.to(`test_monitoring_${testId}`).emit('candidate_status_update', {
                    assignmentId, userId: socket.userId, status: 'TERMINATED', reason, timestamp: new Date()
                });
             } catch(e) {
                console.error("Failed terminating candidate:", e);
             }
        });

        /**
         * Sent when Candidate peacefully submits test
         */
        socket.on('candidate_submitted', async ({ assignmentId, testId }) => {
            if (!assignmentId) return;
            try {
               await prisma.testAssignment.update({
                   where: { id: assignmentId },
                   data: { status: 'COMPLETED', completedAt: new Date() }
               });
               
               io.to(`test_monitoring_${testId}`).emit('candidate_status_update', {
                   assignmentId, userId: socket.userId, status: 'COMPLETED', timestamp: new Date()
               });
            } catch(e) {}
       });

        /**
         * Admin Setup
         */
        socket.on('admin_join_test', ({ testId }) => {
            if (testId) {
                socket.join(`test_monitoring_${testId}`);
                console.log(`Admin joined monitoring room for test ${testId}`);
            }
        });

        socket.on('disconnect', () => {
            console.log('Socket disconnected:', socket.id);
            // Optionally, we could emit OFFLINE if the user was a candidate 
            // but we rely on explicit candidate events for clean tracking right now.
        });
    });

    return io;
};
