import Course from '../models/Course.js';

const sendError = (res, err) => {
  if (err.name === 'CastError' || err.name === 'ValidationError') {
    return res.status(400).json({ message: err.message });
  }
  return res.status(500).json({ message: err.message });
};

const stripImmutable = (body = {}) => {
  const { user, _id, id, createdAt, updatedAt, __v, ...allowed } = body;
  return allowed;
};

// GET /api/courses
export const getCourses = async (req, res) => {
  try {
    const courses = await Course.find({ user: req.user._id });
    res.json(courses);
  } catch (err) { sendError(res, err); }
};

// POST /api/courses
// Body: { name, goal, color, icon, chapters: [{ title, titles: [{ text, done }] }] }
export const createCourse = async (req, res) => {
  try {
    const course = await Course.create({ ...stripImmutable(req.body), user: req.user._id });
    res.status(201).json(course);
  } catch (err) { sendError(res, err); }
};

// PUT /api/courses/:id  — update top-level fields OR replace chapters array
export const updateCourse = async (req, res) => {
  try {
    const course = await Course.findOneAndUpdate(
      { _id: req.params.id, user: req.user._id },
      stripImmutable(req.body),
      { new: true, runValidators: true }
    );
    if (!course) return res.status(404).json({ message: 'Course not found' });
    res.json(course);
  } catch (err) { sendError(res, err); }
};

// DELETE /api/courses/:id
export const deleteCourse = async (req, res) => {
  try {
    const course = await Course.findOneAndDelete({ _id: req.params.id, user: req.user._id });
    if (!course) return res.status(404).json({ message: 'Course not found' });
    res.json({ message: 'Deleted' });
  } catch (err) { sendError(res, err); }
};

// ── Chapter routes ─────────────────────────────────────────────────────────

// POST /api/courses/:id/chapters
// Body: { title, titles: [{ text, done }] }
export const addChapter = async (req, res) => {
  try {
    const course = await Course.findOne({ _id: req.params.id, user: req.user._id });
    if (!course) return res.status(404).json({ message: 'Course not found' });

    course.chapters.push(stripImmutable(req.body));
    await course.save();
    res.status(201).json(course);
  } catch (err) { sendError(res, err); }
};

// PUT /api/courses/:id/chapters/:chapterId
// Body: { title } — rename a chapter
export const updateChapter = async (req, res) => {
  try {
    const course = await Course.findOne({ _id: req.params.id, user: req.user._id });
    if (!course) return res.status(404).json({ message: 'Course not found' });

    const chapter = course.chapters.id(req.params.chapterId);
    if (!chapter) return res.status(404).json({ message: 'Chapter not found' });

    if (req.body.title !== undefined) chapter.title = req.body.title;
    await course.save();
    res.json(course);
  } catch (err) { sendError(res, err); }
};

// DELETE /api/courses/:id/chapters/:chapterId
export const deleteChapter = async (req, res) => {
  try {
    const course = await Course.findOne({ _id: req.params.id, user: req.user._id });
    if (!course) return res.status(404).json({ message: 'Course not found' });

    const chapter = course.chapters.id(req.params.chapterId);
    if (!chapter) return res.status(404).json({ message: 'Chapter not found' });

    course.chapters.pull(req.params.chapterId);
    await course.save();
    res.json(course);
  } catch (err) { sendError(res, err); }
};

// ── Title routes ───────────────────────────────────────────────────────────

// POST /api/courses/:id/chapters/:chapterId/titles
// Body: { text, done }
export const addTitle = async (req, res) => {
  try {
    const course = await Course.findOne({ _id: req.params.id, user: req.user._id });
    if (!course) return res.status(404).json({ message: 'Course not found' });

    const chapter = course.chapters.id(req.params.chapterId);
    if (!chapter) return res.status(404).json({ message: 'Chapter not found' });

    chapter.titles.push(stripImmutable(req.body));
    await course.save();
    res.status(201).json(course);
  } catch (err) { sendError(res, err); }
};

// PUT /api/courses/:id/chapters/:chapterId/titles/:titleId
// Body: { text, done }
export const updateTitle = async (req, res) => {
  try {
    const course = await Course.findOne({ _id: req.params.id, user: req.user._id });
    if (!course) return res.status(404).json({ message: 'Course not found' });

    const chapter = course.chapters.id(req.params.chapterId);
    if (!chapter) return res.status(404).json({ message: 'Chapter not found' });

    const title = chapter.titles.id(req.params.titleId);
    if (!title) return res.status(404).json({ message: 'Title not found' });

    if (req.body.text !== undefined) title.text = req.body.text;
    if (req.body.done !== undefined) title.done = req.body.done;
    await course.save();
    res.json(course);
  } catch (err) { sendError(res, err); }
};

// DELETE /api/courses/:id/chapters/:chapterId/titles/:titleId
export const deleteTitle = async (req, res) => {
  try {
    const course = await Course.findOne({ _id: req.params.id, user: req.user._id });
    if (!course) return res.status(404).json({ message: 'Course not found' });

    const chapter = course.chapters.id(req.params.chapterId);
    if (!chapter) return res.status(404).json({ message: 'Chapter not found' });

    const title = chapter.titles.id(req.params.titleId);
    if (!title) return res.status(404).json({ message: 'Title not found' });

    chapter.titles.pull(req.params.titleId);
    await course.save();
    res.json(course);
  } catch (err) { sendError(res, err); }
};
