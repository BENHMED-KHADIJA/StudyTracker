import express from 'express';
import {
  getCourses, createCourse, updateCourse, deleteCourse,
  addChapter, updateChapter, deleteChapter,
  addTitle, updateTitle, deleteTitle,
} from '../controllers/course.controller.js';
import { protect } from '../middleware/auth.middleware.js';

const router = express.Router();
router.use(protect);

// ── Courses ────────────────────────────────
router.get('/',      getCourses);
router.post('/',     createCourse);
router.put('/:id',   updateCourse);
router.delete('/:id', deleteCourse);

// ── Chapters ───────────────────────────────
router.post(  '/:id/chapters',              addChapter);
router.put(   '/:id/chapters/:chapterId',   updateChapter);
router.delete('/:id/chapters/:chapterId',   deleteChapter);

// ── Titles ─────────────────────────────────
router.post(  '/:id/chapters/:chapterId/titles',              addTitle);
router.put(   '/:id/chapters/:chapterId/titles/:titleId',     updateTitle);
router.delete('/:id/chapters/:chapterId/titles/:titleId',     deleteTitle);

export default router;
