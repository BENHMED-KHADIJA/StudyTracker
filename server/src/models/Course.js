import mongoose from 'mongoose';

// A single title/lesson inside a chapter
const titleSchema = new mongoose.Schema({
  text: { type: String, required: true, trim: true },
  done: { type: Boolean, default: false },
}, { _id: true });





// A chapter groups titles
const chapterSchema = new mongoose.Schema({
  title:  { type: String, required: true, trim: true },
  titles: [titleSchema],
}, { _id: true });


// The course itself — fields match the frontend shape exactly
const courseSchema = new mongoose.Schema({
  user:       { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  name:       { type: String, required: true, trim: true },
  goal:       { type: String, default: '' },
  icon:       { type: String, default: '✦' },            // matches frontend: course.icon
  color:      { type: String, default: 'mint' },          // matches frontend: CSS token (mint/lav/blush/sky/sand)
  chapters:   [chapterSchema],
  progress:   { type: Number, default: 0, min: 0, max: 100 }, // matches frontend: course.progress
  totalHours: { type: Number, default: 0 },               // backend-only: accumulated from sessions
}, {
  timestamps: true,
  toJSON: {
    // Expose _id as `id` so the frontend can use course.id directly
    virtuals: true,
    transform: (_doc, ret) => {
      ret.id = ret._id
      delete ret._id
      delete ret.__v
      return ret
    },
  },
});

export default mongoose.model('Course', courseSchema);