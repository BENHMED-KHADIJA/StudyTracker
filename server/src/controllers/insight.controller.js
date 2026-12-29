import Session from '../models/Session.js';
import Task from '../models/Task.js';
import Course from '../models/Course.js';
import ScheduleBlock from '../models/ScheduleBlock.js';

// Returns aggregated stats for the insights page
export const getInsights = async (req, res) => {
  try {
    const userId = req.user._id;

    const [sessions, tasks, courses, blocks] = await Promise.all([
      Session.find({ user: userId }),
      Task.find({ user: userId }),
      Course.find({ user: userId }),
      ScheduleBlock.find({ user: userId }),
    ]);

    const totalMinutes = sessions.reduce((sum, s) => sum + (s.duration || 0), 0);
    const doneTasks = tasks.filter((t) => t.done).length;
    const completedBlocks = blocks.filter((b) => b.done && b.kind !== 'break');
    const blockMinutes = completedBlocks.reduce((sum, b) => sum + (Number(b.length) || 0), 0);

    res.json({
      totalSessions: sessions.length,
      totalMinutes,
      totalHours: +(totalMinutes / 60).toFixed(2),
      totalTasks: tasks.length,
      doneTasks,
      totalCourses: courses.length,
      totalBlocks: blocks.length,
      completedBlocks: completedBlocks.length,
      blockMinutes,
      sessions, // raw — frontend can aggregate further
    });
  } catch (err) { res.status(500).json({ message: err.message }); }
};
