import { getApp, getApps, initializeApp } from 'firebase/app'
import {
  GoogleAuthProvider,
  getAuth,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from 'firebase/auth'

const config = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || 'AIzaSyAyqiUN_koUP1oV4Vbm5OEiR_RUckFZbSE',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'rythm-5eab0.firebaseapp.com',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'rythm-5eab0',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '1:137588863518:web:44a08da3a7bd66519df40f',
}

export const isFirebaseConfigured = Boolean(
  config.apiKey && config.authDomain && config.projectId && config.appId
)

const app = isFirebaseConfigured
  ? getApps().length
    ? getApp()
    : initializeApp(config)
  : null

export const auth = app ? getAuth(app) : null

/**
 * Initiates Google OAuth Popup with Google Drive AppData scope.
 */
export async function signInWithGoogle() {
  if (!auth) throw new Error('Firebase is not configured. Please check your .env settings.')

  const provider = new GoogleAuthProvider()
  provider.addScope('https://www.googleapis.com/auth/drive.appdata')
  provider.setCustomParameters({ prompt: 'select_account' })

  const result = await signInWithPopup(auth, provider)
  const credential = GoogleAuthProvider.credentialFromResult(result)
  const accessToken = credential?.accessToken || null

  if (accessToken) {
    try {
      localStorage.setItem('rhythm-google-token', accessToken)
    } catch {
      // LocalStorage access restricted in some iframes
    }
  }

  return {
    user: result.user,
    accessToken,
  }
}

/**
 * Signs the user out from Firebase and cleans up cached tokens.
 */
export async function signOutUser() {
  try {
    localStorage.removeItem('rhythm-google-token')
  } catch {
    // Ignore
  }
  if (auth) {
    await signOut(auth)
  }
}

/**
 * Retrieves cached Google OAuth access token if available.
 */
export function getStoredAccessToken() {
  try {
    return localStorage.getItem('rhythm-google-token') || null
  } catch {
    return null
  }
}

/**
 * Subscribes to Firebase Authentication state changes.
 */
export function onAuthChange(callback) {
  if (!auth) {
    callback(null)
    return () => {}
  }
  return onAuthStateChanged(auth, callback)
}

/**
 * Backs up JSON state payload to Google Drive's private appDataFolder.
 */
export async function backupToDrive(accessToken, data) {
  const fileName = 'rhythm-learning-backup.json'
  const query = new URLSearchParams({
    q: `name = '${fileName}'`,
    spaces: 'appDataFolder',
    fields: 'files(id)',
  })

  const existing = await fetch(`https://www.googleapis.com/drive/v3/files?${query}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  })

  if (!existing.ok) {
    const errorDetails = await existing.text().catch(() => '')
    throw new Error(`Drive lookup failed (${existing.status}): ${errorDetails}`)
  }

  const fileId = (await existing.json()).files?.[0]?.id
  const metadata = {
    name: fileName,
    mimeType: 'application/json',
    ...(fileId ? {} : { parents: ['appDataFolder'] }),
  }

  const form = new FormData()
  form.append('metadata', new Blob([JSON.stringify(metadata)], { type: 'application/json' }))
  form.append('file', new Blob([JSON.stringify(data)], { type: 'application/json' }))

  const url = fileId
    ? `https://www.googleapis.com/upload/drive/v3/files/${fileId}?uploadType=multipart`
    : 'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart'

  const response = await fetch(url, {
    method: fileId ? 'PATCH' : 'POST',
    headers: { Authorization: `Bearer ${accessToken}` },
    body: form,
  })

  if (!response.ok) {
    const errorDetails = await response.text().catch(() => '')
    throw new Error(`Drive backup failed (${response.status}): ${errorDetails}`)
  }
}

/**
 * Downloads and parses the latest backup JSON from Drive's appDataFolder.
 */
export async function restoreFromDrive(accessToken) {
  const fileName = 'rhythm-learning-backup.json'
  const query = new URLSearchParams({
    q: `name = '${fileName}'`,
    spaces: 'appDataFolder',
    fields: 'files(id)',
  })

  const lookup = await fetch(`https://www.googleapis.com/drive/v3/files?${query}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  })
  if (!lookup.ok) throw new Error(`Drive lookup failed (${lookup.status})`)

  const fileId = (await lookup.json()).files?.[0]?.id
  if (!fileId) throw new Error('No backup found in your Drive.')

  const download = await fetch(
    `https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  )
  if (!download.ok) throw new Error(`Drive download failed (${download.status})`)

  return download.json()
}
