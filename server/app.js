import path from 'node:path'
import { fileURLToPath } from 'node:url'
import crypto from 'node:crypto'
import { DatabaseSync } from 'node:sqlite'

import cookieParser from 'cookie-parser'
import express from 'express'
import { rateLimit } from 'express-rate-limit'
import { getAuth } from 'firebase-admin/auth'
import { getApps, initializeApp } from 'firebase-admin/app'
import { OAuth2Client } from 'google-auth-library'
import helmet from 'helmet'
import { SignJWT, jwtVerify } from 'jose'
import { mountCommerceRoutes } from './commerce.js'

const sessionCookieName = 'ekamuthu_session'
const sessionLifetimeSeconds = 60 * 60 * 24 * 7
const currentDirectory = path.dirname(fileURLToPath(import.meta.url))
const projectDirectory = path.resolve(currentDirectory, '..')
const distDirectory = path.join(projectDirectory, 'dist')

function getSessionConfigurationError(sessionSecret) {
  if (Buffer.byteLength(sessionSecret, 'utf8') < 32) {
    return 'Set SESSION_SECRET to a random value of at least 32 characters in your .env file.'
  }
  return null
}

export function createApp({
  googleClientId = process.env.VITE_GOOGLE_CLIENT_ID?.trim(),
  sessionSecret = process.env.SESSION_SECRET || '',
  isProduction = process.env.NODE_ENV === 'production',
  verifyGoogleCredential,
  verifyFirebaseCredential,
  sendContactEmail,
  databasePath = process.env.EKAMUTHU_DB_PATH || ':memory:',
  firebaseProjectId = process.env.FIREBASE_PROJECT_ID?.trim(),
  adminEmailAllowlist = process.env.ADMIN_EMAIL_ALLOWLIST?.trim(),
  productUploadDirectory = path.join(projectDirectory, 'data', 'product-uploads'),
  onePay = {
    appId: process.env.ONEPAY_APP_ID,
    hashSalt: process.env.ONEPAY_HASH_SALT,
    apiToken: process.env.ONEPAY_API_TOKEN,
    redirectUrl: process.env.ONEPAY_REDIRECT_URL,
  },
  requestOnePayCheckout,
} = {}) {
  if (isProduction && getSessionConfigurationError(sessionSecret)) {
    throw new Error('Production requires a SESSION_SECRET of at least 32 characters.')
  }
  if (isProduction && (!firebaseProjectId || !adminEmailAllowlist)) {
    throw new Error('Production requires FIREBASE_PROJECT_ID and ADMIN_EMAIL_ALLOWLIST.')
  }

  const sessionKey = new TextEncoder().encode(sessionSecret)
  const googleClient = new OAuth2Client()
  const allowedAdminEmails = new Set((adminEmailAllowlist || '').split(',').map((email) => email.trim().toLowerCase()).filter(Boolean))
  const isAllowedAdmin = (email) => typeof email === 'string' && allowedAdminEmails.has(email.trim().toLowerCase())
  const authDatabase = new DatabaseSync(databasePath)
  authDatabase.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      username TEXT UNIQUE,
      password_salt TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
  `)
  const passwordIterations = 210000
  const hashPassword = (password, salt = crypto.randomBytes(16).toString('hex')) => ({
    salt,
    hash: crypto.pbkdf2Sync(password, salt, passwordIterations, 32, 'sha256').toString('hex'),
  })
  const passwordMatches = (password, salt, expectedHash) => {
    const supplied = crypto.pbkdf2Sync(password, salt, passwordIterations, 32, 'sha256')
    const expected = Buffer.from(expectedHash, 'hex')
    return supplied.length === expected.length && crypto.timingSafeEqual(supplied, expected)
  }
  const verifyCredential = verifyGoogleCredential || (async (credential, audience) => {
    const ticket = await googleClient.verifyIdToken({ idToken: credential, audience })
    return ticket.getPayload()
  })
  const firebaseAdminAppName = `ekamuthu-server-${firebaseProjectId || 'unconfigured'}`
  const verifyFirebaseToken = verifyFirebaseCredential || (async (credential) => {
    if (!firebaseProjectId) throw new Error('Firebase project ID is not configured.')
    const firebaseApp = getApps().find((app) => app.name === firebaseAdminAppName)
      || initializeApp({ projectId: firebaseProjectId }, firebaseAdminAppName)
    return getAuth(firebaseApp).verifyIdToken(credential)
  })
  const app = express()

  app.use(helmet({
    crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' },
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", 'https://accounts.google.com/gsi/client', 'https://www.gstatic.com'],
        styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
        imgSrc: [
          "'self'",
          'data:',
          'https://tenant-8e3c90fb9043-media.fidex.lk',
          'https://ekamuthustore.lk',
          'https://images.unsplash.com',
          'https://*.googleusercontent.com',
        ],
        fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
        connectSrc: ["'self'", 'https://accounts.google.com/gsi/', 'https://*.googleapis.com', 'https://*.firebaseapp.com', 'https://*.firebaseio.com'],
        frameSrc: ['https://accounts.google.com/', 'https://*.google.com', 'https://*.firebaseapp.com', 'https://*.web.app'],
        objectSrc: ["'none'"],
        baseUri: ["'self'"],
        formAction: ["'self'"],
      },
    },
  }))
  app.use(cookieParser())
  app.use(express.json({ limit: '8kb' }))

  const googleLoginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { error: 'Too many sign-in attempts. Please try again later.' },
  })

  const sessionCookieOptions = () => ({
    httpOnly: true,
    secure: isProduction,
    sameSite: 'lax',
    path: '/',
    maxAge: sessionLifetimeSeconds * 1000,
  })

  const clearSessionCookie = (response) => {
    const { maxAge: _maxAge, ...options } = sessionCookieOptions()
    response.clearCookie(sessionCookieName, options)
  }

  const authenticateSession = async (request) => {
    const token = request.cookies[sessionCookieName]
    if (!token) return null
    try {
      const { payload } = await jwtVerify(token, sessionKey, {
        issuer: 'ekamuthu',
        audience: 'ekamuthu-web',
      })
      if (typeof payload.sub !== 'string' || typeof payload.email !== 'string') return null
      return {
        id: payload.sub,
        name: typeof payload.name === 'string' ? payload.name : '',
        email: payload.email,
        emailVerified: payload.emailVerified === true,
      }
    } catch {
      return null
    }
  }

  app.get('/api/health', (_request, response) => {
    response.json({ status: 'ok' })
  })

  app.get('/api/auth/session', async (request, response) => {
    const configurationError = getSessionConfigurationError(sessionSecret)
    if (configurationError) {
      return response.status(503).json({ error: configurationError })
    }

    const token = request.cookies[sessionCookieName]
    if (!token) {
      return response.json({ user: null })
    }

    try {
      const { payload } = await jwtVerify(token, sessionKey, {
        issuer: 'ekamuthu',
        audience: 'ekamuthu-web',
      })
      if (typeof payload.sub !== 'string' || typeof payload.email !== 'string' || typeof payload.name !== 'string') {
        clearSessionCookie(response)
        return response.status(401).json({ user: null, error: 'Your sign-in session is invalid. Please sign in again.' })
      }

      return response.json({
        user: {
          id: payload.sub,
          name: payload.name,
          email: payload.email,
          isAdmin: payload.isAdmin === true || isAllowedAdmin(payload.email),
          emailVerified: payload.emailVerified === true,
        },
      })
    } catch {
      clearSessionCookie(response)
      return response.status(401).json({ user: null, error: 'Your sign-in session has expired. Please sign in again.' })
    }
  })

  app.post('/api/auth/firebase', googleLoginLimiter, async (request, response) => {
    if (!firebaseProjectId) return response.status(503).json({ error: 'Firebase Authentication is not configured.' })
    const credential = request.body?.credential
    if (typeof credential !== 'string' || credential.length === 0 || credential.length > 8192) {
      return response.status(400).json({ error: 'A valid Firebase ID token is required.' })
    }
    try {
      const payload = await verifyFirebaseToken(credential, firebaseProjectId)
      if (
        payload?.iss !== `https://securetoken.google.com/${firebaseProjectId}`
        || payload.aud !== firebaseProjectId
        || !payload.sub
        || !payload.email
        || (!payload.email_verified && isAllowedAdmin(payload.email))
      ) {
        return response.status(401).json({ error: 'Firebase could not verify this account.' })
      }
      const sessionToken = await new SignJWT({
        email: payload.email,
        name: payload.name?.trim() || payload.email.split('@')[0],
        isAdmin: isAllowedAdmin(payload.email),
        emailVerified: payload.email_verified === true,
      })
        .setProtectedHeader({ alg: 'HS256' })
        .setSubject(payload.sub)
        .setIssuer('ekamuthu')
        .setAudience('ekamuthu-web')
        .setIssuedAt()
        .setExpirationTime(`${sessionLifetimeSeconds}s`)
        .sign(sessionKey)
      response.cookie(sessionCookieName, sessionToken, sessionCookieOptions())
      return response.json({
        user: {
          id: payload.sub,
          name: payload.name?.trim() || payload.email.split('@')[0],
          email: payload.email,
          isAdmin: isAllowedAdmin(payload.email),
          emailVerified: payload.email_verified === true,
        },
      })
    } catch (error) {
      console.error('Firebase sign-in verification failed:', error instanceof Error ? error.message : 'Unknown verification error')
      return response.status(401).json({ error: 'Firebase could not verify this sign-in.' })
    }
  })

  app.use('/api/admin', async (request, response, next) => {
    if (!isProduction) return next()
    const token = request.cookies[sessionCookieName]
    if (!token) return response.status(401).json({ error: 'Administrator sign-in required.' })
    try {
      const { payload } = await jwtVerify(token, sessionKey, { issuer: 'ekamuthu', audience: 'ekamuthu-web' })
      if (payload.isAdmin !== true || !isAllowedAdmin(payload.email)) {
        return response.status(403).json({ error: 'Administrator access denied.' })
      }
      return next()
    } catch {
      return response.status(401).json({ error: 'Administrator session has expired.' })
    }
  })

  app.post('/api/auth/google', googleLoginLimiter, async (request, response) => {
    const configurationError = getSessionConfigurationError(sessionSecret)
    if (!googleClientId || configurationError) {
      return response.status(503).json({
        error: configurationError || 'Set VITE_GOOGLE_CLIENT_ID in your .env file to enable Google sign-in.',
      })
    }

    const credential = request.body?.credential
    if (typeof credential !== 'string' || credential.length === 0 || credential.length > 8192) {
      return response.status(400).json({ error: 'A valid Google credential is required.' })
    }

    let googleUser
    try {
      const payload = await verifyCredential(credential, googleClientId)
      if (!payload?.sub || !payload.email || payload.email_verified !== true) {
        return response.status(401).json({ error: 'Google did not return a verified account. Please try again.' })
      }
      googleUser = {
        id: payload.sub,
        email: payload.email,
        name: payload.name?.trim() || payload.email.split('@')[0],
      }
    } catch {
      console.warn('Google ID token verification failed.')
      return response.status(401).json({ error: 'Google could not verify this sign-in. Please try again.' })
    }

    try {
      const sessionToken = await new SignJWT({
        email: googleUser.email,
        name: googleUser.name,
        emailVerified: true,
      })
        .setProtectedHeader({ alg: 'HS256' })
        .setSubject(googleUser.id)
        .setIssuer('ekamuthu')
        .setAudience('ekamuthu-web')
        .setIssuedAt()
        .setExpirationTime(`${sessionLifetimeSeconds}s`)
        .sign(sessionKey)

      response.cookie(sessionCookieName, sessionToken, sessionCookieOptions())
      return response.json({
        user: {
          id: googleUser.id,
          name: googleUser.name,
          email: googleUser.email,
          isAdmin: isAllowedAdmin(googleUser.email),
          emailVerified: true,
        },
      })
    } catch (error) {
      console.error('Unable to create the sign-in session:', error instanceof Error ? error.message : 'Unknown session error')
      return response.status(500).json({ error: 'Could not create a sign-in session. Please try again.' })
    }
  })

  app.post('/api/auth/register', googleLoginLimiter, (request, response) => {
    const name = typeof request.body?.name === 'string' ? request.body.name.trim() : ''
    const email = typeof request.body?.email === 'string' ? request.body.email.trim().toLowerCase() : ''
    const username = typeof request.body?.username === 'string' ? request.body.username.trim().toLowerCase() : ''
    const password = typeof request.body?.password === 'string' ? request.body.password : ''
    if (name.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || username.length < 3 || password.length < 8) {
      return response.status(400).json({ error: 'Enter a name, valid email, username of at least 3 characters, and password of at least 8 characters.' })
    }
    const existing = authDatabase.prepare('SELECT id FROM users WHERE email = ? OR username = ?').get(email, username)
    if (existing) return response.status(409).json({ error: 'An account with this email or username already exists.' })
    const { salt, hash } = hashPassword(password)
    const id = crypto.randomUUID()
    authDatabase.prepare(`
      INSERT INTO users (id, name, email, username, password_salt, password_hash, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(id, name, email, username, salt, hash, new Date().toISOString())
    return response.status(201).json({ user: { id, name, email } })
  })

  app.post('/api/auth/password', googleLoginLimiter, async (request, response) => {
    const configurationError = getSessionConfigurationError(sessionSecret)
    if (configurationError) return response.status(503).json({ error: configurationError })
    const identifier = typeof request.body?.identifier === 'string' ? request.body.identifier.trim().toLowerCase() : ''
    const password = typeof request.body?.password === 'string' ? request.body.password : ''
    if (!identifier || !password) return response.status(400).json({ error: 'Email/username and password are required.' })
    const user = authDatabase.prepare('SELECT id, name, email, password_salt, password_hash FROM users WHERE email = ? OR username = ?').get(identifier, identifier)
    if (!user || !passwordMatches(password, user.password_salt, user.password_hash)) {
      return response.status(401).json({ error: 'Invalid email/username or password.' })
    }
    try {
      const sessionToken = await new SignJWT({ email: user.email, name: user.name })
        .setProtectedHeader({ alg: 'HS256' })
        .setSubject(user.id)
        .setIssuer('ekamuthu')
        .setAudience('ekamuthu-web')
        .setIssuedAt()
        .setExpirationTime(`${sessionLifetimeSeconds}s`)
        .sign(sessionKey)
      response.cookie(sessionCookieName, sessionToken, sessionCookieOptions())
      return response.json({ user: { id: user.id, name: user.name, email: user.email } })
    } catch (error) {
      console.error('Unable to create the password sign-in session:', error instanceof Error ? error.message : 'Unknown session error')
      return response.status(500).json({ error: 'Could not create a sign-in session. Please try again.' })
    }
  })

  app.post('/api/auth/logout', (_request, response) => {
    clearSessionCookie(response)
    return response.status(204).end()
  })

  mountCommerceRoutes(app, {
    databasePath,
    productUploadDirectory,
    authenticateSession,
    sendContactEmail,
    onePay,
    requestOnePayCheckout,
  })

  app.use('/api/uploads/products', express.static(productUploadDirectory, {
    index: false,
    immutable: true,
    maxAge: '1y',
  }))

  app.use('/api', (_request, response) => {
    response.status(404).json({ error: 'API route not found.' })
  })

  if (isProduction) {
    app.use(express.static(distDirectory))
    app.get(/^(?!\/api(?:\/|$)).*/, (_request, response) => {
      response.sendFile(path.join(distDirectory, 'index.html'))
    })
  } else {
    app.get(/^(?!\/api(?:\/|$)).*/, (request, response) => {
      const frontendUrl = (process.env.FRONTEND_URL || 'http://127.0.0.1:5173').replace(/\/+$/, '')
      response.redirect(`${frontendUrl}${request.originalUrl}`)
    })
  }

  app.use((error, request, response, _next) => {
    if (!request.path.startsWith('/api/')) {
      return response.status(500).send('Internal Server Error')
    }

    if (error?.type === 'entity.parse.failed') {
      return response.status(400).json({ error: 'Request body must be valid JSON.' })
    }
    if (error?.type === 'entity.too.large') {
      return response.status(413).json({ error: 'Request body is too large.' })
    }

    console.error('Unhandled API error:', error instanceof Error ? error.message : 'Unknown API error')
    return response.status(500).json({ error: 'An unexpected server error occurred.' })
  })

  return app
}
