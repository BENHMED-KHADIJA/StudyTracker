import express from 'express';
import { getBlocks, createBlock, updateBlock, deleteBlock } from '../controllers/schedule.controller.js';
import { protect } from '../middleware/auth.middleware.js';

const router = express.Router();
router.use(protect);

router.get('/', getBlocks);
router.post('/', createBlock);
router.put('/:id', updateBlock);
router.delete('/:id', deleteBlock);

export default router;
