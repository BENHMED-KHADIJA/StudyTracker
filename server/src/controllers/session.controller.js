import Session from '../models/Session.js';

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

export const getSessions = async (req, res) => {
  try {
    const sessions = await Session.find({ user: req.user._id }).populate('course', 'name color');
    res.json(sessions);
  } catch (err) { sendError(res, err); }
};

export const createSession = async (req, res) => {
  try {
    const session = await Session.create({ ...stripImmutable(req.body), user: req.user._id });
    res.status(201).json(session);
  } catch (err) { sendError(res, err); }
};

export const updateSession = async (req, res) => {
  try {
    const session = await Session.findOneAndUpdate(
      { _id: req.params.id, user: req.user._id },
      stripImmutable(req.body),
      { new: true, runValidators: true }
    );
    if (!session) return res.status(404).json({ message: 'Session not found' });
    res.json(session);
  } catch (err) { sendError(res, err); }
};

export const deleteSession = async (req, res) => {
  try {
    const session = await Session.findOneAndDelete({ _id: req.params.id, user: req.user._id });
    if (!session) return res.status(404).json({ message: 'Session not found' });
    res.json({ message: 'Deleted' });
  } catch (err) { sendError(res, err); }
};
