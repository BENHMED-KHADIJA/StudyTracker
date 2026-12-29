import { useCallback, useEffect, useState } from 'react'
import {
  fetchCurrentUser,
  getAuthToken,
  loginUser,
  registerUser,
  resendVerificationRequest,
  setAuthToken,
  verifyEmailRequest,
} from '../lib/api.js'

/**
 * Manages backend JWT authentication with email verification
 * (email/password against Express + MongoDB).
 */
export function useBackendAuth() {
  const [token, setToken] = useState(() => getAuthToken())
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(() => Boolean(getAuthToken()))
  const [error, setError] = useState('')
  // True right after verifying a newly registered account (triggers one-time local upload)
  const [justRegistered, setJustRegistered] = useState(false)

  useEffect(() => {
    const saved = getAuthToken()
    if (!saved) {
      setLoading(false)
      return undefined
    }
    let cancelled = false
    fetchCurrentUser(saved)
      .then((data) => {
        if (!cancelled) {
          setUser(data.user)
          setToken(saved)
          setError('')
        }
      })
      .catch((err) => {
        if (!cancelled) {
          if (err.status === 401) {
            setAuthToken(null)
            setToken(null)
            setUser(null)
          }
          setError('')
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => { cancelled = true }
  }, [])

  const login = useCallback(async ({ email, password }) => {
    setError('')
    setJustRegistered(false)
    const data = await loginUser({ email, password })
    setAuthToken(data.token)
    setToken(data.token)
    setUser(data.user)
    return data.user
  }, [])

  // Does NOT sign in yet — returns { requiresVerification, email, delivery, message }
  const register = useCallback(async ({ name, email, password }) => {
    setError('')
    return registerUser({ name, email, password })
  }, [])

  const verifyEmail = useCallback(async ({ email, code, token: verifyToken, isNewAccount = false }) => {
    setError('')
    const data = await verifyEmailRequest(
      verifyToken ? { token: verifyToken } : { email, code }
    )
    setAuthToken(data.token)
    setToken(data.token)
    setUser(data.user)
    setJustRegistered(Boolean(isNewAccount))
    return data
  }, [])

  const resendVerification = useCallback(async (email) => {
    setError('')
    return resendVerificationRequest(email)
  }, [])

  const clearJustRegistered = useCallback(() => setJustRegistered(false), [])

  const logout = useCallback(() => {
    setAuthToken(null)
    setToken(null)
    setUser(null)
    setJustRegistered(false)
    setError('')
  }, [])

  return {
    user,
    token,
    loading,
    error,
    setError,
    justRegistered,
    clearJustRegistered,
    isAuthenticated: Boolean(user && token),
    login,
    register,
    verifyEmail,
    resendVerification,
    logout,
  }
}
