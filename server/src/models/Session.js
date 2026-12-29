import mongoose from 'mongoose';

// A study session (Pomodoro / free study block)
const sessionSchema = new mongoose.Schema({
  user:       { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  course:     { type: mongoose.Schema.Types.ObjectId, ref: 'Course' },
  startTime:  { type: Date, required: true },
  endTime:    { type: Date },
  duration:   { type: Number }, // minutes
  type:       { type: String, enum: ['pomodoro', 'free'], default: 'free' },
  notes:      { type: String },
}, {
  timestamps: true,
  toJSON: {
    virtuals: true,
    transform: (_doc, ret) => {
      ret.id = ret._id;
      delete ret._id;
      delete ret.__v;
      return ret;
    },
  },
});

export default mongoose.model('Session', sessionSchema);
