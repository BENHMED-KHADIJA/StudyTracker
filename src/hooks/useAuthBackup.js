import { useEffect, useRef, useState } from 'react'
import { usePersistentState } from './usePersistentState.js'
import {
  backupToDrive,
  getStoredAccessToken,
  isFirebaseConfigured,
  onAuthChange,
  restoreFromDrive,
  signInWithGoogle,
  signOutUser,
} from '../lib/firebase.js'

const ONE_DAY_MS = 24 * 60 * 60 * 1000

/**
 * Manages Firebase Google Sign-In and Google Drive cloud backups.
 */
export function useAuthBackup(appData) {
  const [auth, setAuth] = useState(() => ({
    user: null,
    accessToken: getStoredAccessToken(),
    message: '',
  }))

  const [backupMode, setBackupMode] = usePersistentState('rhythm-backup-mode', 'automatic')
  const [lastBackup, setLastBackup] = usePersistentState('rhythm-last-backup', 0)
  const hasMountedRef = useRef(false)

  // Listen for Firebase auth state persistence (e.g. on page refresh)
  useEffect(() => {
    const unsubscribe = onAuthChange((firebaseUser) => {
      const token = getStoredAccessToken()
      if (firebaseUser) {
        setAuth({
          user: firebaseUser,
          accessToken: token,
          message: `Signed in as ${firebaseUser.displayName || firebaseUser.email}.`,
        })
      } else {
        setAuth({ user: null, accessToken: null, message: '' })
      }
    })

    return () => unsubscribe()
  }, [])

  const authenticate = async () => {
    if (!isFirebaseConfigured) {
      setAuth({
        user: null,
        accessToken: null,
        message: 'Firebase configuration is missing in .env',
      })
      return
    }

    try {
      setAuth((prev) => ({ ...prev, message: 'Opening Google Sign-In...' }))
      const result = await signInWithGoogle()
      setAuth({
        user: result.user,
        accessToken: result.accessToken,
        message: `Signed in as ${result.user.displayName || result.user.email}. Drive backup ready.`,
      })
    } catch (err) {
      console.error('Google Sign-In Error:', err)
      let userMsg = 'Sign-in was cancelled or failed.'

      if (err.code === 'auth/popup-closed-by-user') {
        userMsg = 'Sign-in popup was closed before completing.'
      } else if (err.code === 'auth/popup-blocked') {
        userMsg = 'Popup blocked by browser. Please allow popups for this site.'
      } else if (err.code === 'auth/unauthorized-domain') {
        userMsg =
          'This domain is not in your Firebase Authorized Domains (Firebase Console > Authentication > Settings).'
      } else if (err.code === 'auth/cancelled-popup-request') {
        userMsg = 'Sign-in request was replaced by another popup.'
      } else if (err.message) {
        userMsg = err.message
      }

      setAuth((prev) => ({
        ...prev,
        message: userMsg,
      }))
    }
  }

  const signOut = async () => {
    await signOutUser()
    setAuth({ user: null, accessToken: null, message: '' })
  }

  const runBackup = async () => {
    const token = auth.accessToken || getStoredAccessToken()
    if (!token) {
      setAuth((prev) => ({
        ...prev,
        message: 'Sign in with Google before backing up.',
      }))
      return
    }

    try {
      setAuth((prev) => ({ ...prev, message: 'Backing up to Google Drive...' }))
      const payload = {
        version: 1,
        updatedAt: new Date().toISOString(),
        ...appData,
      }
      await backupToDrive(token, payload)
      setLastBackup(Date.now())
      setAuth((prev) => ({
        ...prev,
        message: 'Backed up to your private Google Drive app storage.',
      }))
    } catch (err) {
      console.error('Drive Backup Error:', err)
      const expired = /\(401\)/.test(err?.message || '')
      if (expired) {
        try { localStorage.removeItem('rhythm-google-token') } catch { /* ignore */ }
        setAuth((prev) => ({
          ...prev,
          accessToken: null,
          message: 'Your Google Drive session expired — please sign in again to back up.',
        }))
        return
      }
      setAuth((prev) => ({
        ...prev,
        message: `Backup failed: ${err.message || 'Please sign in again and retry.'}`,
      }))
    }
  }

  const runRestore = async () => {
    const token = auth.accessToken || getStoredAccessToken()
    if (!token) {
      setAuth((prev) => ({ ...prev, message: 'Sign in with Google before restoring.' }))
      return
    }

    try {
      setAuth((prev) => ({ ...prev, message: 'Restoring from Google Drive...' }))
      const data = await restoreFromDrive(token)

      if (Array.isArray(data.sessions)) {
        localStorage.setItem('rhythm-sessions-v2', JSON.stringify(data.sessions))
      }
      if (Array.isArray(data.courses)) {
        localStorage.setItem('rhythm-courses', JSON.stringify(data.courses))
      }
      if (Array.isArray(data.completed)) {
        localStorage.setItem('rhythm-completed', JSON.stringify(data.completed))
      }
      if (Array.isArray(data.tasks)) {
        localStorage.setItem('rhythm-tasks', JSON.stringify(data.tasks))
      }

      setAuth((prev) => ({ ...prev, message: 'Restore complete — reloading…' }))
      setTimeout(() => window.location.reload(), 600)
    } catch (err) {
      console.error('Drive Restore Error:', err)
      const expired = /\(401\)/.test(err?.message || '')
      if (expired) {
        try { localStorage.removeItem('rhythm-google-token') } catch { /* ignore */ }
        setAuth((prev) => ({
          ...prev,
          accessToken: null,
          message: 'Your Google Drive session expired — please sign in again to restore.',
        }))
        return
      }
      setAuth((prev) => ({
        ...prev,
        message: `Restore failed: ${err.message || 'No backup available.'}`,
      }))
    }
  }

  // Automatic backup sync (skip initial mount so opening the app never overwrites Drive)
  useEffect(() => {
    if (!hasMountedRef.current) {
      hasMountedRef.current = true
      return
    }
    const token = auth.accessToken || getStoredAccessToken()
    if (!token) return

    const isDue =
      backupMode === 'automatic' ||
      (backupMode === 'daily' && Date.now() - lastBackup >= ONE_DAY_MS)

    if (isDue) {
      const timer = setTimeout(runBackup, 1500)
      return () => clearTimeout(timer)
    }
  }, [appData.sessions, appData.courses, appData.completed, appData.tasks, backupMode, auth.accessToken])

  return {
    auth,
    backupMode,
    setBackupMode,
    authenticate,
    signOut,
    runBackup,
    runRestore,
    isFirebaseConfigured,
  }
}
