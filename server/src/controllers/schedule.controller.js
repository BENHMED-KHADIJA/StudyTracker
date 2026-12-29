import ScheduleBlock from '../models/ScheduleBlock.js';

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

export const getBlocks = async (req, res) => {
  try {
    const blocks = await ScheduleBlock.find({ user: req.user._id }).populate('course', 'name color');
    res.json(blocks);
  } catch (err) { sendError(res, err); }
};

export const createBlock = async (req, res) => {
  try {
    const block = await ScheduleBlock.create({ ...stripImmutable(req.body), user: req.user._id });
    res.status(201).json(block);
  } catch (err) { sendError(res, err); }
};

export const updateBlock = async (req, res) => {
  try {
    const block = await ScheduleBlock.findOneAndUpdate(
      { _id: req.params.id, user: req.user._id },
      stripImmutable(req.body),
      { new: true, runValidators: true }
    );
    if (!block) return res.status(404).json({ message: 'Block not found' });
    res.json(block);
  } catch (err) { sendError(res, err); }
};

export const deleteBlock = async (req, res) => {
  try {
    const block = await ScheduleBlock.findOneAndDelete({ _id: req.params.id, user: req.user._id });
    if (!block) return res.status(404).json({ message: 'Block not found' });
    res.json({ message: 'Deleted' });
  } catch (err) { sendError(res, err); }
};
