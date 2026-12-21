import crypto from 'node:crypto'
import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import express from 'express'
import { rateLimit } from 'express-rate-limit'
import { DatabaseSync } from 'node:sqlite'

import { calculatePackingFee, findProduct, products } from './catalog.js'

const DELIVERY_RATE_PER_KG = 380
const productImageUploadLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Too many image uploads. Please try again later.' },
})

function initialiseDatabase(database) {
  database.exec(`
    CREATE TABLE IF NOT EXISTS orders (
      id TEXT PRIMARY KEY,
      customer_name TEXT NOT NULL,
      phone TEXT NOT NULL,
      email TEXT,
      address TEXT NOT NULL,
      payment_method TEXT NOT NULL,
      subtotal INTEGER NOT NULL,
      packing_fee INTEGER NOT NULL,
      delivery_fee INTEGER NOT NULL,
      total INTEGER NOT NULL,
      status TEXT NOT NULL,
      onepay_transaction_id TEXT,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS order_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id TEXT NOT NULL,
      product_id TEXT NOT NULL,
      product_name TEXT NOT NULL,
      quantity INTEGER NOT NULL,
      unit_price INTEGER NOT NULL,
      line_total INTEGER NOT NULL,
      FOREIGN KEY(order_id) REFERENCES orders(id)
    );
    CREATE TABLE IF NOT EXISTS customer_profiles (
      user_id TEXT PRIMARY KEY,
      display_name TEXT NOT NULL,
      phone TEXT NOT NULL DEFAULT '',
      avatar BLOB,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS inventory (
      id TEXT PRIMARY KEY,
      sku TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      detail TEXT NOT NULL,
      price INTEGER NOT NULL,
      stock INTEGER NOT NULL,
      image TEXT,
      status TEXT NOT NULL DEFAULT 'active',
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS categories (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      description TEXT,
      image TEXT,
      status TEXT NOT NULL DEFAULT 'active',
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS outlets (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      location TEXT NOT NULL,
      image TEXT,
      status TEXT NOT NULL DEFAULT 'active',
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS contact_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT,
      phone TEXT,
      message TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'unread',
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS admin_users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      role TEXT NOT NULL DEFAULT 'admin',
      status TEXT NOT NULL DEFAULT 'active',
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS site_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
  `)

  const inventoryCount = database.prepare('SELECT COUNT(*) AS count FROM inventory').get().count
  if (inventoryCount === 0) {
    const insert = database.prepare(`
      INSERT INTO inventory (id, sku, name, detail, price, stock, image, status, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, 'active', ?)
    `)
    for (const [index, product] of products.entries()) {
      insert.run(
        product.id,
        product.sku,
        product.name,
        product.detail,
        product.price,
        [100, 30, 30, 30][index] || 30,
        product.image,
        new Date().toISOString(),
      )
    }
  }

  const categoryCount = database.prepare('SELECT COUNT(*) AS count FROM categories').get().count
  if (categoryCount === 0) {
    const insertCategory = database.prepare(`
      INSERT INTO categories (id, name, description, image, status, updated_at)
      VALUES (?, ?, ?, ?, 'active', ?)
    `)
    const categories = [
      ['lanka-basmathi-kekulu', 'Lanka Basmathi Kekulu', 'Long-grain raw white rice', '/images/rice-basmathi.webp'],
      ['kurulu-thuda', 'Kurulu Thuda', 'Traditional red rice', '/images/rice-kurulu-thuda.webp'],
      ['kalu-hineti', 'Kalu Hineti', 'Traditional red rice', '/images/rice-kalu-hineti.webp'],
      ['suwandel', 'Suwandel', 'Naturally aromatic traditional rice', '/images/rice-suwandel.webp'],
    ]
    for (const [id, name, description, image] of categories) {
      insertCategory.run(id, name, description, image, new Date().toISOString())
    }
  }

  const outletCount = database.prepare('SELECT COUNT(*) AS count FROM outlets').get().count
  if (outletCount === 0) {
    const insertOutlet = database.prepare(`
      INSERT INTO outlets (id, name, location, image, status, updated_at)
      VALUES (?, ?, ?, ?, 'active', ?)
    `)
    insertOutlet.run('alukorala-kegalle', 'Alukorala', 'Kegalle', '/images/Athukorala Logo Kegalle.png', new Date().toISOString())
    insertOutlet.run('odera-mawanella', 'ODERA', 'Mawanella', '/images/ODETA LOGO MAWANELLA.png', new Date().toISOString())
  }

  const adminCount = database.prepare('SELECT COUNT(*) AS count FROM admin_users').get().count
  if (adminCount === 0) {
    database.prepare(`
      INSERT INTO admin_users (id, name, email, role, status, created_at)
      VALUES (?, ?, ?, 'owner', 'active', ?)
    `).run('admin-ekamuthu', 'Ekamuthu Admin', 'admin@ekamuthustore.lk', new Date().toISOString())
  }

  const maintenanceSetting = database.prepare('SELECT value FROM site_settings WHERE key = ?').get('maintenance_mode')
  if (!maintenanceSetting) {
    database.prepare(`
      INSERT INTO site_settings (key, value, updated_at)
      VALUES ('maintenance_mode', 'false', ?)
    `).run(new Date().toISOString())
  }
  const modeSetting = database.prepare('SELECT value FROM site_settings WHERE key = ?').get('site_mode')
  if (!modeSetting) {
    database.prepare(`
      INSERT INTO site_settings (key, value, updated_at)
      VALUES ('site_mode', 'live', ?)
    `).run(new Date().toISOString())
  }
}

function validateItems(items, database) {
  if (!Array.isArray(items) || items.length === 0) return { error: 'At least one product is required.' }

  let subtotal = 0
  let packingFee = 0
  let weight = 0
  const validated = []

  for (const item of items) {
    if (!item || typeof item.productId !== 'string') return { error: 'A valid productId is required.' }
    const catalogProduct = findProduct(item.productId)
    const inventoryProduct = database.prepare(`
      SELECT name, detail, price, status
      FROM inventory
      WHERE id = ?
    `).get(item.productId)
    if (!catalogProduct || !inventoryProduct || inventoryProduct.status !== 'active') {
      return { error: 'One or more products are invalid.' }
    }
    const product = {
      ...catalogProduct,
      name: inventoryProduct.name,
      detail: inventoryProduct.detail,
      price: inventoryProduct.price,
    }
    const quantity = Number(item.quantity)
    if (!Number.isInteger(quantity) || quantity < product.minimumQuantity) {
      return { error: `${product.name} requires a minimum quantity of ${product.minimumQuantity} ${product.quantityUnit}${quantity === 1 ? '' : 's'}.` }
    }
    const lineTotal = product.price * quantity
    const linePacking = calculatePackingFee(product, quantity)
    subtotal += lineTotal
    packingFee += linePacking
    weight += product.weightKg * quantity
    validated.push({ product, quantity, unitPrice: product.price, lineTotal })
  }

  const deliveryFee = Math.ceil(weight) * DELIVERY_RATE_PER_KG
  return { subtotal, packingFee, deliveryFee, total: subtotal + packingFee + deliveryFee, weight, items: validated }
}

function isValidProductImage(image) {
  if (typeof image !== 'string') return false
  return (
    (image.startsWith('/images/') && !image.includes('..'))
    || /^\/api\/uploads\/products\/[a-f0-9]{32}\.webp$/.test(image)
  )
}

export function mountCommerceRoutes(app, {
  databasePath = ':memory:',
  productUploadDirectory,
  onePay,
  requestOnePayCheckout = (body, headers) => fetch('https://api.onepay.lk/v3/checkout/link/', {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  }),
  authenticateSession = async () => null,
  sendContactEmail = async (contact) => {
    const apiKey = process.env.RESEND_API_KEY?.trim()
    const from = process.env.CONTACT_FROM_EMAIL?.trim()
    const to = process.env.CONTACT_EMAIL?.trim() || 'info@ekamuthustore.lk'
    if (!apiKey || !from) {
      return { sent: false, error: 'Email delivery is not configured.' }
    }

    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from,
        to: [to],
        reply_to: contact.email || undefined,
        subject: `Website contact message from ${contact.name}`,
        text: [
          `Name: ${contact.name}`,
          `Email: ${contact.email || 'Not provided'}`,
          `Phone: ${contact.phone || 'Not provided'}`,
          '',
          contact.message,
        ].join('\n'),
      }),
    })
    if (!response.ok) {
      throw new Error(`Email provider returned HTTP ${response.status}.`)
    }
    return { sent: true }
  },
} = {}) {
  const database = new DatabaseSync(databasePath)
  initialiseDatabase(database)
  const realtimeClients = new Set()

  const broadcastRealtimeUpdate = (type = 'update') => {
    const payload = `data: ${JSON.stringify({ type, timestamp: new Date().toISOString() })}\n\n`
    for (const client of realtimeClients) client.write(payload)
  }

  app.get('/api/realtime', (request, response) => {
    response.setHeader('Content-Type', 'text/event-stream')
    response.setHeader('Cache-Control', 'no-cache')
    response.setHeader('Connection', 'keep-alive')
    response.setHeader('X-Accel-Buffering', 'no')
    response.flushHeaders()
    realtimeClients.add(response)
    response.write(`data: ${JSON.stringify({ type: 'connected', timestamp: new Date().toISOString() })}\n\n`)
    const keepAlive = setInterval(() => {
      if (!response.writableEnded) response.write(': keepalive\n\n')
    }, 15000)
    request.on('close', () => {
      clearInterval(keepAlive)
      realtimeClients.delete(response)
    })
  })

  app.get('/api/site/status', (_request, response) => {
    const maintenance = database.prepare('SELECT value FROM site_settings WHERE key = ?').get('maintenance_mode')
    const mode = database.prepare('SELECT value FROM site_settings WHERE key = ?').get('site_mode')
    const siteMode = ['live', 'maintenance', 'coming-soon'].includes(mode?.value) ? mode.value : 'live'
    response.json({ maintenance: maintenance?.value === 'true' || siteMode !== 'live', mode: siteMode })
  })

  app.patch('/api/admin/site-maintenance', (request, response) => {
    const mode = request.body?.mode
    if (typeof request.body?.enabled !== 'boolean' && !['live', 'maintenance', 'coming-soon'].includes(mode)) {
      return response.status(400).json({ error: 'A valid site mode or enabled flag is required.' })
    }
    const nextMode = ['live', 'maintenance', 'coming-soon'].includes(mode)
      ? mode
      : (request.body.enabled ? 'maintenance' : 'live')
    const maintenanceEnabled = nextMode !== 'live'
    const now = new Date().toISOString()
    database.prepare(`
      INSERT INTO site_settings (key, value, updated_at)
      VALUES ('maintenance_mode', ?, ?)
      ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at
    `).run(maintenanceEnabled ? 'true' : 'false', now)
    database.prepare(`
      INSERT INTO site_settings (key, value, updated_at)
      VALUES ('site_mode', ?, ?)
      ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at
    `).run(nextMode, now)
    broadcastRealtimeUpdate('maintenance')
    return response.json({ maintenance: maintenanceEnabled, mode: nextMode })
  })

  app.get('/api/products', (_request, response) => {
    const inventory = database.prepare(`
      SELECT id, sku, name, detail, price, stock, image, status
      FROM inventory
      WHERE status = 'active'
      ORDER BY updated_at DESC
    `).all()
    const liveProducts = inventory.map((item) => {
      const catalogProduct = findProduct(item.id)
      return {
        ...catalogProduct,
        id: item.id,
        sku: item.sku,
        name: item.name,
        detail: item.detail,
        price: item.price,
        stock: item.stock,
        image: item.image || catalogProduct?.image,
      }
    })
    response.json({ products: liveProducts })
  })

  app.get('/api/products/:id', (request, response) => {
    const catalogProduct = findProduct(request.params.id)
    if (!catalogProduct) return response.status(404).json({ error: 'Product not found.' })
    const inventoryProduct = database.prepare(`
      SELECT id, sku, name, detail, price, stock, image, status
      FROM inventory
      WHERE id = ?
    `).get(request.params.id)
    if (!inventoryProduct || inventoryProduct.status !== 'active') {
      return response.status(404).json({ error: 'Product not found.' })
    }
    return response.json({
      product: {
        ...catalogProduct,
        name: inventoryProduct.name,
        detail: inventoryProduct.detail,
        price: inventoryProduct.price,
        stock: inventoryProduct.stock,
        image: inventoryProduct.image || catalogProduct.image,
      },
    })
  })

  app.get('/api/admin/summary', (_request, response) => {
    const sales = database.prepare(`
      SELECT COALESCE(SUM(total), 0) AS value
      FROM orders
      WHERE status NOT IN ('awaiting_payment', 'cancelled')
    `).get().value
    const orderCount = database.prepare('SELECT COUNT(*) AS count FROM orders').get().count
    const pendingCount = database.prepare(`
      SELECT COUNT(*) AS count
      FROM orders
      WHERE status IN ('pending', 'processing', 'awaiting_payment')
    `).get().count
    const productCount = database.prepare('SELECT COUNT(*) AS count FROM inventory').get().count
    const lowStockCount = database.prepare('SELECT COUNT(*) AS count FROM inventory WHERE stock < 15').get().count

    return response.json({
      totalSales: sales,
      orderCount,
      productCount,
      pendingCount,
      lowStockCount,
    })
  })

  app.get('/api/admin/orders', (_request, response) => {
    const rows = database.prepare(`
      SELECT
        o.id,
        o.customer_name,
        o.phone,
        o.email,
        o.address,
        o.payment_method,
        o.total,
        o.status,
        o.created_at,
        COUNT(oi.id) AS item_count
      FROM orders o
      LEFT JOIN order_items oi ON oi.order_id = o.id
      GROUP BY o.id
      ORDER BY o.created_at DESC
      LIMIT 100
    `).all()
    return response.json({ orders: rows })
  })

  app.get('/api/admin/products', (_request, response) => {
    const rows = database.prepare(`
      SELECT id, sku, name, detail, price, stock, image, status, updated_at
      FROM inventory
      ORDER BY updated_at DESC
    `).all()
    return response.json({ products: rows })
  })

  app.get('/api/admin/categories', (_request, response) => {
    const rows = database.prepare(`
      SELECT id, name, description, image, status, updated_at
      FROM categories
      ORDER BY name
    `).all()
    return response.json({ categories: rows })
  })

  app.get('/api/admin/outlets', (_request, response) => {
    const rows = database.prepare(`
      SELECT id, name, location, image, status, updated_at
      FROM outlets
      ORDER BY name
    `).all()
    return response.json({ outlets: rows })
  })

  app.get('/api/admin/messages', (_request, response) => {
    const rows = database.prepare(`
      SELECT id, name, email, phone, message, status, created_at
      FROM contact_messages
      ORDER BY created_at DESC
      LIMIT 200
    `).all()
    return response.json({ messages: rows })
  })

  app.get('/api/admin/users', (_request, response) => {
    const rows = database.prepare(`
      SELECT DISTINCT
        '' AS id,
        customer_name AS name,
        email,
        'customer' AS role,
        'active' AS status,
        created_at
      FROM orders
      WHERE email IS NOT NULL AND TRIM(email) != ''
      ORDER BY created_at DESC
      LIMIT 200
    `).all()
    return response.json({ users: rows })
  })

  app.get('/api/admin/admins', (_request, response) => {
    const rows = database.prepare(`
      SELECT id, name, email, role, status, created_at
      FROM admin_users
      ORDER BY created_at DESC
    `).all()
    return response.json({ admins: rows })
  })

  app.post('/api/contact', async (request, response) => {
    const name = typeof request.body?.name === 'string' ? request.body.name.trim() : ''
    const email = typeof request.body?.email === 'string' ? request.body.email.trim() : ''
    const phone = typeof request.body?.phone === 'string' ? request.body.phone.trim() : ''
    const message = typeof request.body?.message === 'string' ? request.body.message.trim() : ''
    if (!name || !message) return response.status(400).json({ error: 'Name and message are required.' })
    if (name.length > 100 || email.length > 254 || phone.length > 32 || message.length > 5000) {
      return response.status(400).json({ error: 'Please keep contact details and message within the allowed length.' })
    }
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return response.status(400).json({ error: 'Please provide a valid email address.' })
    }
    const result = database.prepare(`
      INSERT INTO contact_messages (name, email, phone, message, status, created_at)
      VALUES (?, ?, ?, ?, 'unread', ?)
    `).run(name, email, phone, message, new Date().toISOString())
    broadcastRealtimeUpdate('messages')
    let emailResult
    try {
      emailResult = await sendContactEmail({ name, email, phone, message })
    } catch (error) {
      console.error('Contact email notification failed:', error instanceof Error ? error.message : 'Unknown email error')
      emailResult = { sent: false, error: 'Email notification could not be sent.' }
    }
    return response.status(201).json({
      id: result.lastInsertRowid,
      emailSent: emailResult === true || emailResult?.sent === true,
      ...(emailResult?.error ? { emailError: emailResult.error } : {}),
    })
  })

  app.patch('/api/admin/messages/:id/status', (request, response) => {
    const status = request.body?.status
    if (!['read', 'resolved', 'unread'].includes(status)) {
      return response.status(400).json({ error: 'A valid message status is required.' })
    }
    const result = database.prepare('UPDATE contact_messages SET status = ? WHERE id = ?').run(status, request.params.id)
    if (result.changes === 0) return response.status(404).json({ error: 'Message not found.' })
    broadcastRealtimeUpdate('messages')
    return response.json({ id: request.params.id, status })
  })

  app.patch('/api/admin/orders/:id/status', (request, response) => {
    const allowed = new Set(['pending', 'processing', 'shipped', 'delivered', 'cancelled'])
    const status = request.body?.status
    if (!allowed.has(status)) return response.status(400).json({ error: 'A valid order status is required.' })
    const result = database.prepare('UPDATE orders SET status = ? WHERE id = ?').run(status, request.params.id)
    if (result.changes === 0) return response.status(404).json({ error: 'Order not found.' })
    broadcastRealtimeUpdate('orders')
    return response.json({ id: request.params.id, status })
  })

  app.post('/api/admin/product-images', productImageUploadLimiter, express.raw({ type: 'image/webp', limit: '8mb' }), async (request, response) => {
    const image = request.body
    if (
      !Buffer.isBuffer(image)
      || image.length < 12
      || image.toString('ascii', 0, 4) !== 'RIFF'
      || image.readUInt32LE(4) !== image.length - 8
      || image.toString('ascii', 8, 12) !== 'WEBP'
    ) {
      return response.status(400).json({ error: 'Upload a valid WebP image.' })
    }

    const filename = `${crypto.randomBytes(16).toString('hex')}.webp`
    await mkdir(productUploadDirectory, { recursive: true })
    await writeFile(path.join(productUploadDirectory, filename), image, { flag: 'wx' })
    return response.status(201).json({ image: `/api/uploads/products/${filename}` })
  })

  app.post('/api/admin/products', (request, response) => {
    const name = typeof request.body?.name === 'string' ? request.body.name.trim() : ''
    const detail = typeof request.body?.detail === 'string' ? request.body.detail.trim() : 'New rice product'
    const image = typeof request.body?.image === 'string' ? request.body.image : '/images/rice-basmathi.webp'
    const price = Number(request.body?.price)
    const stock = Number(request.body?.stock)
    if (!name) return response.status(400).json({ error: 'A product name is required.' })
    if (name.length > 160 || !detail || detail.length > 300) return response.status(400).json({ error: 'Enter a valid product name and details.' })
    if (!isValidProductImage(image)) return response.status(400).json({ error: 'Choose a valid product image.' })
    if (!Number.isInteger(price) || price < 1) return response.status(400).json({ error: 'A valid price is required.' })
    if (!Number.isInteger(stock) || stock < 0) return response.status(400).json({ error: 'A valid stock quantity is required.' })
    const id = `ek-${crypto.randomBytes(5).toString('hex').toUpperCase()}`
    const sku = `EK-${crypto.randomBytes(3).toString('hex').toUpperCase()}`
    database.prepare(`
      INSERT INTO inventory (id, sku, name, detail, price, stock, image, status, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, 'active', ?)
    `).run(id, sku, name, detail, price, stock, image, new Date().toISOString())
    broadcastRealtimeUpdate('inventory')
    return response.status(201).json({ id, sku, name, detail, price, stock })
  })

  app.patch('/api/admin/products/:id', (request, response) => {
    const existing = database.prepare('SELECT name, detail, price, stock, image FROM inventory WHERE id = ?').get(request.params.id)
    if (!existing) return response.status(404).json({ error: 'Product not found.' })
    const name = typeof request.body?.name === 'string' ? request.body.name.trim() : existing.name
    const detail = typeof request.body?.detail === 'string' ? request.body.detail.trim() : existing.detail
    const image = typeof request.body?.image === 'string' ? request.body.image : existing.image
    const stock = request.body?.stock === undefined ? existing.stock : Number(request.body.stock)
    const price = request.body?.price === undefined ? existing.price : Number(request.body.price)
    if (!name || name.length > 160) return response.status(400).json({ error: 'Enter a valid product name.' })
    if (!detail || detail.length > 300) return response.status(400).json({ error: 'Enter valid product details.' })
    if (!isValidProductImage(image)) return response.status(400).json({ error: 'Choose a valid product image.' })
    if (!Number.isInteger(stock) || stock < 0) return response.status(400).json({ error: 'A valid stock quantity is required.' })
    if (!Number.isInteger(price) || price < 1) return response.status(400).json({ error: 'A valid price is required.' })
    const result = database.prepare(`
      UPDATE inventory
      SET name = ?, detail = ?, image = ?, stock = ?, price = ?, updated_at = ?
      WHERE id = ?
    `).run(name, detail, image, stock, price, new Date().toISOString(), request.params.id)
    broadcastRealtimeUpdate('inventory')
    return response.json({ id: request.params.id, name, detail, image, stock, price })
  })

  const getCustomerProfile = (user) => {
    const profile = database.prepare(`
      SELECT display_name, phone, avatar, updated_at
      FROM customer_profiles
      WHERE user_id = ?
    `).get(user.id)
    return {
      name: profile?.display_name || user.name || user.email.split('@')[0],
      email: user.email,
      phone: profile?.phone || '',
      photoUrl: profile?.avatar ? `/api/account/profile/photo?v=${encodeURIComponent(profile.updated_at)}` : null,
    }
  }

  app.get('/api/account/profile', async (request, response) => {
    const user = await authenticateSession(request)
    if (!user) return response.status(401).json({ error: 'Sign in to manage your profile.' })
    return response.json({ profile: getCustomerProfile(user) })
  })

  app.put('/api/account/profile', async (request, response) => {
    const user = await authenticateSession(request)
    if (!user) return response.status(401).json({ error: 'Sign in to manage your profile.' })

    const name = typeof request.body?.name === 'string' ? request.body.name.trim() : ''
    const phone = typeof request.body?.phone === 'string' ? request.body.phone.trim() : ''
    if (name.length < 2 || name.length > 100) {
      return response.status(400).json({ error: 'Name must be between 2 and 100 characters.' })
    }
    if (phone.length > 32 || (phone && !/^[+()\d.\-\s]+$/.test(phone))) {
      return response.status(400).json({ error: 'Enter a valid phone number.' })
    }

    database.prepare(`
      INSERT INTO customer_profiles (user_id, display_name, phone, updated_at)
      VALUES (?, ?, ?, ?)
      ON CONFLICT(user_id) DO UPDATE SET
        display_name = excluded.display_name,
        phone = excluded.phone,
        updated_at = excluded.updated_at
    `).run(user.id, name, phone, new Date().toISOString())
    return response.json({ profile: getCustomerProfile(user) })
  })

  app.get('/api/account/profile/photo', async (request, response) => {
    const user = await authenticateSession(request)
    if (!user) return response.status(401).json({ error: 'Sign in to view your profile photo.' })
    const profile = database.prepare('SELECT avatar FROM customer_profiles WHERE user_id = ?').get(user.id)
    if (!profile?.avatar) return response.status(404).json({ error: 'Profile photo not found.' })
    response.set('Cache-Control', 'private, no-store')
    return response.type('image/webp').send(Buffer.from(profile.avatar))
  })

  app.put('/api/account/profile/photo', express.raw({ type: 'image/webp', limit: '2mb' }), async (request, response) => {
    const user = await authenticateSession(request)
    if (!user) return response.status(401).json({ error: 'Sign in to update your profile photo.' })
    const avatar = request.body
    if (
      !Buffer.isBuffer(avatar)
      || avatar.length < 12
      || avatar.toString('ascii', 0, 4) !== 'RIFF'
      || avatar.toString('ascii', 8, 12) !== 'WEBP'
    ) {
      return response.status(400).json({ error: 'Upload a valid WebP profile photo.' })
    }

    database.prepare(`
      INSERT INTO customer_profiles (user_id, display_name, phone, avatar, updated_at)
      VALUES (?, ?, '', ?, ?)
      ON CONFLICT(user_id) DO UPDATE SET
        avatar = excluded.avatar,
        updated_at = excluded.updated_at
    `).run(user.id, user.name || user.email.split('@')[0], avatar, new Date().toISOString())
    return response.json({ profile: getCustomerProfile(user) })
  })

  app.delete('/api/account/profile/photo', async (request, response) => {
    const user = await authenticateSession(request)
    if (!user) return response.status(401).json({ error: 'Sign in to update your profile photo.' })
    database.prepare('UPDATE customer_profiles SET avatar = NULL, updated_at = ? WHERE user_id = ?')
      .run(new Date().toISOString(), user.id)
    return response.json({ profile: getCustomerProfile(user) })
  })

  app.get('/api/account/orders', async (request, response) => {
    const user = await authenticateSession(request)
    if (!user) return response.status(401).json({ error: 'Sign in to view your orders.' })
    if (!user.emailVerified) {
      return response.status(403).json({ error: 'A verified email address is required to view order history.' })
    }

    const orders = database.prepare(`
      SELECT id, payment_method, total, status, created_at
      FROM orders
      WHERE lower(trim(email)) = lower(?)
      ORDER BY created_at DESC
      LIMIT 10
    `).all(user.email)
    const orderItems = database.prepare(`
      SELECT product_id, product_name, quantity
      FROM order_items
      WHERE order_id = ?
      ORDER BY id
    `)
    return response.json({
      orders: orders.map((order) => ({
        ...order,
        items: orderItems.all(order.id),
      })),
    })
  })

  app.post('/api/orders/quote', (request, response) => {
    const quote = validateItems(request.body?.items, database)
    if (quote.error) return response.status(400).json({ error: quote.error })
    return response.json({
      subtotal: quote.subtotal,
      packingFee: quote.packingFee,
      deliveryFee: quote.deliveryFee,
      total: quote.total,
      weightKg: quote.weight,
    })
  })

  app.post('/api/orders', async (request, response) => {
    const body = request.body || {}
    const paymentMethod = body.paymentMethod
    if (paymentMethod !== 'ONEPAY') return response.status(400).json({ error: 'Only OnePay online payment is supported.' })

    const customer = body.customer || {}
    const name = typeof customer.name === 'string' ? customer.name.trim() : ''
    const phone = typeof customer.phone === 'string' ? customer.phone.trim() : ''
    const email = typeof customer.email === 'string' ? customer.email.trim() : ''
    const address = typeof customer.address === 'string' ? customer.address.trim() : ''
    if (!name || !phone || !address) return response.status(400).json({ error: 'Name, phone and address are required.' })

    const quote = validateItems(body.items, database)
    if (quote.error) return response.status(400).json({ error: quote.error })
    for (const item of quote.items) {
      const inventoryItem = database.prepare('SELECT stock FROM inventory WHERE id = ?').get(item.product.id)
      if (!inventoryItem || inventoryItem.stock < item.quantity) {
        return response.status(409).json({ error: `${item.product.name} has insufficient stock.` })
      }
    }

    const credentials = onePay || {}
    const redirectUrl = credentials.redirectUrl
    if (!credentials.appId || !credentials.hashSalt || !redirectUrl) {
      return response.status(503).json({ error: 'OnePay checkout is not configured.' })
    }

    const id = `EK-${crypto.randomBytes(5).toString('hex').toUpperCase()}`
    const insertOrder = database.prepare(`
      INSERT INTO orders (id, customer_name, phone, email, address, payment_method, subtotal, packing_fee, delivery_fee, total, status, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `)
    const insertItem = database.prepare(`
      INSERT INTO order_items (order_id, product_id, product_name, quantity, unit_price, line_total)
      VALUES (?, ?, ?, ?, ?, ?)
    `)
    database.exec('BEGIN')
    try {
      insertOrder.run(id, name, phone, email, address, paymentMethod, quote.subtotal, quote.packingFee, quote.deliveryFee, quote.total, 'awaiting_payment', new Date().toISOString())
      for (const item of quote.items) {
        insertItem.run(id, item.product.id, item.product.name, item.quantity, item.unitPrice, item.lineTotal)
        database.prepare(`
          UPDATE inventory
          SET stock = MAX(0, stock - ?), updated_at = ?
          WHERE id = ?
        `).run(item.quantity, new Date().toISOString(), item.product.id)
      }
      database.exec('COMMIT')
    } catch (error) {
      database.exec('ROLLBACK')
      throw error
    }
    broadcastRealtimeUpdate('orders')

    const amount = quote.total.toFixed(2)
    const hash = crypto.createHash('sha256').update(`${credentials.appId}LKR${amount}${credentials.hashSalt}`).digest('hex')
    const nameParts = name.split(/\s+/)
    const requestBody = {
      app_id: credentials.appId,
      amount,
      currency: 'LKR',
      hash,
      reference: id,
      customer_first_name: nameParts.shift() || name,
      customer_last_name: nameParts.join(' ') || name,
      customer_phone_number: phone,
      customer_email: email,
      transaction_redirect_url: redirectUrl,
      additionalData: id,
    }
    const headers = { 'Content-Type': 'application/json' }
    if (credentials.apiToken) headers.Authorization = `Bearer ${credentials.apiToken}`
    try {
      const checkoutResponse = await requestOnePayCheckout(requestBody, headers)
      const checkout = await checkoutResponse.json()
      if (!checkoutResponse.ok || !checkout.redirect_url) {
        return response.status(502).json({ error: checkout.message || 'Could not start OnePay checkout.' })
      }
      database.prepare('UPDATE orders SET onepay_transaction_id = ? WHERE id = ?').run(checkout.ipg_transaction_id || null, id)
      return response.status(201).json({
        order: { id, status: 'awaiting_payment', paymentMethod, total: quote.total },
        redirectUrl: checkout.redirect_url,
      })
    } catch {
      return response.status(502).json({ error: 'Could not connect to OnePay.' })
    }
  })

  app.post('/api/payments/onepay/status', async (request, response) => {
    const credentials = onePay || {}
    if (!credentials.appId) return response.status(503).json({ error: 'OnePay is not configured.' })
    const transactionId = request.body?.transactionId
    if (!transactionId) return response.status(400).json({ error: 'OnePay transaction ID is required.' })
    const result = await fetch('https://api.onepay.lk/v3/transaction/status/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ app_id: credentials.appId, onepay_transaction_id: transactionId }),
    })
    const data = await result.json()
    if (!result.ok) return response.status(502).json({ error: data?.message || 'Could not verify OnePay payment.' })
    return response.json(data)
  })

  return database
}
