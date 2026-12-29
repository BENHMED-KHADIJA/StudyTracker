import { useEffect, useId, useState } from 'react'
import {
  fieldErrorsFromZod,
  firstZodError,
  loginSchema,
  registerSchema,
  resendVerificationSchema,
  verifyCodeSchema,
} from '../../lib/authSchemas.js'

export default function AuthModal({ onClose, onLogin, onRegister, onVerifyEmail, onResendVerification }) {
  const uid = useId()
  const [mode, setMode] = useState('login') // 'login' | 'register' | 'verify'
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [code, setCode] = useState('')
  const [pendingIsNew, setPendingIsNew] = useState(false)
  const [info, setInfo] = useState('')
  const [error, setError] = useState('')
  const [fieldErrors, setFieldErrors] = useState({})
  const [submitting, setSubmitting] = useState(false)
  const [resendCooldown, setResendCooldown] = useState(0)

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  useEffect(() => {
    if (resendCooldown <= 0) return undefined
    const timer = setTimeout(() => setResendCooldown((s) => s - 1), 1000)
    return () => clearTimeout(timer)
  }, [resendCooldown])

  const resetMessages = () => {
    setError('')
    setFieldErrors({})
    setInfo('')
  }

  const clearFieldError = (field) => {
    setFieldErrors((prev) => (prev[field] ? { ...prev, [field]: '' } : prev))
  }

  const enterVerifyMode = ({ targetEmail, message, isNewAccount }) => {
    if (targetEmail) setEmail(targetEmail)
    setMode('verify')
    setPendingIsNew(Boolean(isNewAccount))
    setCode('')
    setError('')
    setFieldErrors({})
    setInfo(message || 'Enter the 6-digit code sent to your email.')
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setFieldErrors({})

    if (mode === 'verify') {
      const parsed = verifyCodeSchema.safeParse({ email, code })
      if (!parsed.success) {
        setFieldErrors(fieldErrorsFromZod(parsed.error))
        setError(firstZodError(parsed.error))
        return
      }
      setSubmitting(true)
      try {
        await onVerifyEmail({
          email: parsed.data.email,
          code: parsed.data.code,
          isNewAccount: pendingIsNew,
        })
        onClose()
      } catch (err) {
        setError(err.message || 'Verification failed.')
      } finally {
        setSubmitting(false)
      }
      return
    }

    // Sign in validates only email + password (no password confirmation).
    const schema = mode === 'login' ? loginSchema : registerSchema
    const input = mode === 'login' ? { email, password } : { name, email, password }
    const parsed = schema.safeParse(input)
    if (!parsed.success) {
      setFieldErrors(fieldErrorsFromZod(parsed.error))
      setError(firstZodError(parsed.error))
      return
    }

    setSubmitting(true)
    try {
      if (mode === 'login') {
        await onLogin({ email: parsed.data.email, password: parsed.data.password })
        onClose()
      } else {
        const res = await onRegister(parsed.data)
        setResendCooldown(30)
        enterVerifyMode({
          targetEmail: res.email || parsed.data.email,
          message: res.message,
          isNewAccount: true,
        })
      }
    } catch (err) {
      if (err.data?.requiresVerification) {
        if (err.data?.sent) setResendCooldown(30)
        enterVerifyMode({
          targetEmail: err.data.email || parsed.data.email,
          message: err.message,
          isNewAccount: mode === 'register',
        })
      } else {
        if (Array.isArray(err.data?.errors)) {
          const nextFieldErrors = {}
          for (const item of err.data.errors) {
            if (item?.field && !nextFieldErrors[item.field]) {
              nextFieldErrors[item.field] = item.message
            }
          }
          setFieldErrors(nextFieldErrors)
        }
        setError(err.message || 'Authentication failed.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  const handleResend = async () => {
    setError('')
    setFieldErrors({})
    setInfo('')
    const parsed = resendVerificationSchema.safeParse({ email })
    if (!parsed.success) {
      setError(firstZodError(parsed.error))
      return
    }
    try {
      const res = await onResendVerification(parsed.data.email)
      setInfo(res?.message || 'A new code has been sent.')
      setResendCooldown(30)
    } catch (err) {
      setError(err.message || 'Could not resend verification code.')
    }
  }

  return (
    <div
      className="modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby={`${uid}-title`}
      onClick={(e) => { if (e.target === e.currentTarget) onClose() }}
    >
      <div className="modal-card auth-modal-card">
        <form onSubmit={handleSubmit} noValidate>
          <div className="modal-header">
            <h2 id={`${uid}-title`}>
              {mode === 'login' ? 'Sign in' : mode === 'register' ? 'Create account' : 'Confirm your email'}
            </h2>
            <button type="button" className="modal-x" onClick={onClose} aria-label="Close dialog">
              <svg width="13" height="13" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
                <line x1="1" y1="1" x2="11" y2="11" /><line x1="11" y1="1" x2="1" y2="11" />
              </svg>
            </button>
          </div>

          {mode !== 'verify' && (
            <div className="kind-toggle" role="tablist" aria-label="Authentication mode">
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'login'}
                className={`kind-chip ${mode === 'login' ? 'active' : ''}`}
                onClick={() => { setMode('login'); resetMessages() }}
              >
                Sign in
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'register'}
                className={`kind-chip ${mode === 'register' ? 'active' : ''}`}
                onClick={() => { setMode('register'); resetMessages() }}
              >
                Create account
              </button>
            </div>
          )}

          <p className="modal-field-hint auth-modal-note">
            {mode === 'login'
              ? 'Sign in with your email and password to sync with the backend database.'
              : mode === 'register'
              ? 'We’ll send a 6-digit confirmation code and link to your email before activating your account.'
              : `Enter the 6-digit code for ${email || 'your email'}. Check your spam/junk folder or click Resend code if you don’t see it.`}
          </p>

          {info && mode === 'verify' && (
            <div className="sync-banner" role="status">
              {info}
            </div>
          )}

          {error && (
            <div className="modal-error-summary" role="alert">
              {error}
            </div>
          )}

          {mode === 'verify' ? (
            <>
              <div className="modal-section">
                <label className="modal-label" htmlFor={`${uid}-code`}>Verification code</label>
                <input
                  id={`${uid}-code`}
                  className={`modal-input auth-code-input ${fieldErrors.code ? 'input-error' : ''}`}
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  value={code}
                  onChange={(e) => {
                    setCode(e.target.value.replace(/\D/g, '').slice(0, 6))
                    clearFieldError('code')
                  }}
                  placeholder="123456"
                  aria-invalid={Boolean(fieldErrors.code)}
                  autoFocus
                />
              </div>

              <div className="auth-verify-links">
                <button
                  type="button"
                  className="text-action"
                  onClick={handleResend}
                  disabled={resendCooldown > 0}
                >
                  {resendCooldown > 0 ? `Resend code (${resendCooldown}s)` : 'Resend code'}
                </button>
                <button
                  type="button"
                  className="text-action"
                  onClick={() => { setMode('login'); resetMessages() }}
                >
                  Back to sign in
                </button>
              </div>
            </>
          ) : (
            <>
              {mode === 'register' && (
                <div className="modal-section">
                  <label className="modal-label" htmlFor={`${uid}-name`}>Username</label>
                  <input
                    id={`${uid}-name`}
                    className={`modal-input ${fieldErrors.name ? 'input-error' : ''}`}
                    type="text"
                    autoComplete="username"
                    value={name}
                    onChange={(e) => { setName(e.target.value); clearFieldError('name') }}
                    placeholder="Choose a unique username"
                    aria-invalid={Boolean(fieldErrors.name)}
                    autoFocus
                  />
                </div>
              )}

              <div className="modal-section">
                <label className="modal-label" htmlFor={`${uid}-email`}>Email</label>
                <input
                  id={`${uid}-email`}
                  className={`modal-input ${fieldErrors.email ? 'input-error' : ''}`}
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => { setEmail(e.target.value); clearFieldError('email') }}
                  placeholder="you@example.com"
                  aria-invalid={Boolean(fieldErrors.email)}
                  autoFocus={mode === 'login'}
                />
              </div>

              <div className="modal-section">
                <label className="modal-label" htmlFor={`${uid}-password`}>Password</label>
                <input
                  id={`${uid}-password`}
                  className={`modal-input ${fieldErrors.password ? 'input-error' : ''}`}
                  type="password"
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  value={password}
                  onChange={(e) => { setPassword(e.target.value); clearFieldError('password') }}
                  placeholder={mode === 'register' ? 'At least 6 characters' : 'Your password'}
                  aria-invalid={Boolean(fieldErrors.password)}
                />
              </div>
            </>
          )}

          <div className="modal-actions">
            <button type="button" className="cancel" onClick={onClose} disabled={submitting}>
              Cancel
            </button>
            <button type="submit" className="add-btn" disabled={submitting}>
              {submitting
                ? 'Please wait…'
                : mode === 'login'
                ? 'Sign in'
                : mode === 'register'
                ? 'Send code'
                : 'Verify email'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
