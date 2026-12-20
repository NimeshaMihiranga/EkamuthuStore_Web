import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { after, before, test } from 'node:test'
import os from 'node:os'
import path from 'node:path'

import { createApp } from './app.js'

const verifiedGoogleUser = {
  sub: 'google-user-123',
  email: 'customer@example.com',
  email_verified: true,
  name: 'Ekamuthu Customer',
}

let server
let baseUrl
let notifiedContact
let failContactNotification = false

const app = createApp({
  googleClientId: 'test-client-id',
  sessionSecret: 'a'.repeat(48),
  onePay: {
    appId: 'test-onepay-app',
    hashSalt: 'test-onepay-salt',
    apiToken: 'test-onepay-token',
    redirectUrl: 'https://ekamuthu.test/payment-result',
  },
  requestOnePayCheckout: async (body) => ({
    ok: true,
    json: async () => ({ redirect_url: 'https://onepay.test/checkout', ipg_transaction_id: `txn-${body.reference}` }),
  }),
  sendContactEmail: async (contact) => {
    if (failContactNotification) {
      return { sent: false, error: 'Email notification could not be sent.' }
    }
    notifiedContact = contact
    return { sent: true }
  },
  verifyGoogleCredential: async (credential, audience) => {
    assert.equal(audience, 'test-client-id')
    if (credential !== 'valid-google-credential') {
      throw new Error('Invalid test credential')
    }
    return verifiedGoogleUser
  },
})

before(async () => {
  server = app.listen(0, '127.0.0.1')
  await new Promise((resolve) => server.once('listening', resolve))
  baseUrl = `http://127.0.0.1:${server.address().port}`
})

after(async () => {
  await new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve())
  })
})

test('reports an empty session and returns JSON for invalid request bodies', async () => {
  const sessionResponse = await fetch(`${baseUrl}/api/auth/session`)
  assert.equal(sessionResponse.status, 200)
  assert.deepEqual(await sessionResponse.json(), { user: null })

  const missingCredentialResponse = await fetch(`${baseUrl}/api/auth/google`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({}),
  })
  assert.equal(missingCredentialResponse.status, 400)
  assert.deepEqual(await missingCredentialResponse.json(), { error: 'A valid Google credential is required.' })

  const malformedJsonResponse = await fetch(`${baseUrl}/api/auth/google`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{',
  })
  assert.equal(malformedJsonResponse.status, 400)
  assert.deepEqual(await malformedJsonResponse.json(), { error: 'Request body must be valid JSON.' })
})

test('creates an account and session for database password sign-in', async () => {
  const registerResponse = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Test Admin', email: 'admin@example.com', username: 'admin', password: 'test-password' }),
  })
  assert.equal(registerResponse.status, 201)
  const loginResponse = await fetch(`${baseUrl}/api/auth/password`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: 'admin', password: 'test-password' }),
  })
  assert.equal(loginResponse.status, 200)
  const loginBody = await loginResponse.json()
  assert.equal(loginBody.user.email, 'admin@example.com')

  const sessionCookie = loginResponse.headers.get('set-cookie')?.split(';')[0]
  assert.ok(sessionCookie)
  const sessionResponse = await fetch(`${baseUrl}/api/auth/session`, {
    headers: { Cookie: sessionCookie },
  })
  assert.equal(sessionResponse.status, 200)
  const sessionBody = await sessionResponse.json()
  assert.equal(sessionBody.user.email, 'admin@example.com')
  assert.equal(sessionBody.user.emailVerified, false)
})

test('rejects credentials that cannot be verified', async () => {
  const response = await fetch(`${baseUrl}/api/auth/google`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ credential: 'invalid-google-credential' }),
  })
  assert.equal(response.status, 401)
  assert.deepEqual(await response.json(), { error: 'Google could not verify this sign-in. Please try again.' })
})

test('rejects Google accounts without a verified email', async () => {
  const unverifiedApp = createApp({
    googleClientId: 'test-client-id',
    sessionSecret: 'b'.repeat(48),
    verifyGoogleCredential: async () => ({ ...verifiedGoogleUser, email_verified: false }),
  })
  const unverifiedServer = unverifiedApp.listen(0, '127.0.0.1')
  await new Promise((resolve) => unverifiedServer.once('listening', resolve))

  try {
    const response = await fetch(`http://127.0.0.1:${unverifiedServer.address().port}/api/auth/google`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ credential: 'unverified-google-credential' }),
    })
    assert.equal(response.status, 401)
    assert.deepEqual(await response.json(), {
      error: 'Google did not return a verified account. Please try again.',
    })
  } finally {
    await new Promise((resolve, reject) => {
      unverifiedServer.close((error) => error ? reject(error) : resolve())
    })
  }
})

test('verifies Firebase ID tokens and creates an authorized admin session', async () => {
  const firebaseProjectId = 'ekamuthu-test-project'
  const firebasePayload = {
    iss: `https://securetoken.google.com/${firebaseProjectId}`,
    aud: firebaseProjectId,
    sub: 'firebase-admin-uid',
    email: 'admin@example.com',
    email_verified: true,
    name: 'Store Admin',
  }
  const firebaseApp = createApp({
    firebaseProjectId,
    adminEmailAllowlist: 'admin@example.com',
    sessionSecret: 'c'.repeat(48),
    verifyFirebaseCredential: async (credential, audience) => {
      assert.equal(audience, firebaseProjectId)
      if (credential === 'invalid-firebase-token') throw new Error('Invalid Firebase token')
      return { ...firebasePayload, email_verified: credential !== 'unverified-firebase-token' }
    },
  })
  const firebaseServer = firebaseApp.listen(0, '127.0.0.1')
  await new Promise((resolve) => firebaseServer.once('listening', resolve))

  try {
    const response = await fetch(`http://127.0.0.1:${firebaseServer.address().port}/api/auth/firebase`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ credential: 'valid-firebase-token' }),
    })
    assert.equal(response.status, 200)
    assert.deepEqual(await response.json(), {
      user: {
        id: firebasePayload.sub,
        name: firebasePayload.name,
        email: firebasePayload.email,
        isAdmin: true,
        emailVerified: true,
      },
    })
    assert.match(response.headers.get('set-cookie'), /HttpOnly/i)

    const unverifiedResponse = await fetch(`http://127.0.0.1:${firebaseServer.address().port}/api/auth/firebase`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ credential: 'unverified-firebase-token' }),
    })
    assert.equal(unverifiedResponse.status, 401)

    const invalidResponse = await fetch(`http://127.0.0.1:${firebaseServer.address().port}/api/auth/firebase`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ credential: 'invalid-firebase-token' }),
    })
    assert.equal(invalidResponse.status, 401)
  } finally {
    await new Promise((resolve, reject) => {
      firebaseServer.close((error) => error ? reject(error) : resolve())
    })
  }
})

test('creates an HTTP-only session after verification and clears it on logout', async () => {
  const loginResponse = await fetch(`${baseUrl}/api/auth/google`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ credential: 'valid-google-credential' }),
  })
  assert.equal(loginResponse.status, 200)
  assert.deepEqual(await loginResponse.json(), {
    user: {
      id: verifiedGoogleUser.sub,
      name: verifiedGoogleUser.name,
      email: verifiedGoogleUser.email,
      isAdmin: false,
      emailVerified: true,
    },
  })

  const setCookie = loginResponse.headers.get('set-cookie')
  assert.match(setCookie, /HttpOnly/i)
  assert.match(setCookie, /SameSite=Lax/i)
  const sessionCookie = setCookie.split(';', 1)[0]

  const sessionResponse = await fetch(`${baseUrl}/api/auth/session`, {
    headers: { Cookie: sessionCookie },
  })
  assert.equal(sessionResponse.status, 200)
  assert.deepEqual(await sessionResponse.json(), {
    user: {
      id: verifiedGoogleUser.sub,
      name: verifiedGoogleUser.name,
      email: verifiedGoogleUser.email,
      isAdmin: false,
      emailVerified: true,
    },
  })

  const logoutResponse = await fetch(`${baseUrl}/api/auth/logout`, { method: 'POST' })
  assert.equal(logoutResponse.status, 204)
  assert.match(logoutResponse.headers.get('set-cookie'), /Expires=Thu, 01 Jan 1970/i)
})

test('lets signed-in customers edit their profile and manage their own WebP photo', async () => {
  const anonymousResponse = await fetch(`${baseUrl}/api/account/profile`)
  assert.equal(anonymousResponse.status, 401)

  const loginResponse = await fetch(`${baseUrl}/api/auth/google`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ credential: 'valid-google-credential' }),
  })
  const sessionCookie = loginResponse.headers.get('set-cookie')?.split(';', 1)[0]
  assert.ok(sessionCookie)
  const headers = { Cookie: sessionCookie, 'Content-Type': 'application/json' }

  const initialResponse = await fetch(`${baseUrl}/api/account/profile`, { headers })
  assert.equal(initialResponse.status, 200)
  assert.deepEqual((await initialResponse.json()).profile, {
    name: verifiedGoogleUser.name,
    email: verifiedGoogleUser.email,
    phone: '',
    photoUrl: null,
  })

  const invalidProfileResponse = await fetch(`${baseUrl}/api/account/profile`, {
    method: 'PUT',
    headers,
    body: JSON.stringify({ name: 'A', phone: 'not a phone' }),
  })
  assert.equal(invalidProfileResponse.status, 400)

  const saveResponse = await fetch(`${baseUrl}/api/account/profile`, {
    method: 'PUT',
    headers,
    body: JSON.stringify({ name: 'Updated Customer', phone: '+94 77 123 4567' }),
  })
  assert.equal(saveResponse.status, 200)
  assert.deepEqual((await saveResponse.json()).profile, {
    name: 'Updated Customer',
    email: verifiedGoogleUser.email,
    phone: '+94 77 123 4567',
    photoUrl: null,
  })

  const webpImage = Buffer.alloc(16)
  webpImage.write('RIFF', 0, 'ascii')
  webpImage.writeUInt32LE(webpImage.length - 8, 4)
  webpImage.write('WEBP', 8, 'ascii')
  webpImage.write('VP8 ', 12, 'ascii')
  const invalidPhotoResponse = await fetch(`${baseUrl}/api/account/profile/photo`, {
    method: 'PUT',
    headers: { Cookie: sessionCookie, 'Content-Type': 'image/webp' },
    body: Buffer.from('not a WebP image'),
  })
  assert.equal(invalidPhotoResponse.status, 400)

  const photoResponse = await fetch(`${baseUrl}/api/account/profile/photo`, {
    method: 'PUT',
    headers: { Cookie: sessionCookie, 'Content-Type': 'image/webp' },
    body: webpImage,
  })
  assert.equal(photoResponse.status, 200)
  const { profile } = await photoResponse.json()
  assert.equal(profile.name, 'Updated Customer')
  assert.equal(profile.phone, '+94 77 123 4567')
  assert.match(profile.photoUrl, /^\/api\/account\/profile\/photo\?v=/)

  const readPhotoResponse = await fetch(`${baseUrl}${profile.photoUrl}`, {
    headers: { Cookie: sessionCookie },
  })
  assert.equal(readPhotoResponse.status, 200)
  assert.equal(readPhotoResponse.headers.get('content-type'), 'image/webp')
  assert.deepEqual(Buffer.from(await readPhotoResponse.arrayBuffer()), webpImage)

  const anonymousPhotoResponse = await fetch(`${baseUrl}/api/account/profile/photo`)
  assert.equal(anonymousPhotoResponse.status, 401)

  const deleteResponse = await fetch(`${baseUrl}/api/account/profile/photo`, {
    method: 'DELETE',
    headers: { Cookie: sessionCookie },
  })
  assert.equal(deleteResponse.status, 200)
  const deletedProfile = (await deleteResponse.json()).profile
  assert.equal(deletedProfile.photoUrl, null)
  assert.equal(deletedProfile.name, 'Updated Customer')
  assert.equal(deletedProfile.phone, '+94 77 123 4567')
  const deletedPhotoResponse = await fetch(`${baseUrl}/api/account/profile/photo`, {
    headers: { Cookie: sessionCookie },
  })
  assert.equal(deletedPhotoResponse.status, 404)
})

test('serves verified customers only their own order history', async () => {
  const anonymousResponse = await fetch(`${baseUrl}/api/account/orders`)
  assert.equal(anonymousResponse.status, 401)

  const loginResponse = await fetch(`${baseUrl}/api/auth/google`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ credential: 'valid-google-credential' }),
  })
  const sessionCookie = loginResponse.headers.get('set-cookie')?.split(';', 1)[0]
  assert.ok(sessionCookie)

  const createOrderResponse = await fetch(`${baseUrl}/api/orders`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      paymentMethod: 'ONEPAY',
      customer: { name: verifiedGoogleUser.name, phone: '+94771234567', email: verifiedGoogleUser.email, address: 'Colombo' },
      items: [{ productId: 'lanka-basmathi-kekulu', quantity: 1 }],
    }),
  })
  assert.equal(createOrderResponse.status, 201)
  const { order: createdOrder } = await createOrderResponse.json()

  const otherOrderResponse = await fetch(`${baseUrl}/api/orders`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      paymentMethod: 'ONEPAY',
      customer: { name: 'Another Customer', phone: '+94770000000', email: 'another@example.com', address: 'Kandy' },
      items: [{ productId: 'lanka-basmathi-kekulu', quantity: 1 }],
    }),
  })
  assert.equal(otherOrderResponse.status, 201)

  const ordersResponse = await fetch(`${baseUrl}/api/account/orders`, {
    headers: { Cookie: sessionCookie },
  })
  assert.equal(ordersResponse.status, 200)
  const { orders } = await ordersResponse.json()
  assert.equal(orders.length, 1)
  assert.equal(orders[0].id, createdOrder.id)
  assert.equal(orders[0].total, 3700)
  assert.equal(orders[0].items[0].product_name, 'Ekamuthu Lanka Basmathi Kekulu Rice')

  const registrationResponse = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Unverified Customer', email: 'unverified@example.com', username: 'unverified-customer', password: 'test-password' }),
  })
  assert.equal(registrationResponse.status, 201)
  const passwordLoginResponse = await fetch(`${baseUrl}/api/auth/password`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: 'unverified-customer', password: 'test-password' }),
  })
  const unverifiedCookie = passwordLoginResponse.headers.get('set-cookie')?.split(';', 1)[0]
  assert.ok(unverifiedCookie)
  const unverifiedOrdersResponse = await fetch(`${baseUrl}/api/account/orders`, {
    headers: { Cookie: unverifiedCookie },
  })
  assert.equal(unverifiedOrdersResponse.status, 403)
})

test('rejects and clears tampered session cookies', async () => {
  const response = await fetch(`${baseUrl}/api/auth/session`, {
    headers: { Cookie: 'ekamuthu_session=not-a-signed-session' },
  })
  assert.equal(response.status, 401)
  assert.match(response.headers.get('set-cookie'), /Expires=Thu, 01 Jan 1970/i)
  assert.deepEqual(await response.json(), {
    user: null,
    error: 'Your sign-in session has expired. Please sign in again.',
  })
})

test('requires a strong session secret in production', () => {
  assert.throws(
    () => createApp({ googleClientId: 'test-client-id', sessionSecret: 'too-short', isProduction: true }),
    /SESSION_SECRET of at least 32 characters/,
  )
})

test('quotes products and adds 380 LKR per rounded parcel kilogram', async () => {
  const response = await fetch(`${baseUrl}/api/orders/quote`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ items: [{ productId: 'kurulu-thuda', quantity: 3 }] }),
  })
  assert.equal(response.status, 200)
  assert.deepEqual(await response.json(), {
    subtotal: 1560,
    packingFee: 150,
    deliveryFee: 1140,
    total: 2850,
    weightKg: 3,
  })
})

test('rejects COD and creates a OnePay checkout', async () => {
  const codResponse = await fetch(`${baseUrl}/api/orders`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      paymentMethod: 'COD',
      customer: { name: 'Test Customer', phone: '+94771234567', email: 'test@example.com', address: 'Colombo' },
      items: [{ productId: 'lanka-basmathi-kekulu', quantity: 1 }],
    }),
  })
  assert.equal(codResponse.status, 400)
  assert.match((await codResponse.json()).error, /Only OnePay/)

  const response = await fetch(`${baseUrl}/api/orders`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      paymentMethod: 'ONEPAY',
      customer: { name: 'Test Customer', phone: '+94771234567', email: 'test@example.com', address: 'Colombo' },
      items: [{ productId: 'lanka-basmathi-kekulu', quantity: 1 }],
    }),
  })
  assert.equal(response.status, 201)
  const result = await response.json()
  assert.equal(result.order.paymentMethod, 'ONEPAY')
  assert.equal(result.order.total, 3700)
  assert.equal(result.redirectUrl, 'https://onepay.test/checkout')
})

test('does not reserve stock when OnePay is not configured', async () => {
  const unconfiguredApp = createApp({
    sessionSecret: 'c'.repeat(48),
    onePay: {},
  })
  const unconfiguredServer = unconfiguredApp.listen(0, '127.0.0.1')
  await new Promise((resolve) => unconfiguredServer.once('listening', resolve))
  const unconfiguredUrl = `http://127.0.0.1:${unconfiguredServer.address().port}`

  try {
    const inventoryBeforeResponse = await fetch(`${unconfiguredUrl}/api/admin/products`)
    const inventoryBefore = (await inventoryBeforeResponse.json()).products.find((product) => product.id === 'lanka-basmathi-kekulu').stock
    const response = await fetch(`${unconfiguredUrl}/api/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        paymentMethod: 'ONEPAY',
        customer: { name: 'Test Customer', phone: '+94771234567', email: 'test@example.com', address: 'Colombo' },
        items: [{ productId: 'lanka-basmathi-kekulu', quantity: 1 }],
      }),
    })
    assert.equal(response.status, 503)
    assert.match((await response.json()).error, /OnePay checkout is not configured/)

    const ordersResponse = await fetch(`${unconfiguredUrl}/api/admin/orders`)
    assert.deepEqual((await ordersResponse.json()).orders, [])
    const inventoryAfterResponse = await fetch(`${unconfiguredUrl}/api/admin/products`)
    const inventoryAfter = (await inventoryAfterResponse.json()).products.find((product) => product.id === 'lanka-basmathi-kekulu').stock
    assert.equal(inventoryAfter, inventoryBefore)
  } finally {
    await new Promise((resolve, reject) => {
      unconfiguredServer.close((error) => error ? reject(error) : resolve())
    })
  }
})

test('rejects an order when database inventory is insufficient', async () => {
  const response = await fetch(`${baseUrl}/api/orders`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      paymentMethod: 'ONEPAY',
      customer: { name: 'Test Customer', phone: '+94771234567', address: 'Colombo' },
      items: [{ productId: 'kurulu-thuda', quantity: 31 }],
    }),
  })
  assert.equal(response.status, 409)
  const result = await response.json()
  assert.match(result.error, /insufficient stock/)
})

test('stores contact messages, notifies by email, and exposes messages to the admin feed', async () => {
  const contact = {
    name: 'Customer Name',
    email: 'customer@example.com',
    phone: '+94771234567',
    message: 'Please tell me about your rice.',
  }
  const response = await fetch(`${baseUrl}/api/contact`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(contact),
  })
  assert.equal(response.status, 201)
  const result = await response.json()
  assert.equal(result.emailSent, true)
  assert.deepEqual(notifiedContact, contact)

  const messagesResponse = await fetch(`${baseUrl}/api/admin/messages`)
  const messages = await messagesResponse.json()
  assert.ok(messages.messages.some((message) => (
    message.name === contact.name
    && message.email === contact.email
    && message.message === contact.message
    && message.status === 'unread'
  )))
})

test('rejects malformed contact email addresses', async () => {
  const response = await fetch(`${baseUrl}/api/contact`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Customer', email: 'not-an-email', message: 'Hello' }),
  })
  assert.equal(response.status, 400)
  assert.deepEqual(await response.json(), { error: 'Please provide a valid email address.' })
})

test('keeps contact messages in the admin inbox when email delivery is unavailable', async () => {
  failContactNotification = true
  try {
    const response = await fetch(`${baseUrl}/api/contact`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Email unavailable customer',
        email: 'customer@example.com',
        message: 'Please call me back.',
      }),
    })
    assert.equal(response.status, 201)
    assert.equal((await response.json()).emailSent, false)

    const messagesResponse = await fetch(`${baseUrl}/api/admin/messages`)
    const messages = await messagesResponse.json()
    assert.ok(messages.messages.some((message) => message.name === 'Email unavailable customer'))
  } finally {
    failContactNotification = false
  }
})

test('edits product name, details, price, and stock in the inventory', async () => {
  const createResponse = await fetch(`${baseUrl}/api/admin/products`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Editable rice', detail: '1kg bag', price: 600, stock: 12 }),
  })
  assert.equal(createResponse.status, 201)
  const created = await createResponse.json()

  const editResponse = await fetch(`${baseUrl}/api/admin/products/${encodeURIComponent(created.id)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Updated rice', detail: '2kg family bag', price: 1250, stock: 8 }),
  })
  assert.equal(editResponse.status, 200)
  assert.deepEqual(await editResponse.json(), {
    id: created.id,
    name: 'Updated rice',
    detail: '2kg family bag',
    image: '/images/rice-basmathi.webp',
    stock: 8,
    price: 1250,
  })

  const inventoryResponse = await fetch(`${baseUrl}/api/admin/products`)
  const inventory = await inventoryResponse.json()
  assert.ok(inventory.products.some((product) => (
    product.id === created.id
    && product.name === 'Updated rice'
    && product.detail === '2kg family bag'
    && product.price === 1250
    && product.stock === 8
  )))
})

test('uses the edited inventory price when calculating an order quote', async () => {
  const editResponse = await fetch(`${baseUrl}/api/admin/products/lanka-basmathi-kekulu`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ price: 2200 }),
  })
  assert.equal(editResponse.status, 200)

  const quoteResponse = await fetch(`${baseUrl}/api/orders/quote`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ items: [{ productId: 'lanka-basmathi-kekulu', quantity: 1 }] }),
  })
  assert.equal(quoteResponse.status, 200)
  const quote = await quoteResponse.json()
  assert.equal(quote.subtotal, 2200)
  assert.equal(quote.total, 4100)
})

test('stores uploaded WebP product images and serves them back to the storefront', async () => {
  const uploadDirectory = await mkdtemp(path.join(os.tmpdir(), 'ekamuthu-product-images-'))
  const uploadApp = createApp({
    googleClientId: 'test-client-id',
    sessionSecret: 'c'.repeat(48),
    productUploadDirectory: uploadDirectory,
  })
  const uploadServer = uploadApp.listen(0, '127.0.0.1')
  await new Promise((resolve) => uploadServer.once('listening', resolve))
  const uploadBaseUrl = `http://127.0.0.1:${uploadServer.address().port}`

  try {
    const invalidResponse = await fetch(`${uploadBaseUrl}/api/admin/product-images`, {
      method: 'POST',
      headers: { 'Content-Type': 'image/webp' },
      body: Buffer.from('not a WebP image'),
    })
    assert.equal(invalidResponse.status, 400)

    const webpImage = Buffer.alloc(16)
    webpImage.write('RIFF', 0, 'ascii')
    webpImage.writeUInt32LE(webpImage.length - 8, 4)
    webpImage.write('WEBP', 8, 'ascii')
    webpImage.write('VP8 ', 12, 'ascii')
    const uploadResponse = await fetch(`${uploadBaseUrl}/api/admin/product-images`, {
      method: 'POST',
      headers: { 'Content-Type': 'image/webp' },
      body: webpImage,
    })
    assert.equal(uploadResponse.status, 201)
    const { image } = await uploadResponse.json()
    assert.match(image, /^\/api\/uploads\/products\/[a-f0-9]{32}\.webp$/)

    const filename = path.basename(image)
    assert.deepEqual(await readFile(path.join(uploadDirectory, filename)), webpImage)
    const servedResponse = await fetch(`${uploadBaseUrl}${image}`)
    assert.equal(servedResponse.status, 200)
    assert.match(servedResponse.headers.get('content-type'), /image\/webp/)
    assert.deepEqual(Buffer.from(await servedResponse.arrayBuffer()), webpImage)

    const productImageResponse = await fetch(`${uploadBaseUrl}/api/admin/products/lanka-basmathi-kekulu`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ image }),
    })
    assert.equal(productImageResponse.status, 200)
    const catalogResponse = await fetch(`${uploadBaseUrl}/api/products/lanka-basmathi-kekulu`)
    const catalog = await catalogResponse.json()
    assert.equal(catalog.product.image, image)
  } finally {
    await new Promise((resolve, reject) => {
      uploadServer.close((error) => error ? reject(error) : resolve())
    })
    await rm(uploadDirectory, { recursive: true, force: true })
  }
})
