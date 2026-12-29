import Task from '../models/Task.js';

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

export const getTasks = async (req, res) => {
  try {
    const tasks = await Task.find({ user: req.user._id }).populate('course', 'name color');
    res.json(tasks);
  } catch (err) { sendError(res, err); }
};

export const createTask = async (req, res) => {
  try {
    const task = await Task.create({ ...stripImmutable(req.body), user: req.user._id });
    res.status(201).json(task);
  } catch (err) { sendError(res, err); }
};

export const updateTask = async (req, res) => {
  try {
    const task = await Task.findOneAndUpdate(
      { _id: req.params.id, user: req.user._id },
      stripImmutable(req.body),
      { new: true, runValidators: true }
    );
    if (!task) return res.status(404).json({ message: 'Task not found' });
    res.json(task);
  } catch (err) { sendError(res, err); }
};

export const deleteTask = async (req, res) => {
  try {
    const task = await Task.findOneAndDelete({ _id: req.params.id, user: req.user._id });
    if (!task) return res.status(404).json({ message: 'Task not found' });
    res.json({ message: 'Deleted' });
  } catch (err) { sendError(res, err); }
};
