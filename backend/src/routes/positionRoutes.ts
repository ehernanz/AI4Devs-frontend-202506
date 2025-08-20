import { getCandidatesByPosition, getInterviewFlowByPosition } from '../presentation/controllers/positionController';


const router = require('express').Router();

// Debug endpoint to list all positions
router.get('/', async (req: any, res: any) => {
    const { PrismaClient } = require('@prisma/client');
    const prisma = new PrismaClient();
    try {
        const positions = await prisma.position.findMany();
        res.json(positions);
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch positions' });
    }
});

router.get('/:id/candidates', getCandidatesByPosition);
router.get('/:id/interviewFlow', getInterviewFlowByPosition);

export default router;
