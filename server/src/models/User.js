import mongoose from 'mongoose';

const userSchema = new mongoose.Schema({
  name:                       { type: String, required: true, trim: true },
  email:                      { type: String, required: true, unique: true, lowercase: true, trim: true },
  password:                   { type: String, required: true },
  emailVerified:              { type: Boolean, default: false },
  emailVerificationCodeHash:  { type: String, default: null },
  emailVerificationTokenHash: { type: String, default: null },
  emailVerificationExpires:   { type: Date, default: null },
  emailVerificationAttempts:  { type: Number, default: 0 },
  lastVerificationSentAt:     { type: Date, default: null },
}, {
  timestamps: true,
  toJSON: {
    transform: (_doc, ret) => {
      ret.id = ret._id;
      delete ret._id;
      delete ret.__v;
      delete ret.password;
      delete ret.emailVerificationCodeHash;
      delete ret.emailVerificationTokenHash;
      return ret;
    },
  },
});

// Case-insensitive unique username index (requires no duplicate names in collection)
userSchema.index(
  { name: 1 },
  { unique: true, collation: { locale: 'en', strength: 2 }, name: 'name_unique_ci' }
);

export default mongoose.model('User', userSchema);
