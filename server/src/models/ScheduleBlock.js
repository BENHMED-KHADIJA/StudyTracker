import mongoose from 'mongoose';

// A study block or break displayed on the schedule calendar and list
const scheduleBlockSchema = new mongoose.Schema({
  user:            { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  course:          { type: mongoose.Schema.Types.ObjectId, ref: 'Course', default: null },
  title:           { type: String, required: true, trim: true },
  // Legacy recurring-block fields
  day:             { type: String, enum: ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'] },
  startTime:       { type: String }, // "09:00"
  endTime:         { type: String }, // "10:30"
  recurring:       { type: Boolean, default: false },
  // Frontend dated-block fields
  date:            { type: String }, // "YYYY-MM-DD"
  time:            { type: String }, // "HH:MM"
  length:          { type: Number, min: 1 }, // minutes
  kind:            { type: String, enum: ['study', 'break'], default: 'study' },
  type:            { type: String, default: 'focus' },
  color:           { type: String, default: '' },
  notes:           { type: String, default: '' },
  done:            { type: Boolean, default: false },
  syllabusIndex:   { type: mongoose.Schema.Types.Mixed, default: '' },
  syllabusIndices: { type: [Number], default: [] },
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

export default mongoose.model('ScheduleBlock', scheduleBlockSchema);
