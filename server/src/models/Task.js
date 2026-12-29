import mongoose from 'mongoose';

const taskSchema = new mongoose.Schema({
  user:      { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  course:    { type: mongoose.Schema.Types.ObjectId, ref: 'Course' },
  title:     { type: String, required: true, trim: true },
  done:      { type: Boolean, default: false },
  dueDate:   { type: Date },
  priority:  { type: String, enum: ['low', 'medium', 'high'], default: 'medium' },
  notes:     { type: String, default: '' },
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

export default mongoose.model('Task', taskSchema);
