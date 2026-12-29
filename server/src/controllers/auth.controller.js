import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import User from '../models/User.js';
import { sendVerificationEmail } from '../utils/mailer.js';
import {
  loginSchema,
  registerSchema,
  resendVerificationSchema,
  validateBody,
  verifyEmailSchema,
} from '../validation/auth.schemas.js';

const VERIFICATION_TTL_MS = 15 * 60 * 1000; // 15 minutes
const RESEND_COOLDOWN_MS = 30 * 1000;       // 30 seconds
const MAX_VERIFY_ATTEMPTS = 5;

const signToken = (id) =>
  jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || '7d' });

const sha256 = (value) =>
  crypto.createHash('sha256').update(String(value)).digest('hex');

const safeEqualHex = (a, b) => {
  if (!a || !b || a.length !== b.length) return false;
  return crypto.timingSafeEqual(Buffer.from(a, 'hex'), Buffer.from(b, 'hex'));
};

const publicUser = (user) => ({
  id: user._id,
  name: user.name,
  email: user.email,
  emailVerified: Boolean(user.emailVerified),
});

async function issueVerification(user) {
  const code = String(crypto.randomInt(100000, 1000000));
  const token = crypto.randomBytes(32).toString('hex');

  user.emailVerificationCodeHash = sha256(code);
  user.emailVerificationTokenHash = sha256(token);
  user.emailVerificationExpires = new Date(Date.now() + VERIFICATION_TTL_MS);
  user.emailVerificationAttempts = 0;
  user.lastVerificationSentAt = new Date();
  await user.save();

  return sendVerificationEmail({
    to: user.email,
    name: user.name,
    code,
    token,
  });
}

export const register = async (req, res) => {
  try {
    const parsed = validateBody(registerSchema, req.body, res, 'Name, email, and password are required');
    if (!parsed) return;
    const { name, email: normalizedEmail, password } = parsed;

    const existingByEmail = await User.findOne({ email: normalizedEmail });
    if (existingByEmail) {
      if (!existingByEmail.emailVerified) {
        const hasActiveCode =
          existingByEmail.emailVerificationCodeHash &&
          existingByEmail.emailVerificationExpires &&
          existingByEmail.emailVerificationExpires.getTime() > Date.now();
        const elapsed = existingByEmail.lastVerificationSentAt
          ? Date.now() - existingByEmail.lastVerificationSentAt.getTime()
          : RESEND_COOLDOWN_MS;

        let sent = false;
        let delivery = null;
        if (!hasActiveCode && elapsed >= RESEND_COOLDOWN_MS) {
          ({ delivery } = await issueVerification(existingByEmail));
          sent = true;
        }

        return res.status(409).json({
          message: sent
            ? delivery === 'smtp'
              ? 'This email is already registered but not verified. We just sent a new code and link to your email.'
              : 'This email is already registered but not verified. Check the backend terminal for your new code and link.'
            : 'This email is already registered but not verified. Enter your code (check spam too) or click Resend code.',
          requiresVerification: true,
          sent,
          email: normalizedEmail,
        });
      }
      return res.status(409).json({
        message: 'Email is already in use',
        errors: [{ field: 'email', message: 'Email is already in use' }],
      });
    }

    const existingByName = await User.findOne({ name }).collation({ locale: 'en', strength: 2 });
    if (existingByName) {
      return res.status(409).json({
        message: 'Username is already taken',
        errors: [{ field: 'name', message: 'Username is already taken' }],
      });
    }

    const hashed = await bcrypt.hash(password, 12);
    const user = await User.create({
      name,
      email: normalizedEmail,
      password: hashed,
      emailVerified: false,
    });

    const { delivery } = await issueVerification(user);

    res.status(201).json({
      requiresVerification: true,
      email: user.email,
      delivery,
      message:
        delivery === 'smtp'
          ? 'We sent a verification code and link to your email.'
          : 'SMTP is not configured — check the backend terminal for your verification code and link.',
    });
  } catch (err) {
    if (err.code === 11000) {
      const dupField = err.keyPattern?.name ? 'name' : 'email';
      const dupMsg = dupField === 'name' ? 'Username is already taken' : 'Email is already in use';
      return res.status(409).json({
        message: dupMsg,
        errors: [{ field: dupField, message: dupMsg }],
      });
    }
    if (err.name === 'ValidationError') {
      return res.status(400).json({ message: err.message });
    }
    res.status(500).json({ message: err.message });
  }
};

export const login = async (req, res) => {
  try {
    const parsed = validateBody(loginSchema, req.body, res, 'Email and password are required');
    if (!parsed) return;
    const { email: normalizedEmail, password } = parsed;

    const user = await User.findOne({ email: normalizedEmail });
    if (!user) return res.status(401).json({ message: 'Invalid credentials' });

    const match = await bcrypt.compare(password, user.password);
    if (!match) return res.status(401).json({ message: 'Invalid credentials' });

    if (!user.emailVerified) {
      const hasActiveCode =
        user.emailVerificationCodeHash &&
        user.emailVerificationExpires &&
        user.emailVerificationExpires.getTime() > Date.now();
      const elapsed = user.lastVerificationSentAt
        ? Date.now() - user.lastVerificationSentAt.getTime()
        : RESEND_COOLDOWN_MS;

      let sent = false;
      let delivery = null;
      if (!hasActiveCode && elapsed >= RESEND_COOLDOWN_MS) {
        ({ delivery } = await issueVerification(user));
        sent = true;
      }

      return res.status(403).json({
        message: sent
          ? delivery === 'smtp'
            ? 'Please confirm your email first. We just sent a new code and link to your inbox (check spam too).'
            : 'Please confirm your email first. Check the backend terminal for your new code and link.'
          : 'Please confirm your email address before signing in. Enter your code or click Resend code.',
        requiresVerification: true,
        sent,
        email: user.email,
      });
    }

    const token = signToken(user._id);
    res.json({ token, user: publicUser(user) });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

export const verifyEmail = async (req, res) => {
  try {
    const parsed = validateBody(
      verifyEmailSchema,
      req.body,
      res,
      'Provide either a verification token or email and 6-digit code.'
    );
    if (!parsed) return;

    let user = null;

    if ('token' in parsed) {
      const tokenHash = sha256(parsed.token);
      user = await User.findOne({ emailVerificationTokenHash: tokenHash });
      if (!user) {
        return res.status(400).json({ message: 'Invalid or expired verification link.' });
      }
      if (!user.emailVerificationExpires || user.emailVerificationExpires.getTime() < Date.now()) {
        return res.status(400).json({ message: 'Verification link expired. Please request a new one.' });
      }
    } else {
      user = await User.findOne({ email: parsed.email });
      if (!user) {
        return res.status(400).json({ message: 'Invalid verification code.' });
      }
      if (user.emailVerified) {
        const jwtToken = signToken(user._id);
        return res.json({ token: jwtToken, user: publicUser(user), message: 'Email already verified.' });
      }
      if (!user.emailVerificationCodeHash || !user.emailVerificationExpires) {
        return res.status(400).json({ message: 'No active verification code. Please request a new one.' });
      }
      if (user.emailVerificationExpires.getTime() < Date.now()) {
        return res.status(400).json({ message: 'Verification code expired. Please request a new one.' });
      }
      if ((user.emailVerificationAttempts || 0) >= MAX_VERIFY_ATTEMPTS) {
        return res.status(429).json({ message: 'Too many invalid attempts. Please request a new code.' });
      }

      if (!safeEqualHex(sha256(parsed.code), user.emailVerificationCodeHash)) {
        user.emailVerificationAttempts = (user.emailVerificationAttempts || 0) + 1;
        await user.save();
        return res.status(400).json({ message: 'Invalid verification code.' });
      }
    }

    user.emailVerified = true;
    user.emailVerificationCodeHash = null;
    user.emailVerificationTokenHash = null;
    user.emailVerificationExpires = null;
    user.emailVerificationAttempts = 0;
    await user.save();

    const jwtToken = signToken(user._id);
    res.json({
      token: jwtToken,
      user: publicUser(user),
      message: 'Email confirmed successfully.',
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

export const resendVerification = async (req, res) => {
  try {
    const parsed = validateBody(resendVerificationSchema, req.body, res, 'Email is required.');
    if (!parsed) return;
    const { email: normalizedEmail } = parsed;

    const user = await User.findOne({ email: normalizedEmail });

    // Generic response so unregistered or already-verified emails aren't enumerated
    if (!user || user.emailVerified) {
      return res.json({ message: 'If that account needs verification, a new code has been sent.' });
    }

    const elapsed = user.lastVerificationSentAt
      ? Date.now() - user.lastVerificationSentAt.getTime()
      : RESEND_COOLDOWN_MS;
    if (elapsed < RESEND_COOLDOWN_MS) {
      const waitSec = Math.ceil((RESEND_COOLDOWN_MS - elapsed) / 1000);
      return res.status(429).json({
        message: `Please wait ${waitSec}s before requesting another code.`,
      });
    }

    const { delivery } = await issueVerification(user);
    res.json({
      delivery,
      message:
        delivery === 'smtp'
          ? 'A new verification code and link have been sent to your email.'
          : 'SMTP is not configured — check the backend terminal for your new code and link.',
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

export const getMe = async (req, res) => {
  res.json({ user: publicUser(req.user) });
};
