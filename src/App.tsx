import { useCallback, useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react'

type AuthUser = {
  id: string
  name: string
  email: string
  isAdmin?: boolean
  emailVerified?: boolean
}

type GoogleCredentialResponse = {
  credential: string
}

let googleIdentityScriptPromise: Promise<void> | null = null

function loadGoogleIdentityServices() {
  if (window.google?.accounts.id) {
    return Promise.resolve()
  }
  if (googleIdentityScriptPromise) {
    return googleIdentityScriptPromise
  }

  googleIdentityScriptPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.src = 'https://accounts.google.com/gsi/client'
    script.async = true
    script.defer = true
    script.onload = () => resolve()
    script.onerror = () => reject(new Error('Could not load Google Identity Services. Check your internet connection.'))
    document.head.append(script)
  })

  return googleIdentityScriptPromise
}

async function convertProductImageToWebp(file: File): Promise<Blob> {
  const image = await createImageBitmap(file)
  try {
    const maxDimension = 1800
    const scale = Math.min(1, maxDimension / Math.max(image.width, image.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(image.width * scale))
    canvas.height = Math.max(1, Math.round(image.height * scale))
    const context = canvas.getContext('2d')
    if (!context) throw new Error('Your browser could not prepare this image.')
    context.drawImage(image, 0, 0, canvas.width, canvas.height)
    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((blob) => {
        if (blob) resolve(blob)
        else reject(new Error('Could not convert this image to WebP.'))
      }, 'image/webp', 0.86)
    })
  } finally {
    image.close()
  }
}

type Product = {
  id: string
  name: string
  detail: string
  price: string
  image: string
  description?: string
  origin?: string
}

const products: Product[] = [
  {
    id: 'lanka-basmathi-kekulu',
    name: 'Ekamuthu Lanka Basmathi Kekulu Rice',
    detail: '5kg · Long-grain raw white rice',
    price: 'Rs. 1,800',
    image: '/images/rice-basmathi.webp',
    description: 'A long-grain Sri Lankan Kekulu rice with a clean aroma and light texture, suitable for everyday meals.',
    origin: 'Sri Lanka',
  },
  {
    id: 'kurulu-thuda',
    name: 'Ekamuthu Traditional Kurulu Thuda Rice',
    detail: '1kg · Min. 3kg · Rs. 150 packing / 3kg',
    price: 'Rs. 520 / kg',
    image: '/images/rice-kurulu-thuda.webp',
    description: 'Traditional Kurulu Thuda rice valued for its natural red grain, rustic flavour and wholesome nutrition.',
    origin: 'Sri Lanka',
  },
  {
    id: 'kalu-hineti',
    name: 'Ekamuthu Traditional Kalu Hineti Rice',
    detail: '1kg · Min. 3kg · Rs. 150 packing / 3kg',
    price: 'Rs. 520 / kg',
    image: '/images/rice-kalu-hineti.webp',
    description: 'Traditional Kalu Hineti rice with an earthy flavour and characteristic dark grain.',
    origin: 'Sri Lanka',
  },
  {
    id: 'suwandel',
    name: 'Ekamuthu Traditional Suwandel Rice',
    detail: '1kg · Min. 3kg · Rs. 150 packing / 3kg',
    price: 'Rs. 590 / kg',
    image: '/images/rice-suwandel.webp',
    description: 'Naturally aromatic Suwandel rice, traditionally enjoyed for its fragrance and soft texture.',
    origin: 'Sri Lanka',
  },
]

const heroSlides = [
  {
    image: '/images/hero-rice-shop.webp',
    alt: 'Traditional rice shop in Sri Lanka',
  },
  {
    image: '/images/journal-traditional-rice.webp',
    alt: 'A bowl of rice prepared with fresh vegetables',
  },
  {
    image: '/images/journal-family-table.webp',
    alt: 'A nourishing meal made with rice and fresh vegetables',
  },
]

function TypewriterText({ text, startAt = 0 }: { text: string; startAt?: number }) {
  return (
    <span className="typewriter-text" aria-hidden="true">
      {Array.from(text).map((character, index) => (
        character === ' '
          ? ' '
          : (
            <span
              className="typewriter-char"
              key={index}
              style={{ animationDelay: `${(startAt + index) * 32}ms` }}
            >
              {character}
            </span>
          )
      ))}
    </span>
  )
}

type AdminProduct = Product & {
  sku: string
  stock: number
  priceAmount: number
}

type AdminSection =
  | 'dashboard'
  | 'products'
  | 'orders'
  | 'categories'
  | 'outlets'
  | 'messages'
  | 'users'
  | 'admins'
  | 'website'

function AdminNavIcon({ section }: { section: AdminSection }) {
  const common = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const }
  if (section === 'dashboard') {
    return <svg viewBox="0 0 24 24" aria-hidden="true" {...common}><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" /></svg>
  }
  if (section === 'products') {
    return <svg viewBox="0 0 24 24" aria-hidden="true" {...common}><path d="M4 7.5 12 3l8 4.5-8 4.5-8-4.5Z" /><path d="m4 12 8 4.5 8-4.5M4 16.5 12 21l8-4.5" /></svg>
  }
  if (section === 'orders') {
    return <svg viewBox="0 0 24 24" aria-hidden="true" {...common}><rect x="5" y="3" width="14" height="18" rx="2" /><path d="M8 8h8M8 12h8M8 16h5" /></svg>
  }
  if (section === 'categories') {
    return <svg viewBox="0 0 24 24" aria-hidden="true" {...common}><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" /></svg>
  }
  if (section === 'outlets') {
    return <svg viewBox="0 0 24 24" aria-hidden="true" {...common}><path d="M12 21s6-5.2 6-11a6 6 0 1 0-12 0c0 5.8 6 11 6 11Z" /><circle cx="12" cy="10" r="2" /></svg>
  }
  if (section === 'messages') {
    return <svg viewBox="0 0 24 24" aria-hidden="true" {...common}><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m4 7 8 6 8-6" /></svg>
  }
  if (section === 'users') {
    return <svg viewBox="0 0 24 24" aria-hidden="true" {...common}><circle cx="9" cy="8" r="3" /><path d="M3.5 19c.7-3.7 2.8-5.5 5.5-5.5s4.8 1.8 5.5 5.5" /><path d="M16 11a3 3 0 1 0 0-6M17 14c2.2.3 3.5 2 4 5" /></svg>
  }
  if (section === 'admins') {
    return <svg viewBox="0 0 24 24" aria-hidden="true" {...common}><path d="M12 3 4.5 6v5.5c0 4.5 3 8.2 7.5 9.5 4.5-1.3 7.5-5 7.5-9.5V6L12 3Z" /><path d="m9.5 12 1.7 1.7 3.8-4" /></svg>
  }
  return <svg viewBox="0 0 24 24" aria-hidden="true" {...common}><circle cx="12" cy="12" r="8" /><circle cx="12" cy="12" r="3" /><path d="M12 4V2M20 12h2M12 20v2M4 12H2" /></svg>
}

type AdminSummary = {
  totalSales: number
  orderCount: number
  productCount: number
  pendingCount: number
  lowStockCount: number
}

type AdminOrder = {
  id: string
  customer_name: string
  payment_method: string
  total: number
  status: string
  created_at: string
  item_count: number
}

type CustomerOrder = {
  id: string
  payment_method: string
  total: number
  status: string
  created_at: string
  items: Array<{ product_id: string; product_name: string; quantity: number }>
}

type CustomerProfile = {
  name: string
  email: string
  phone: string
  photoUrl: string | null
}

type AccountTab = 'profile' | 'addresses' | 'payments' | 'points' | 'orders' | 'returns' | 'cancellations' | 'reviews' | 'danger'

const accountTabGroups: Array<{ heading: string; tabs: Array<{ id: AccountTab; label: string }> }> = [
  {
    heading: 'Manage My Account',
    tabs: [
      { id: 'profile', label: 'My Profile' },
      { id: 'addresses', label: 'Address Book' },
      { id: 'payments', label: 'My Payment Options' },
      { id: 'points', label: 'Points' },
    ],
  },
  {
    heading: 'My Orders',
    tabs: [
      { id: 'orders', label: 'My Orders' },
      { id: 'returns', label: 'My Returns' },
      { id: 'cancellations', label: 'My Cancellations' },
    ],
  },
  { heading: 'My Reviews', tabs: [{ id: 'reviews', label: 'My Reviews' }] },
  { heading: 'Session', tabs: [{ id: 'danger', label: 'Danger Zone' }] },
]
const accountTabLabels: Record<AccountTab, string> = {
  profile: 'My Profile',
  addresses: 'Address Book',
  payments: 'My Payment Options',
  points: 'Points',
  orders: 'My Orders',
  returns: 'My Returns',
  cancellations: 'My Cancellations',
  reviews: 'My Reviews',
  danger: 'Danger Zone',
}

function AccountTabIcon({ tab }: { tab: AccountTab }) {
  if (tab === 'profile') {
    return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><circle cx="12" cy="8" r="3.5" /><path d="M5.5 20c.7-4 3-6 6.5-6s5.8 2 6.5 6" /></svg>
  }
  if (tab === 'addresses') {
    return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M12 21s6-5.2 6-11a6 6 0 1 0-12 0c0 5.8 6 11 6 11Z" /><circle cx="12" cy="10" r="2" /></svg>
  }
  if (tab === 'payments') {
    return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3 9h18M7 15h3" /></svg>
  }
  if (tab === 'points') {
    return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="m12 3 2.2 5.8L20 11l-5.8 2.2L12 19l-2.2-5.8L4 11l5.8-2.2L12 3Z" /></svg>
  }
  if (tab === 'orders') {
    return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M5 8h14l-1 12H6L5 8Z" /><path d="M9 9V6a3 3 0 0 1 6 0v3" /></svg>
  }
  if (tab === 'returns') {
    return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="m9 7-5 5 5 5" /><path d="M4 12h10a5 5 0 0 1 5 5" /></svg>
  }
  if (tab === 'cancellations') {
    return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="m8.5 8.5 7 7m0-7-7 7" /></svg>
  }
  if (tab === 'reviews') {
    return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="m12 3 2.7 5.5 6.1.9-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1-4.4-4.3 6.1-.9L12 3Z" /></svg>
  }
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M12 3 4.5 5v5.5c0 4.7 3 8.8 7.5 10.5 4.5-1.7 7.5-5.8 7.5-10.5V5L12 3Z" /><path d="M12 8v5M12 16.5v.1" /></svg>
}

function AccountOrders({
  orders,
  loading,
  error,
  emailVerified,
  emptyTitle,
  emptyMessage,
  emptyLink = '#shop',
  emptyLinkLabel = 'Explore our rice',
  onSwitchAccount,
}: {
  orders: CustomerOrder[]
  loading: boolean
  error: string
  emailVerified: boolean
  emptyTitle: string
  emptyMessage: string
  emptyLink?: string
  emptyLinkLabel?: string
  onSwitchAccount: () => void
}) {
  if (loading) return <p className="account-orders-message" role="status">Loading your orders…</p>
  if (error) return <p className="account-orders-message account-orders-error" role="alert">{error}</p>
  if (!emailVerified) {
    return (
      <div className="account-orders-empty">
        <span className="account-orders-empty-icon" aria-hidden="true">✦</span>
        <h4>Sign in with a verified email to see your orders</h4>
        <p>Order history is protected and matched to the verified email used at checkout.</p>
        <button type="button" onClick={onSwitchAccount}>Switch account</button>
        <a href="#contact">Need help? Contact us</a>
      </div>
    )
  }
  if (orders.length === 0) {
    return (
      <div className="account-orders-empty">
        <span className="account-orders-empty-icon" aria-hidden="true">🛍</span>
        <h4>{emptyTitle}</h4>
        <p>{emptyMessage}</p>
        <a href={emptyLink}>{emptyLinkLabel}</a>
      </div>
    )
  }
  return (
    <div className="customer-orders-list">
      {orders.map((order) => (
        <article className="customer-order" key={order.id}>
          <div className="customer-order-top">
            <div><span>ORDER</span><strong>#{order.id}</strong></div>
            <span className={`customer-order-status status-${order.status}`}>{order.status.replace(/_/g, ' ')}</span>
          </div>
          <ul>
            {order.items.slice(0, 2).map((item) => (
              <li key={`${order.id}-${item.product_id}`}>{item.product_name} <span>× {item.quantity}</span></li>
            ))}
            {order.items.length > 2 && <li className="customer-order-more">+{order.items.length - 2} more items</li>}
          </ul>
          <div className="customer-order-bottom">
            <time dateTime={order.created_at}>{new Intl.DateTimeFormat('en-LK', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(order.created_at))}</time>
            <strong>Rs. {order.total.toLocaleString('en-LK')}</strong>
          </div>
        </article>
      ))}
    </div>
  )
}

function AdminPanel() {
  const [section, setSection] = useState<AdminSection>('dashboard')
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [mobileAdminMenuOpen, setMobileAdminMenuOpen] = useState(false)
  const [adminSummary, setAdminSummary] = useState<AdminSummary | null>(null)
  const [adminOrders, setAdminOrders] = useState<AdminOrder[]>([])
  const [adminLoading, setAdminLoading] = useState(true)
  const [adminCategories, setAdminCategories] = useState<Array<{ id: string; name: string; description: string; image: string }>>([])
  const [adminOutlets, setAdminOutlets] = useState<Array<{ id: string; name: string; location: string; image: string }>>([])
  const [contactMessages, setContactMessages] = useState<Array<{ id: number; name: string; email: string; phone: string; message: string; status: string; created_at: string }>>([])
  const [storeUsers, setStoreUsers] = useState<Array<{ id: string; name: string; email: string; role: string; status: string }>>([])
  const [storeAdmins, setStoreAdmins] = useState<Array<{ id: string; name: string; email: string; role: string; status: string }>>([])
  const [maintenanceMode, setMaintenanceMode] = useState(false)
  const [siteMode, setSiteMode] = useState<'live' | 'maintenance' | 'coming-soon'>('live')
  const [adminAuthorized, setAdminAuthorized] = useState(false)
  const [adminAuthLoading, setAdminAuthLoading] = useState(true)
  const [adminAuthMessage, setAdminAuthMessage] = useState('')
  const [productList, setProductList] = useState<AdminProduct[]>(
    products.map((product, index) => ({
      ...product,
      sku: ['BASMATHI', 'KURULU-THUDU', 'KALU-HINETI', 'SUWADEL'][index],
      stock: [100, 30, 30, 30][index],
      priceAmount: Number(product.price.replace(/[^\d]/g, '')),
    })),
  )
  const [showProductForm, setShowProductForm] = useState(false)
  const [editingProductId, setEditingProductId] = useState<string | null>(null)
  const [productName, setProductName] = useState('')
  const [productDetail, setProductDetail] = useState('')
  const [productImage, setProductImage] = useState('/images/rice-basmathi.webp')
  const [selectedProductImage, setSelectedProductImage] = useState<File | null>(null)
  const [productImagePreview, setProductImagePreview] = useState('')
  const [productPrice, setProductPrice] = useState('')
  const [productStock, setProductStock] = useState('')
  const [productFormError, setProductFormError] = useState('')
  const [productSaving, setProductSaving] = useState(false)

  useEffect(() => {
    if (!productImagePreview.startsWith('blob:')) return
    return () => URL.revokeObjectURL(productImagePreview)
  }, [productImagePreview])

  useEffect(() => {
    fetch('/api/auth/session')
      .then(async (response) => {
        if (!response.ok) return null
        return await response.json() as { user?: { isAdmin?: boolean } }
      })
      .then((result) => setAdminAuthorized(Boolean(result?.user?.isAdmin)))
      .catch(() => setAdminAuthorized(false))
      .finally(() => setAdminAuthLoading(false))
  }, [])

  useEffect(() => {
    if (!adminAuthorized) return
    let active = true
    const refreshAdmin = async () => {
      try {
        const [summaryResponse, ordersResponse, inventoryResponse, categoriesResponse, outletsResponse, messagesResponse, usersResponse, adminsResponse, maintenanceResponse] = await Promise.all([
          fetch('/api/admin/summary'),
          fetch('/api/admin/orders'),
          fetch('/api/admin/products'),
          fetch('/api/admin/categories'),
          fetch('/api/admin/outlets'),
          fetch('/api/admin/messages'),
          fetch('/api/admin/users'),
          fetch('/api/admin/admins'),
          fetch('/api/site/status'),
        ])
        if (!summaryResponse.ok || !ordersResponse.ok || !inventoryResponse.ok) return
        const [summary, orders, inventory, categories, outlets, messages, users, admins, maintenance] = await Promise.all([
          summaryResponse.json(),
          ordersResponse.json(),
          inventoryResponse.json(),
          categoriesResponse.ok ? categoriesResponse.json() : { categories: [] },
          outletsResponse.ok ? outletsResponse.json() : { outlets: [] },
          messagesResponse.ok ? messagesResponse.json() : { messages: [] },
          usersResponse.ok ? usersResponse.json() : { users: [] },
          adminsResponse.ok ? adminsResponse.json() : { admins: [] },
          maintenanceResponse.ok ? maintenanceResponse.json() : { maintenance: false },
        ])
        if (!active) return
        setAdminSummary(summary as AdminSummary)
        setAdminOrders((orders.orders || []) as AdminOrder[])
        setAdminCategories(categories.categories || [])
        setAdminOutlets(outlets.outlets || [])
        setContactMessages(messages.messages || [])
        setStoreUsers(users.users || [])
        setStoreAdmins(admins.admins || [])
        setMaintenanceMode(Boolean(maintenance.maintenance))
        setSiteMode(maintenance.mode || (maintenance.maintenance ? 'maintenance' : 'live'))
        setProductList((inventory.products || []).map((item: {
          id: string
          sku: string
          name: string
          detail: string
          price: number
          stock: number
          image: string
        }) => ({
          id: item.id,
          name: item.name,
          detail: item.detail,
          price: `Rs. ${item.price.toLocaleString('en-LK')}`,
          priceAmount: item.price,
          image: item.image,
          sku: item.sku,
          stock: item.stock,
        })))
        setAdminLoading(false)
      } catch {
        if (active) setAdminLoading(false)
      }
    }
    void refreshAdmin()
    const intervalId = window.setInterval(() => void refreshAdmin(), 5000)
    const eventSource = new EventSource('/api/realtime')
    eventSource.onmessage = () => void refreshAdmin()
    return () => {
      active = false
      window.clearInterval(intervalId)
      eventSource.close()
    }
  }, [adminAuthorized])

  const openAddProductForm = () => {
    setEditingProductId(null)
    setProductName('')
    setProductDetail('')
    setProductImage('/images/rice-basmathi.webp')
    setSelectedProductImage(null)
    setProductImagePreview('')
    setProductPrice('')
    setProductStock('')
    setProductFormError('')
    setShowProductForm(true)
  }

  const openEditProductForm = (product: AdminProduct) => {
    setEditingProductId(product.id)
    setProductName(product.name)
    setProductDetail(product.detail)
    setProductImage(product.image)
    setSelectedProductImage(null)
    setProductImagePreview('')
    setProductPrice(String(product.priceAmount))
    setProductStock(String(product.stock))
    setProductFormError('')
    setShowProductForm(true)
  }

  const closeProductForm = () => {
    setShowProductForm(false)
    setSelectedProductImage(null)
    setProductImagePreview('')
  }

  const saveProduct = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const stock = Number(productStock)
    const priceValue = Number(productPrice)
    if (!productName.trim() || !productDetail.trim() || !Number.isInteger(stock) || stock < 0 || !Number.isInteger(priceValue) || priceValue <= 0) {
      setProductFormError('Enter a product name, details, whole-number price, and valid stock quantity.')
      return
    }
    setProductSaving(true)
    setProductFormError('')
    try {
      let image = productImage
      if (selectedProductImage) {
        if (selectedProductImage.size > 15 * 1024 * 1024) {
          throw new Error('Choose an image smaller than 15 MB.')
        }
        const webpImage = await convertProductImageToWebp(selectedProductImage)
        const uploadResponse = await fetch('/api/admin/product-images', {
          method: 'POST',
          headers: { 'Content-Type': 'image/webp' },
          body: webpImage,
        })
        const uploadResult = await uploadResponse.json() as { image?: string; error?: string }
        if (!uploadResponse.ok || !uploadResult.image) {
          throw new Error(uploadResult.error || 'Could not upload the product image.')
        }
        image = uploadResult.image
      }
      const response = await fetch(editingProductId ? `/api/admin/products/${encodeURIComponent(editingProductId)}` : '/api/admin/products', {
        method: editingProductId ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: productName.trim(),
          detail: productDetail.trim(),
          image,
          price: priceValue,
          stock,
        }),
      })
      const result = await response.json() as { error?: string }
      if (!response.ok) throw new Error(result.error || `Could not ${editingProductId ? 'save' : 'add'} the product.`)
      const inventoryResponse = await fetch('/api/admin/products')
      if (!inventoryResponse.ok) throw new Error('Product was saved, but the updated inventory could not be loaded.')
      const inventory = await inventoryResponse.json() as { products: Array<{ id: string; sku: string; name: string; detail: string; price: number; stock: number; image: string }> }
      setProductList(inventory.products.map((item) => ({
        id: item.id,
        name: item.name,
        detail: item.detail,
        price: `Rs. ${item.price.toLocaleString('en-LK')}`,
        priceAmount: item.price,
        image: item.image,
        sku: item.sku,
        stock: item.stock,
      })))
      closeProductForm()
    } catch (error) {
      setProductFormError(error instanceof Error ? error.message : 'Could not save the product.')
    } finally {
      setProductSaving(false)
    }
  }

  const lowStockCount = productList.filter((product) => product.stock < 15).length
  const setWebsiteMode = async (mode: 'live' | 'maintenance' | 'coming-soon') => {
    try {
      const response = await fetch('/api/admin/site-maintenance', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode }),
      })
      if (!response.ok) throw new Error('Could not update website mode.')
      const result = await response.json() as { maintenance: boolean; mode: 'live' | 'maintenance' | 'coming-soon' }
      setMaintenanceMode(result.maintenance)
      setSiteMode(result.mode)
    } catch {
      // Keep the current state if the API request fails.
    }
  }
  const signInAdmin = async () => {
    setAdminAuthLoading(true)
    setAdminAuthMessage('')
    try {
      if (!window.firebase) throw new Error('Firebase Authentication could not be loaded.')
      const apiKey = import.meta.env.VITE_FIREBASE_API_KEY?.trim()
      const authDomain = import.meta.env.VITE_FIREBASE_AUTH_DOMAIN?.trim()
      const projectId = import.meta.env.VITE_FIREBASE_PROJECT_ID?.trim()
      const appId = import.meta.env.VITE_FIREBASE_APP_ID?.trim()
      if (!apiKey || !authDomain || !projectId || !appId) throw new Error('Firebase Web configuration is incomplete.')
      try {
        window.firebase.initializeApp({ apiKey, authDomain, projectId, appId })
      } catch {
        // Firebase may already be initialized.
      }
      const auth = window.firebase.auth()
      let result
      try {
        result = await auth.signInWithPopup(new window.firebase.auth.GoogleAuthProvider())
      } catch (error) {
        const code = error instanceof Object && 'code' in error ? String(error.code) : ''
        if (code === 'auth/api-key-not-valid' || code === 'auth/invalid-api-key') {
          throw new Error('Firebase API configuration is invalid. Please restart the website after checking Firebase settings.')
        }
        if (code === 'auth/unauthorized-domain') {
          throw new Error('This website domain is not authorized in Firebase Authentication.')
        }
        if (code === 'auth/popup-blocked') {
          throw new Error('The sign-in popup was blocked. Allow popups and try again.')
        }
        if (code === 'auth/popup-closed-by-user') {
          throw new Error('Google sign-in was cancelled.')
        }
        throw error
      }
      if (!result.user) throw new Error('Google sign-in did not return an account. Please try again.')
      const credential = await result.user.getIdToken()
      const response = await fetch('/api/auth/firebase', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ credential }),
      })
      const responseText = await response.text()
      let body: { user?: { isAdmin?: boolean }; error?: string } = {}
      if (responseText) {
        try {
          body = JSON.parse(responseText) as { user?: { isAdmin?: boolean }; error?: string }
        } catch {
          throw new Error('The sign-in server returned an invalid response.')
        }
      }
      if (!response.ok) throw new Error(body.error || 'Administrator sign-in failed.')
      if (!body.user?.isAdmin) throw new Error('This account is not allowed to access the admin panel.')
      setAdminAuthorized(true)
    } catch (error) {
      setAdminAuthMessage(error instanceof Error ? error.message : 'Administrator sign-in failed.')
    } finally {
      setAdminAuthLoading(false)
    }
  }
  const sections: { id: AdminSection; label: string }[] = [
    { id: 'dashboard', label: 'Dashboard' },
    { id: 'products', label: 'Products' },
    { id: 'orders', label: 'Orders' },
    { id: 'categories', label: 'Categories' },
    { id: 'outlets', label: 'Outlets' },
    { id: 'messages', label: 'Contact Messages' },
    { id: 'users', label: 'Users' },
    { id: 'admins', label: 'Admins' },
    { id: 'website', label: 'Website Controller' },
  ]

  if (adminAuthLoading || !adminAuthorized) {
    return (
      <main className="admin-login-gate">
        <section className="admin-login-card">
          <div className="admin-login-visual" aria-label="Ekamuthu traditional rice fields">
            <div className="admin-login-visual-shade" />
            <img className="admin-login-visual-logo" src="/images/logo-ekamuthu.webp" alt="Ekamuthu Rice" />
            <div className="admin-login-visual-copy">
              <p>Ekamuthu Administration</p>
              <h2>Authentic rice.<br />Trusted management.</h2>
            </div>
          </div>
          <div className="admin-login-form-panel">
            <p className="admin-login-kicker">Administrator Portal</p>
            <h1>Welcome back</h1>
            <p className="admin-login-subtitle">Sign in securely to manage the Ekamuthu website.</p>
            <button type="button" onClick={() => void signInAdmin()} disabled={adminAuthLoading}>
              <img className="google-mark" src="/images/google-logo.svg" alt="" />
              {adminAuthLoading ? 'Checking session...' : 'Continue with Google'}
            </button>
            {adminAuthMessage && <p role="alert">{adminAuthMessage}</p>}
          </div>
        </section>
      </main>
    )
  }

  return (
    <main className={`admin-shell${sidebarCollapsed ? ' sidebar-collapsed' : ''}${mobileAdminMenuOpen ? ' mobile-admin-menu-open' : ''}`}>
      <aside className="admin-sidebar">
        <a className="admin-brand" href="/#home" aria-label="Ekamuthu home">
          <img
            src="/images/logo-ekamuthu.webp"
            alt="Ekamuthu"
            onError={(event) => {
              event.currentTarget.onerror = null
              event.currentTarget.src = '/images/logo-ekamuthu.webp?v=1'
            }}
          />
          <span>ADMIN</span>
        </a>
        <button
          className="admin-sidebar-collapse"
          type="button"
          aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          aria-expanded={!sidebarCollapsed}
          onClick={() => setSidebarCollapsed((collapsed) => !collapsed)}
        >
          <span className="admin-sidebar-collapse-icon" aria-hidden="true">{sidebarCollapsed ? '›' : '‹'}</span>
          <span className="admin-sidebar-collapse-label">
            {sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          </span>
        </button>
        <p className="admin-nav-label">STORE</p>
        <nav aria-label="Admin navigation">
          {sections.map((item) => (
            <button
              className={section === item.id ? 'admin-nav-item selected' : 'admin-nav-item'}
              key={item.id}
              onClick={() => {
                setSection(item.id)
                setMobileAdminMenuOpen(false)
              }}
            >
              <span className="admin-nav-icon" aria-hidden="true"><AdminNavIcon section={item.id} /></span>
              <span className="admin-nav-text">{item.label}</span>
              {item.id === 'messages' && <small>0</small>}
            </button>
          ))}
        </nav>
      </aside>
      <button
        className={`admin-mobile-sidebar-backdrop${mobileAdminMenuOpen ? ' open' : ''}`}
        type="button"
        aria-label="Close admin sidebar"
        tabIndex={mobileAdminMenuOpen ? 0 : -1}
        onClick={() => setMobileAdminMenuOpen(false)}
      />

      <section className="admin-main">
        <header className="admin-topbar">
          <button
            className="admin-mobile-menu-button"
            type="button"
            aria-label="Open admin sidebar"
            aria-expanded={mobileAdminMenuOpen}
            onClick={() => setMobileAdminMenuOpen(true)}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" /></svg>
          </button>
          <div>
            <p className="admin-breadcrumb">Ekamuthu Store <span>/</span> {sections.find((item) => item.id === section)?.label}</p>
            <h1>{sections.find((item) => item.id === section)?.label || 'Dashboard'}</h1>
          </div>
          <div className="admin-top-actions">
            <label className="admin-search"><span aria-hidden="true">⌕</span><input type="search" placeholder="Search" aria-label="Search dashboard" /></label>
            <button className="admin-icon-button" type="button" aria-label="Theme">☼</button>
            <button className="admin-icon-button" type="button" aria-label="Applications">▦</button>
            <button className="admin-icon-button admin-bell" type="button" aria-label="Notifications">♢<span>{contactMessages.filter((message) => message.status === 'unread').length}</span></button>
            <span className="admin-demo-badge">{adminLoading ? 'Loading…' : 'Live'}</span>
            <a href="/#home">View store ↗</a>
          </div>
        </header>

        {section === 'dashboard' && (
          <>
            <div className="admin-dashboard-grid">
              <section className="admin-chart-card admin-sales-card">
                <div className="admin-panel-heading"><div><h2>Sales Overview</h2></div><button type="button">•••</button></div>
                <div className="admin-chart-legend"><span className="legend-yellow">Visits</span><span className="legend-blue">Sales</span></div>
                <div className="admin-line-chart" aria-label="Sales chart">
                  <svg viewBox="0 0 700 240" preserveAspectRatio="none" role="img">
                    <g className="chart-grid"><path d="M0 40H700M0 80H700M0 120H700M0 160H700M0 200H700" /></g>
                    <path className="chart-sales" d="M0 190 C60 170 90 35 145 75 C210 125 260 210 330 170 C390 120 430 155 500 205 C560 235 630 190 700 215" />
                    <path className="chart-visits" d="M0 205 C70 180 105 95 165 125 C220 155 290 170 350 145 C430 110 470 175 535 155 C610 130 650 105 700 125" />
                  </svg>
                  <div className="admin-chart-labels"><span>Mon</span><span>Tue</span><span>Wed</span><span>Thu</span><span>Fri</span><span>Sat</span><span>Sun</span></div>
                </div>
              </section>

              <section className="admin-chart-card admin-status-card">
                <div className="admin-panel-heading"><div><h2>Order Status</h2></div><button type="button">•••</button></div>
                <div className="admin-bar-chart" aria-label="Order status chart">
                  {[8, 7, 14, 10, 12, 8].map((height, index) => (
                    <div className="admin-bar-column" key={index}><span style={{ height: `${height * 8}px` }} /><small>{['Jan','Feb','Mar','Apr','May','Jun'][index]}</small></div>
                  ))}
                </div>
              </section>

              <section className="admin-donut-card">
                <div className="admin-donut" aria-label="Inventory split">
                  <div><strong>{adminSummary?.productCount || 0}</strong><span>Products</span></div>
                </div>
              </section>

              <section className="admin-kpi-grid">
                <article className="admin-kpi-card"><div><span>Total Orders</span><strong>{adminSummary?.orderCount || 0}</strong></div><i className="kpi-blue">▦</i><small className="kpi-positive">Live</small></article>
                <article className="admin-kpi-card"><div><span>Total Revenue</span><strong>Rs. {(adminSummary?.totalSales || 0).toLocaleString('en-LK')}</strong></div><i className="kpi-red">$</i><small className="kpi-positive">Live</small></article>
                <article className="admin-kpi-card"><div><span>Pending Orders</span><strong>{adminSummary?.pendingCount || 0}</strong></div><i className="kpi-green">♟</i><small className="kpi-negative">Needs action</small></article>
                <article className="admin-kpi-card"><div><span>Low Stock</span><strong>{adminSummary?.lowStockCount ?? lowStockCount}</strong></div><i className="kpi-yellow">▥</i><small className="kpi-negative">Review</small></article>
              </section>
            </div>

            <div className="admin-overview-grid admin-overview-bottom">
              <section className="admin-panel-card">
                <div className="admin-panel-heading"><div><h2>Recent orders</h2><p>Your latest customer orders</p></div><button onClick={() => setSection('orders')}>View all →</button></div>
                <AdminOrders compact orders={adminOrders} />
              </section>
              <section className="admin-panel-card">
                <div className="admin-panel-heading"><div><h2>Stock overview</h2><p>Products to keep an eye on</p></div><button onClick={() => setSection('products')}>Manage →</button></div>
                <div className="admin-stock-list">
                  {productList.slice(0, 4).map((product) => (
                    <div className="admin-stock-row" key={product.sku}>
                      <img src={product.image} alt="" />
                      <div><strong>{product.name}</strong><span>{product.sku}</span></div>
                      <span className={product.stock < 15 ? 'stock-low' : 'stock-ok'}>{product.stock < 15 ? 'Low stock' : 'In stock'}</span>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          </>
        )}

        {section === 'products' && (
          <section className="admin-panel-card admin-full-panel">
            <div className="admin-panel-heading">
              <div><h2>All products <span className="admin-count">{productList.length}</span></h2><p>Manage your rice products and inventory</p></div>
              <button className="admin-add-button" onClick={openAddProductForm}>＋ Add product</button>
            </div>
            <AdminProductGrid products={productList} onEdit={openEditProductForm} />
          </section>
        )}

        {section === 'orders' && (
          <section className="admin-panel-card admin-full-panel">
            <div className="admin-panel-heading"><div><h2>All Orders <span className="admin-count">{adminOrders.length}</span></h2><p>Recent customer orders and fulfillment status</p></div></div>
            <AdminOrders orders={adminOrders} />
          </section>
        )}

        {section === 'categories' && (
          <section className="admin-panel-card admin-full-panel">
            <div className="admin-panel-heading"><div><h2>Categories <span className="admin-count">{adminCategories.length}</span></h2><p>Rice categories displayed in the storefront</p></div></div>
            <div className="admin-resource-grid">
              {adminCategories.map((category) => (
                <article className="admin-resource-card" key={category.id}>
                  <img src={category.image} alt={category.name} />
                  <div><strong>{category.name}</strong><span>{category.description}</span></div>
                  <small>Active</small>
                </article>
              ))}
            </div>
          </section>
        )}

        {section === 'outlets' && (
          <section className="admin-panel-card admin-full-panel">
            <div className="admin-panel-heading"><div><h2>Outlets <span className="admin-count">{adminOutlets.length}</span></h2><p>Alukorala and ODERA distribution points</p></div></div>
            <div className="admin-resource-grid">
              {adminOutlets.map((outlet) => (
                <article className="admin-resource-card" key={outlet.id}>
                  <img src={outlet.image} alt={outlet.name} />
                  <div><strong>{outlet.name}</strong><span>{outlet.location}</span></div>
                  <small>Active</small>
                </article>
              ))}
            </div>
          </section>
        )}

        {section === 'messages' && (
          <section className="admin-panel-card admin-full-panel">
            <div className="admin-panel-heading"><div><h2>Contact Messages <span className="admin-count">{contactMessages.length}</span></h2><p>Messages submitted by store visitors</p></div></div>
            <div className="admin-message-list">
              {contactMessages.length === 0 ? <p className="admin-empty-state">No contact messages yet.</p> : contactMessages.map((message) => (
                <article className="admin-message-card" key={message.id}>
                  <div><strong>{message.name}</strong><span>{message.email || message.phone || 'No contact details'}</span></div>
                  <p>{message.message}</p>
                  <small className={`admin-status status-${message.status}`}>{message.status}</small>
                </article>
              ))}
            </div>
          </section>
        )}

        {section === 'users' && (
          <section className="admin-panel-card admin-full-panel">
            <div className="admin-panel-heading"><div><h2>Users <span className="admin-count">{storeUsers.length}</span></h2><p>Customers from placed orders</p></div></div>
            <div className="admin-admin-list">
              {storeUsers.length === 0 ? <p className="admin-empty-state">No registered customers yet.</p> : storeUsers.map((user) => (
                <article className="admin-resource-card" key={`${user.email}-${user.name}`}>
                  <div className="admin-avatar">{user.name.charAt(0).toUpperCase()}</div>
                  <div><strong>{user.name}</strong><span>{user.email}</span></div>
                  <small>Active</small>
                </article>
              ))}
            </div>
          </section>
        )}

        {section === 'admins' && (
          <section className="admin-panel-card admin-full-panel">
            <div className="admin-panel-heading"><div><h2>Admins <span className="admin-count">{storeAdmins.length}</span></h2><p>Dashboard administrators</p></div></div>
            <div className="admin-admin-list">
              {storeAdmins.map((admin) => (
                <article className="admin-resource-card" key={admin.id}><div className="admin-avatar">{admin.name.charAt(0).toUpperCase()}</div><div><strong>{admin.name}</strong><span>{admin.email}</span></div><small>{admin.role}</small></article>
              ))}
            </div>
          </section>
        )}

        {section === 'website' && (
          <section className="admin-panel-card admin-full-panel website-controller-panel">
            <div className="admin-panel-heading">
              <div><h2>Website Controller</h2><p>Choose how the public storefront is displayed</p></div>
              <span className={`website-mode-badge mode-${siteMode}`}>{siteMode === 'live' ? 'Public: Live' : siteMode === 'maintenance' ? 'Public: Maintenance' : 'Public: Coming Soon'}</span>
            </div>
            <div className="website-mode-options">
              <button type="button" className={`website-mode-card${siteMode === 'live' ? ' active' : ''}`} onClick={() => void setWebsiteMode('live')}>
                <span className="website-mode-icon" aria-hidden="true">◉</span>
                <div><strong>Live</strong><p>Public users can browse and use the normal storefront.</p></div>
                <small>{siteMode === 'live' ? 'Active' : 'Activate'}</small>
              </button>
              <button type="button" className={`website-mode-card${siteMode === 'maintenance' ? ' active' : ''}`} onClick={() => void setWebsiteMode('maintenance')}>
                <span className="website-mode-icon" aria-hidden="true">⚙</span>
                <div><strong>Maintenance</strong><p>Public users see the maintenance page.</p></div>
                <small>{siteMode === 'maintenance' ? 'Active' : 'Activate'}</small>
              </button>
              <button type="button" className={`website-mode-card${siteMode === 'coming-soon' ? ' active' : ''}`} onClick={() => void setWebsiteMode('coming-soon')}>
                <span className="website-mode-icon" aria-hidden="true">◇</span>
                <div><strong>Coming Soon</strong><p>Public users see the launch/coming-soon page.</p></div>
                <small>{siteMode === 'coming-soon' ? 'Active' : 'Activate'}</small>
              </button>
            </div>
          </section>
        )}
      </section>

      {showProductForm && (
        <div className="admin-modal-backdrop" onClick={closeProductForm}>
          <form className="admin-product-form" onSubmit={saveProduct} onClick={(event) => event.stopPropagation()}>
            <button className="admin-modal-close" type="button" aria-label="Close form" onClick={closeProductForm}>×</button>
            <p className="admin-breadcrumb">INVENTORY</p>
            <h2>{editingProductId ? 'Edit product' : 'Add a product'}</h2>
            <label htmlFor="admin-product-name">Product name</label>
            <input id="admin-product-name" value={productName} onChange={(event) => setProductName(event.target.value)} required />
            <label htmlFor="admin-product-detail">Product details</label>
            <input id="admin-product-detail" value={productDetail} onChange={(event) => setProductDetail(event.target.value)} required />
            <label htmlFor="admin-product-image">Product photo</label>
            <div className="admin-product-image-picker">
              <input
                id="admin-product-image"
                type="file"
                accept="image/*"
                onChange={(event) => {
                  const file = event.currentTarget.files?.[0]
                  if (!file) return
                  if (!file.type.startsWith('image/')) {
                    setProductFormError('Choose a valid image file.')
                    event.currentTarget.value = ''
                    return
                  }
                  setProductFormError('')
                  setSelectedProductImage(file)
                  setProductImagePreview(URL.createObjectURL(file))
                }}
              />
              <div className="admin-product-image-preview">
                <img src={productImagePreview || productImage} alt="Product image preview" />
                <span>{selectedProductImage ? `${selectedProductImage.name} · WebP` : 'WebP optimized'}</span>
              </div>
            </div>
            <label htmlFor="admin-product-price">Price (LKR)</label>
            <input id="admin-product-price" type="number" min="1" value={productPrice} onChange={(event) => setProductPrice(event.target.value)} required />
            <label htmlFor="admin-product-stock">Stock quantity</label>
            <input id="admin-product-stock" type="number" min="0" value={productStock} onChange={(event) => setProductStock(event.target.value)} required />
            {productFormError && <p className="admin-product-form-error" role="alert">{productFormError}</p>}
            <button className="admin-add-button" type="submit" disabled={productSaving}>{productSaving ? 'Saving…' : editingProductId ? 'Save changes' : 'Add product'}</button>
          </form>
        </div>
      )}
    </main>
  )
}

function AdminProductGrid({ products: rows, onEdit }: { products: AdminProduct[]; onEdit: (product: AdminProduct) => void }) {
  return (
    <div className="admin-product-grid">
      {rows.map((product) => (
        <article className="admin-product-card" key={product.id}>
          <div className="admin-product-card-image">
            <img src={product.image} alt={product.name} />
            <span className={`admin-status ${product.stock < 15 ? 'status-low' : 'status-active'}`}>
              {product.stock < 15 ? 'Low stock' : 'Active'}
            </span>
          </div>
          <div className="admin-product-card-content">
            <p className="admin-product-sku">{product.sku}</p>
            <h3>{product.name}</h3>
            <p className="admin-product-detail">{product.detail}</p>
            <div className="admin-product-card-meta">
              <strong>{product.price}</strong>
              <span>{product.stock} in stock</span>
            </div>
            <button className="admin-product-edit" type="button" onClick={() => onEdit(product)}>
              Edit product
            </button>
          </div>
        </article>
      ))}
    </div>
  )
}

function AdminOrders({ compact = false, orders = [] }: { compact?: boolean; orders?: AdminOrder[] }) {
  const orderRows = (compact ? orders.slice(0, 5) : orders).map((order) => ({
    id: `#${order.id}`,
    customer: order.customer_name,
    items: `${order.item_count} item${order.item_count === 1 ? '' : 's'}`,
    total: `Rs. ${order.total.toLocaleString('en-LK')}`,
    status: order.status,
  }))
  return (
    <div className="admin-table-scroll">
      <table className="admin-table order-table">
        <thead><tr><th>ORDER</th><th>CUSTOMER</th>{!compact && <th>ITEMS</th>}<th>TOTAL</th><th>STATUS</th></tr></thead>
        <tbody>
          {orderRows.map((order) => (
            <tr key={order.id}>
              <td><strong>{order.id}</strong></td><td>{order.customer}</td>{!compact && <td>{order.items}</td>}<td>{order.total}</td>
              <td><span className={`admin-status status-${order.status.toLowerCase()}`}>{order.status}</span></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function App() {
  if (window.location.pathname.replace(/\/+$/, '') === '/admin') {
    return <AdminPanel />
  }

  const [publicMaintenanceMode, setPublicMaintenanceMode] = useState(false)

  useEffect(() => {
    let active = true
    const checkMaintenance = async () => {
      try {
        const response = await fetch('/api/site/status')
        if (!response.ok) return
        const result = await response.json() as { maintenance: boolean; mode?: 'live' | 'maintenance' | 'coming-soon' }
        if (!active) return
        setPublicMaintenanceMode(result.maintenance)
        if (result.maintenance && window.location.pathname !== '/maintenance.html') {
          window.location.replace(`/maintenance.html${result.mode ? `?mode=${encodeURIComponent(result.mode)}` : ''}`)
        }
      } catch {
        // Keep the normal storefront view if status cannot be reached.
      }
    }
    void checkMaintenance()
    const eventSource = new EventSource('/api/realtime')
    eventSource.onmessage = (event) => {
      try {
        const update = JSON.parse(event.data) as { type?: string }
        if (update.type === 'maintenance') void checkMaintenance()
      } catch {
        // Ignore malformed realtime events.
      }
    }
    return () => {
      active = false
      eventSource.close()
    }
  }, [])

  const [cartOpen, setCartOpen] = useState(false)
  const [loginOpen, setLoginOpen] = useState(false)
  const [authMessage, setAuthMessage] = useState('')
  const [authLoading, setAuthLoading] = useState(false)
  const [creatingAccount, setCreatingAccount] = useState(false)
  const [registerName, setRegisterName] = useState('')
  const [registerUsername, setRegisterUsername] = useState('')
  const [registerEmail, setRegisterEmail] = useState('')
  const [loginIdentifier, setLoginIdentifier] = useState('')
  const [loginPassword, setLoginPassword] = useState('')
  const [googleIdentityReady, setGoogleIdentityReady] = useState(false)
  const [authenticatedUser, setAuthenticatedUser] = useState<AuthUser | null>(null)
  const [authSessionLoading, setAuthSessionLoading] = useState(true)
  const [accountTab, setAccountTab] = useState<AccountTab>('profile')
  const [accountNavigationOpen, setAccountNavigationOpen] = useState(false)
  const [accountNavigationMounted, setAccountNavigationMounted] = useState(false)
  const [customerOrders, setCustomerOrders] = useState<CustomerOrder[]>([])
  const [customerOrdersLoading, setCustomerOrdersLoading] = useState(false)
  const [customerOrdersError, setCustomerOrdersError] = useState('')
  const [profileName, setProfileName] = useState('')
  const [profilePhone, setProfilePhone] = useState('')
  const [profilePhotoUrl, setProfilePhotoUrl] = useState<string | null>(null)
  const [profilePhotoPreview, setProfilePhotoPreview] = useState('')
  const [profileLoading, setProfileLoading] = useState(false)
  const [profileSaving, setProfileSaving] = useState(false)
  const [profileError, setProfileError] = useState('')
  const [profileMessage, setProfileMessage] = useState('')
  const [cartItems, setCartItems] = useState<{ productId: string; quantity: number }[]>([])
  const cartCount = cartItems.reduce((total, item) => total + item.quantity, 0)
  const [catalogProducts, setCatalogProducts] = useState(products)
  const [route, setRoute] = useState(
    window.location.pathname === '/payment-result' ? 'payment-result' : (window.location.hash.replace('#', '') || 'home'),
  )
  const [paymentStatus, setPaymentStatus] = useState<{ loading: boolean; message: string }>({ loading: false, message: '' })
  const [detailQuantity, setDetailQuantity] = useState(1)
  const [detailImage, setDetailImage] = useState('')
  const [checkoutMessage, setCheckoutMessage] = useState('')
  const [checkoutLoading, setCheckoutLoading] = useState(false)
  const [contactMessage, setContactMessage] = useState('')
  const [contactMessageKind, setContactMessageKind] = useState<'success' | 'warning' | 'error'>('success')
  const [contactLoading, setContactLoading] = useState(false)
  const [shopSearch, setShopSearch] = useState('')
  const [checkoutQuote, setCheckoutQuote] = useState<{
    subtotal: number
    packingFee: number
    deliveryFee: number
    total: number
  } | null>(null)
  const normalizedShopSearch = shopSearch.trim().toLowerCase()
  const filteredProducts = catalogProducts.filter((product) => (
    `${product.name} ${product.detail} ${product.description || ''} ${product.origin || ''}`
      .toLowerCase()
      .includes(normalizedShopSearch)
  ))
  const [heroSlide, setHeroSlide] = useState(0)
  const [heroSlideshowPaused, setHeroSlideshowPaused] = useState(false)
  const [maintenanceMode, setMaintenanceMode] = useState(false)
  const googleButtonRef = useRef<HTMLDivElement>(null)
  const accountNavigationRef = useRef<HTMLElement>(null)
  const accountNavigationToggleRef = useRef<HTMLButtonElement>(null)
  const accountNavigationCloseRef = useRef<HTMLButtonElement>(null)
  const accountNavigationCloseTimerRef = useRef<number | null>(null)
  const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID?.trim()
  const heroImage = '/images/hero-rice-shop.webp'
  const hasPrimaryMobileNavigation = ['home', 'shop', 'categories', 'story', 'contact'].includes(route)

  const openAccountNavigation = useCallback(() => {
    if (accountNavigationCloseTimerRef.current !== null) {
      window.clearTimeout(accountNavigationCloseTimerRef.current)
      accountNavigationCloseTimerRef.current = null
    }
    setAccountNavigationMounted(true)
    setAccountNavigationOpen(true)
  }, [])

  const closeAccountNavigation = useCallback(() => {
    setAccountNavigationOpen(false)
    if (accountNavigationCloseTimerRef.current !== null) {
      window.clearTimeout(accountNavigationCloseTimerRef.current)
    }
    accountNavigationCloseTimerRef.current = window.setTimeout(() => {
      setAccountNavigationMounted(false)
      accountNavigationCloseTimerRef.current = null
    }, 320)
    window.requestAnimationFrame(() => accountNavigationToggleRef.current?.focus())
  }, [])

  useEffect(() => {
    if (!accountNavigationMounted) return

    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    document.body.classList.add('account-navigation-open')
    return () => {
      document.body.style.overflow = previousOverflow
      document.body.classList.remove('account-navigation-open')
    }
  }, [accountNavigationMounted])

  useEffect(() => {
    if (!accountNavigationOpen) return

    accountNavigationCloseRef.current?.focus()
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        closeAccountNavigation()
        return
      }
      if (event.key === 'Tab') {
        const focusableElements = accountNavigationRef.current?.querySelectorAll<HTMLElement>(
          'button:not(:disabled), a[href], input:not(:disabled), [tabindex]:not([tabindex="-1"])',
        )
        if (!focusableElements?.length) return
        const firstElement = focusableElements[0]
        const lastElement = focusableElements[focusableElements.length - 1]
        if (event.shiftKey && document.activeElement === firstElement) {
          event.preventDefault()
          lastElement.focus()
        } else if (!event.shiftKey && document.activeElement === lastElement) {
          event.preventDefault()
          firstElement.focus()
        }
      }
    }
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [accountNavigationOpen, closeAccountNavigation])

  useEffect(() => {
    if (route !== 'profile' && accountNavigationMounted) closeAccountNavigation()
  }, [route, accountNavigationMounted, closeAccountNavigation])

  useEffect(() => () => {
    if (accountNavigationCloseTimerRef.current !== null) {
      window.clearTimeout(accountNavigationCloseTimerRef.current)
    }
  }, [])

  useEffect(() => {
    let active = true
    const refreshCatalog = async () => {
      try {
        const statusResponse = await fetch('/api/site/status')
        if (statusResponse.ok) {
          const status = await statusResponse.json() as { maintenance: boolean }
          if (!active) return
          setMaintenanceMode(status.maintenance)
        }
        const response = await fetch('/api/products')
        if (!response.ok) return
        const result = await response.json() as { products: Array<{ id: string; name: string; detail: string; price: number; image: string; description?: string; origin?: string; stock?: number }> }
        if (!active) return
        setCatalogProducts(result.products.map((item) => ({
          id: item.id,
          name: item.name,
          detail: item.detail,
          price: `Rs. ${item.price.toLocaleString('en-LK')}`,
          image: item.image,
          description: item.description,
          origin: item.origin || 'Sri Lanka',
        })))
      } catch {
        // Keep the current catalog while the API is temporarily unavailable.
      }
    }
    void refreshCatalog()
    const intervalId = window.setInterval(() => void refreshCatalog(), 5000)
    const eventSource = new EventSource('/api/realtime')
    eventSource.onmessage = () => void refreshCatalog()
    return () => {
      active = false
      window.clearInterval(intervalId)
      eventSource.close()
    }
  }, [])

  useEffect(() => {
    const handleRouteChange = () => {
      setRoute(window.location.pathname === '/payment-result' ? 'payment-result' : (window.location.hash.replace('#', '') || 'home'))
      window.scrollTo({ top: 0, behavior: 'instant' })
    }
    window.addEventListener('hashchange', handleRouteChange)
    handleRouteChange()
    return () => window.removeEventListener('hashchange', handleRouteChange)
  }, [])

  useEffect(() => {
    document.body.classList.toggle('checkout-route', route === 'checkout')
    if (route === 'checkout') window.scrollTo({ top: 0, behavior: 'instant' })
    return () => document.body.classList.remove('checkout-route')
  }, [route])

  useEffect(() => {
    if (route !== 'home' || heroSlideshowPaused) return

    const intervalId = window.setInterval(() => {
      setHeroSlide((currentSlide) => (currentSlide + 1) % heroSlides.length)
    }, 5000)

    return () => window.clearInterval(intervalId)
  }, [route, heroSlideshowPaused])

  useEffect(() => {
    const revealElements = document.querySelectorAll<HTMLElement>('[data-reveal]')
    const typewriterElements = document.querySelectorAll<HTMLElement>('[data-typewriter]')
    if (!('IntersectionObserver' in window)) {
      revealElements.forEach((element) => element.classList.add('is-visible'))
      typewriterElements.forEach((element) => element.classList.add('is-typing'))
      return
    }

    let previousScrollY = window.scrollY
    const observer = new IntersectionObserver((entries) => {
      const currentScrollY = window.scrollY
      const scrollingDown = currentScrollY >= previousScrollY

      entries.forEach((entry) => {
        const element = entry.target as HTMLElement
        if (element.hasAttribute('data-typewriter')) {
          element.classList.toggle('is-typing', entry.isIntersecting)
        }
        if (element.hasAttribute('data-reveal')) {
          if (entry.isIntersecting) {
            element.dataset.revealFrom = scrollingDown ? 'down' : 'up'
            element.classList.add('is-visible')
          } else {
            element.dataset.revealFrom = scrollingDown ? 'up' : 'down'
            element.classList.remove('is-visible')
          }
        }
      })
      previousScrollY = currentScrollY
    }, { threshold: 0.12, rootMargin: '0px 0px -32px 0px' })

    revealElements.forEach((element) => observer.observe(element))
    typewriterElements.forEach((element) => observer.observe(element))
    return () => observer.disconnect()
  }, [route])

  useEffect(() => {
    if (route !== 'checkout' || cartItems.length === 0) {
      setCheckoutQuote(null)
      return
    }

    const controller = new AbortController()
    fetch('/api/orders/quote', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        items: cartItems.map((item) => ({ productId: item.productId, quantity: item.quantity })),
      }),
      signal: controller.signal,
    })
      .then(async (response) => ({ response, body: await response.json() as { subtotal?: number; packingFee?: number; deliveryFee?: number; total?: number; error?: string } }))
      .then(({ response, body }) => {
        if (!response.ok) throw new Error(body.error || 'Could not calculate the order total.')
        setCheckoutQuote({
          subtotal: body.subtotal || 0,
          packingFee: body.packingFee || 0,
          deliveryFee: body.deliveryFee || 0,
          total: body.total || 0,
        })
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === 'AbortError') return
        setCheckoutQuote(null)
      })

    return () => controller.abort()
  }, [route, cartItems])

  useEffect(() => {
    if (route !== 'payment-result') return
    const transactionId = new URLSearchParams(window.location.search).get('transaction_id')
      || new URLSearchParams(window.location.search).get('onepay_transaction_id')
    if (!transactionId) {
      setPaymentStatus({ loading: false, message: 'Payment reference was not provided. Contact support before placing another order.' })
      return
    }
    setPaymentStatus({ loading: true, message: 'Verifying payment…' })
    fetch('/api/payments/onepay/status', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ transactionId }),
    })
      .then(async (response) => ({ response, body: await response.json() as { status?: boolean; error?: string } }))
      .then(({ response, body }) => {
        if (!response.ok) throw new Error(body.error || 'Could not verify payment.')
        setPaymentStatus({
          loading: false,
          message: body.status ? 'Payment verified successfully.' : 'Payment was not successful.',
        })
      })
      .catch((error: unknown) => {
        setPaymentStatus({ loading: false, message: error instanceof Error ? error.message : 'Could not verify payment.' })
      })
  }, [route])

  useEffect(() => {
    let active = true

    fetch('/api/auth/session')
      .then(async (response) => {
        if (response.status === 401) {
          if (active) setAuthenticatedUser(null)
          return
        }
        if (!response.ok) {
          throw new Error('The sign-in server is not ready. Check your .env configuration.')
        }
        const result = await response.json() as { user: AuthUser | null }
        if (active) setAuthenticatedUser(result.user)
      })
      .catch(() => {
        if (active) setAuthMessage('Could not check your sign-in session. Start the API server and check your .env configuration.')
      })
      .finally(() => {
        if (active) setAuthSessionLoading(false)
      })

    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (route !== 'profile' || !authenticatedUser) {
      setCustomerOrders([])
      setCustomerOrdersLoading(false)
      setCustomerOrdersError('')
      return
    }
    if (!authenticatedUser.emailVerified) {
      setCustomerOrders([])
      setCustomerOrdersLoading(false)
      setCustomerOrdersError('')
      return
    }

    const controller = new AbortController()
    setCustomerOrdersLoading(true)
    setCustomerOrdersError('')
    fetch('/api/account/orders', { signal: controller.signal })
      .then(async (response) => {
        const result = await response.json() as { orders?: CustomerOrder[]; error?: string }
        if (!response.ok) throw new Error(result.error || 'Could not load your order history.')
        setCustomerOrders(result.orders || [])
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setCustomerOrdersError(error instanceof Error ? error.message : 'Could not load your order history.')
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setCustomerOrdersLoading(false)
      })

    return () => controller.abort()
  }, [route, authenticatedUser?.id, authenticatedUser?.emailVerified])

  useEffect(() => {
    if (!authenticatedUser) {
      setProfileLoading(false)
      setProfileName('')
      setProfilePhone('')
      setProfilePhotoUrl(null)
      setProfilePhotoPreview('')
      return
    }

    const controller = new AbortController()
    setProfileLoading(true)
    setProfileError('')
    fetch('/api/account/profile', { signal: controller.signal })
      .then(async (response) => {
        const result = await response.json() as { profile?: CustomerProfile; error?: string }
        if (!response.ok || !result.profile) throw new Error(result.error || 'Could not load your profile.')
        setProfileName(result.profile.name)
        setProfilePhone(result.profile.phone)
        setProfilePhotoUrl(result.profile.photoUrl)
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setProfileError(error instanceof Error ? error.message : 'Could not load your profile.')
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setProfileLoading(false)
      })

    return () => controller.abort()
  }, [authenticatedUser?.id])

  useEffect(() => {
    if (route !== 'profile' || authSessionLoading || authenticatedUser) return
    setLoginOpen(true)
    window.location.hash = 'home'
  }, [route, authSessionLoading, authenticatedUser])

  useEffect(() => {
    let active = true
    if (!googleClientId) {
      setAuthMessage('Set VITE_GOOGLE_CLIENT_ID in your .env file to enable Google sign-in.')
      return
    }

    loadGoogleIdentityServices()
      .then(() => {
        if (!active || !window.google) return
        window.google.accounts.id.initialize({
          client_id: googleClientId,
          auto_select: false,
          callback: async ({ credential }: GoogleCredentialResponse) => {
            setAuthLoading(true)
            setAuthMessage('')
            try {
              const response = await fetch('/api/auth/google', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ credential }),
              })
              const result = await response.json() as { user?: AuthUser; error?: string }
              if (!response.ok || !result.user) {
                throw new Error(result.error || 'Google sign-in failed. Please try again.')
              }
              setAuthenticatedUser(result.user)
              setLoginOpen(false)
            } catch (error) {
              setAuthMessage(error instanceof Error ? error.message : 'Google sign-in failed. Please try again.')
            } finally {
              setAuthLoading(false)
            }
          },
        })
        setGoogleIdentityReady(true)
      })
      .catch((error: unknown) => {
        if (active) {
          setAuthMessage(error instanceof Error ? error.message : 'Could not load Google Identity Services.')
        }
      })

    return () => {
      active = false
    }
  }, [googleClientId])

  useEffect(() => {
    if (!loginOpen || !googleIdentityReady || !googleButtonRef.current || !window.google) return
    googleButtonRef.current.replaceChildren()
    window.google.accounts.id.renderButton(googleButtonRef.current, {
      theme: 'outline',
      size: 'large',
      text: 'continue_with',
      shape: 'pill',
      width: 320,
    })
  }, [loginOpen, googleIdentityReady])

  const submitPasswordLogin = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setAuthLoading(true)
    setAuthMessage('')
    try {
      if (!window.firebase) throw new Error('Firebase Authentication could not be loaded.')
      const apiKey = import.meta.env.VITE_FIREBASE_API_KEY?.trim()
      const authDomain = import.meta.env.VITE_FIREBASE_AUTH_DOMAIN?.trim()
      const projectId = import.meta.env.VITE_FIREBASE_PROJECT_ID?.trim()
      const appId = import.meta.env.VITE_FIREBASE_APP_ID?.trim()
      if (!apiKey || !authDomain || !projectId || !appId) throw new Error('Firebase Web configuration is incomplete.')
      try {
        window.firebase.initializeApp({ apiKey, authDomain, projectId, appId })
      } catch {
        // Firebase may already be initialized when switching sign-in methods.
      }
      const auth = window.firebase.auth()
      const email = creatingAccount ? registerEmail.trim() : loginIdentifier.trim()
      let firebaseUser
      if (creatingAccount) {
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Enter a valid email address.')
        firebaseUser = (await auth.createUserWithEmailAndPassword(email, loginPassword)).user
        await firebaseUser.updateProfile({ displayName: registerName.trim() })
      } else {
        firebaseUser = (await auth.signInWithEmailAndPassword(email, loginPassword)).user
      }
      const credential = await firebaseUser.getIdToken()
      const response = await fetch('/api/auth/firebase', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ credential }),
      })
      const result = await response.json() as { user?: AuthUser; error?: string }
      if (!response.ok || !result.user) {
        throw new Error(result.error || 'Sign-in failed. Please try again.')
      }
      setAuthenticatedUser(result.user)
      setLoginPassword('')
      setLoginOpen(false)
    } catch (error) {
      setAuthMessage(error instanceof Error ? error.message : 'Sign-in failed. Please try again.')
    } finally {
      setAuthLoading(false)
    }
  }

  const signInWithFirebaseGoogle = async () => {
    setAuthLoading(true)
    setAuthMessage('')
    try {
      if (!window.firebase) throw new Error('Firebase Authentication could not be loaded.')
      const apiKey = import.meta.env.VITE_FIREBASE_API_KEY?.trim()
      const authDomain = import.meta.env.VITE_FIREBASE_AUTH_DOMAIN?.trim()
      const projectId = import.meta.env.VITE_FIREBASE_PROJECT_ID?.trim()
      const appId = import.meta.env.VITE_FIREBASE_APP_ID?.trim()
      if (!apiKey || !authDomain || !projectId || !appId) throw new Error('Firebase Web configuration is incomplete.')
      try {
        window.firebase.initializeApp({ apiKey, authDomain, projectId, appId })
      } catch {
        // Firebase may already be initialized when switching sign-in methods.
      }
      const auth = window.firebase.auth()
      let result
      try {
        result = await auth.signInWithPopup(new window.firebase.auth.GoogleAuthProvider())
      } catch (error) {
        const code = error instanceof Object && 'code' in error ? String(error.code) : ''
        if (code === 'auth/unauthorized-domain') {
          throw new Error(`This domain (${window.location.hostname}) is not authorized in Firebase Authentication.`)
        }
        if (code === 'auth/popup-closed-by-user') {
          throw new Error('Google sign-in was cancelled.')
        }
        throw error
      }
      if (!result.user) throw new Error('Google sign-in did not return an account. Please try again.')
      const credential = await result.user.getIdToken()
      const response = await fetch('/api/auth/firebase', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ credential }),
      })
      const body = await response.json() as { user?: AuthUser; error?: string }
      if (!response.ok || !body.user) throw new Error(body.error || 'Firebase sign-in failed.')
      setAuthenticatedUser(body.user)
      setLoginOpen(false)
    } catch (error) {
      setAuthMessage(error instanceof Error ? error.message : 'Firebase sign-in failed.')
    } finally {
      setAuthLoading(false)
    }
  }

  const addToCart = (productId: string, quantity = 1) => {
    setCartItems((current) => {
      const existing = current.find((item) => item.productId === productId)
      if (existing) {
        return current.map((item) => item.productId === productId ? { ...item, quantity: item.quantity + quantity } : item)
      }
      return [...current, { productId, quantity }]
    })
    setCartOpen(true)
  }

  useEffect(() => {
    if (!route.startsWith('product/')) return
    const product = catalogProducts.find((item) => item.id === route.split('/')[1])
    setDetailQuantity(product?.id === 'lanka-basmathi-kekulu' ? 1 : 3)
    setDetailImage(product?.image || '')
  }, [route])

  const buyNow = (productId: string, quantity: number) => {
    addToCart(productId, quantity)
    setCartOpen(false)
    window.location.hash = 'checkout'
  }

  const submitCheckout = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setCheckoutLoading(true)
    setCheckoutMessage('')
    const form = new FormData(event.currentTarget)
    const paymentMethod = 'ONEPAY'
    try {
      const response = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          paymentMethod,
          customer: {
            name: form.get('name'),
            phone: form.get('phone'),
            email: form.get('email'),
            address: form.get('address'),
          },
          items: cartItems.map((item) => ({ productId: item.productId, quantity: item.quantity })),
        }),
      })
      const result = await response.json() as { order?: { id: string }; redirectUrl?: string; error?: string }
      if (!response.ok) throw new Error(result.error || 'Could not place the order.')
      if (result.redirectUrl) {
        window.location.assign(result.redirectUrl)
        return
      }
      setCartItems([])
      setCheckoutMessage(`Order ${result.order?.id} placed successfully. Our team will contact you for delivery.`)
    } catch (error) {
      setCheckoutMessage(error instanceof Error ? error.message : 'Could not place the order.')
    } finally {
      setCheckoutLoading(false)
    }
  }

  const submitContact = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const formElement = event.currentTarget
    const form = new FormData(formElement)
    setContactLoading(true)
    setContactMessage('')
    try {
      const response = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: form.get('name'),
          email: form.get('email'),
          phone: form.get('phone'),
          message: form.get('message'),
        }),
      })
      const result = await response.json() as { emailSent?: boolean; error?: string }
      if (!response.ok) throw new Error(result.error || 'Could not send your message.')
      formElement.reset()
      if (result.emailSent) {
        setContactMessageKind('success')
        setContactMessage('Thank you. Your message has been sent to our team and saved in the website inbox.')
      } else {
        setContactMessageKind('warning')
        setContactMessage('Your message is saved in the website inbox, but the email notification could not be sent. Please call us if your request is urgent.')
      }
    } catch (error) {
      setContactMessageKind('error')
      setContactMessage(error instanceof Error ? error.message : 'Could not send your message. Please try again.')
    } finally {
      setContactLoading(false)
    }
  }

  const saveProfile = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setProfileSaving(true)
    setProfileError('')
    setProfileMessage('')
    try {
      const response = await fetch('/api/account/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: profileName, phone: profilePhone }),
      })
      const result = await response.json() as { profile?: CustomerProfile; error?: string }
      if (!response.ok || !result.profile) throw new Error(result.error || 'Could not save your profile.')
      const savedProfile = result.profile
      setProfileName(savedProfile.name)
      setProfilePhone(savedProfile.phone)
      setAuthenticatedUser((user) => user ? { ...user, name: savedProfile.name } : user)
      setProfileMessage('Your profile has been saved.')
    } catch (error) {
      setProfileError(error instanceof Error ? error.message : 'Could not save your profile.')
    } finally {
      setProfileSaving(false)
    }
  }

  const uploadProfilePhoto = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget
    const file = input.files?.[0]
    input.value = ''
    if (!file) return

    setProfileSaving(true)
    setProfileError('')
    setProfileMessage('')
    let previewUrl = ''
    try {
      if (!file.type.startsWith('image/') || file.size > 8 * 1024 * 1024) {
        throw new Error('Choose an image smaller than 8 MB.')
      }
      const webpImage = await convertProductImageToWebp(file)
      if (webpImage.size > 2 * 1024 * 1024) {
        throw new Error('The image is too large after compression. Choose a smaller photo.')
      }
      previewUrl = URL.createObjectURL(webpImage)
      setProfilePhotoPreview(previewUrl)
      const response = await fetch('/api/account/profile/photo', {
        method: 'PUT',
        headers: { 'Content-Type': 'image/webp' },
        body: webpImage,
      })
      const result = await response.json() as { profile?: CustomerProfile; error?: string }
      if (!response.ok || !result.profile) throw new Error(result.error || 'Could not upload your profile photo.')
      setProfilePhotoUrl(result.profile.photoUrl)
      setProfilePhotoPreview('')
      setProfileMessage('Your profile photo has been updated.')
      URL.revokeObjectURL(previewUrl)
    } catch (error) {
      if (previewUrl) URL.revokeObjectURL(previewUrl)
      setProfilePhotoPreview('')
      setProfileError(error instanceof Error ? error.message : 'Could not upload your profile photo.')
    } finally {
      setProfileSaving(false)
    }
  }

  const removeProfilePhoto = async () => {
    setProfileSaving(true)
    setProfileError('')
    setProfileMessage('')
    try {
      const response = await fetch('/api/account/profile/photo', { method: 'DELETE' })
      const result = await response.json() as { profile?: CustomerProfile; error?: string }
      if (!response.ok || !result.profile) throw new Error(result.error || 'Could not remove your profile photo.')
      setProfilePhotoUrl(null)
      setProfilePhotoPreview('')
      setProfileMessage('Your profile photo has been removed.')
    } catch (error) {
      setProfileError(error instanceof Error ? error.message : 'Could not remove your profile photo.')
    } finally {
      setProfileSaving(false)
    }
  }

  const signOut = async () => {
    try {
      const response = await fetch('/api/auth/logout', { method: 'POST' })
      if (!response.ok) {
        throw new Error('The sign-in server could not end your session.')
      }
      setAuthenticatedUser(null)
      setAuthMessage('')
      if (route === 'profile') window.location.hash = 'home'
      return true
    } catch (error) {
      setAuthMessage(error instanceof Error ? error.message : 'Could not sign out. Please try again.')
      setLoginOpen(true)
      return false
    }
  }

  const switchAccount = async () => {
    if (await signOut()) setLoginOpen(true)
  }

  return (
    <main className={`${route === 'checkout' ? 'checkout-main' : 'has-mobile-bottom-nav'}`.trim() || undefined}>
      {route !== 'checkout' && (
      <header className="header">
        <a className="brand" href="#home" aria-label="Ekamuthu home">
          <img src="/images/logo-ekamuthu.webp" alt="Ekamuthu" />
        </a>
        <nav className="nav" aria-label="Main navigation">
          <a className={route === 'home' ? 'active' : ''} href="#home">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true"><path d="m3 10 9-7 9 7" /><path d="M5 9v11h14V9M9 20v-6h6v6" /></svg>
            Home
          </a>
          <a className={route === 'shop' ? 'active' : ''} href="#shop">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true"><path d="M5 8h14l1 13H4L5 8Z" /><path d="M9 8V6a3 3 0 0 1 6 0v2" /></svg>
            Shop
          </a>
          <a className={route === 'categories' ? 'active' : ''} href="#categories">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" /></svg>
            Categories
          </a>
          <a className={route === 'story' ? 'active' : ''} href="#story">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 8h.01" /></svg>
            About
          </a>
          <a className={route === 'contact' ? 'active' : ''} href="#contact">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m4 7 8 6 8-6" /></svg>
            Contact
          </a>
        </nav>
        <div className="header-actions">
          {authenticatedUser ? (
            <a className={`account-button account-profile${route === 'profile' ? ' active' : ''}`} href="#profile" aria-label={`Hi, ${profileName || authenticatedUser.name || 'there'}. Open your profile.`} title={`Hi, ${profileName || authenticatedUser.name || 'there'}.`} aria-current={route === 'profile' ? 'page' : undefined}>
              {profilePhotoUrl ? (
                <img className="account-profile-photo" src={profilePhotoUrl} alt="" />
              ) : (
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true"><circle cx="12" cy="8" r="3.5" /><path d="M5.5 20c.7-4 3-6 6.5-6s5.8 2 6.5 6" /></svg>
              )}
            </a>
          ) : (
            <button className="account-button mobile-account-button" onClick={() => setLoginOpen(true)} aria-label="Sign in">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true"><circle cx="12" cy="8" r="3.5" /><path d="M5.5 20c.7-4 3-6 6.5-6s5.8 2 6.5 6" /></svg>
            </button>
          )}
          <button className="cart-button" type="button" aria-label={`Open cart, ${cartCount} items`} onClick={() => setCartOpen(true)}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true"><path d="M3 5h2l2.2 9.2h9.9l2.1-6.7H6.2" /><circle cx="9" cy="19" r="1" /><circle cx="17" cy="19" r="1" /></svg>
            <span className="cart-count">{cartCount}</span>
          </button>
        </div>
      </header>
      )}
      {route === 'profile' && authenticatedUser && (
        <section className={`account-page${accountNavigationMounted ? ' account-navigation-is-open' : ''}`}>
          <div className="account-page-content">
            <div className="account-page-titlebar">
              <div>
                <p>WELCOME BACK</p>
                <h1>Hi, {profileName || authenticatedUser.name || 'there'}!</h1>
                <span>Manage your profile, orders and preferences.</span>
              </div>
            </div>
            <div className="account-tab-layout">
              <button
                ref={accountNavigationToggleRef}
                className="account-navigation-toggle"
                type="button"
                aria-controls="account-sections-navigation"
                aria-expanded={accountNavigationOpen}
                onClick={() => accountNavigationOpen ? closeAccountNavigation() : openAccountNavigation()}
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" /></svg>
                <span>{accountTabLabels[accountTab]}</span>
                <small>Account menu</small>
              </button>
              <button
                className={`account-navigation-backdrop${accountNavigationOpen ? ' open' : ''}`}
                type="button"
                aria-label="Close account menu"
                aria-hidden={!accountNavigationOpen}
                tabIndex={accountNavigationOpen ? 0 : -1}
                onClick={closeAccountNavigation}
              />
              <nav
                ref={accountNavigationRef}
                id="account-sections-navigation"
                className={`account-tab-navigation${accountNavigationOpen ? ' open' : ''}`}
                aria-label="Account sections"
              >
                <div className="account-navigation-mobile-heading">
                  <span>Account sections</span>
                  <button
                    ref={accountNavigationCloseRef}
                    type="button"
                    aria-label="Close account menu"
                    onClick={closeAccountNavigation}
                  >
                    <span aria-hidden="true">×</span>
                  </button>
                </div>
                {accountTabGroups.map((group) => (
                  <div className="account-tab-group" key={group.heading}>
                    <p>{group.heading}</p>
                    {group.tabs.map((tab) => (
                      <button
                        className={`account-tab-button${accountTab === tab.id ? ' active' : ''}${tab.id === 'danger' ? ' danger' : ''}`}
                        type="button"
                        key={tab.id}
                        aria-current={accountTab === tab.id ? 'page' : undefined}
                        onClick={() => {
                          setAccountTab(tab.id)
                          if (accountNavigationOpen) closeAccountNavigation()
                        }}
                      >
                        <span className="account-tab-icon" aria-hidden="true"><AccountTabIcon tab={tab.id} /></span>
                        <span>{tab.label}</span>
                        {tab.id === 'orders' && customerOrders.length > 0 && <span className="account-tab-count">{customerOrders.length}</span>}
                        {tab.id === 'cancellations' && customerOrders.some((order) => order.status === 'cancelled') && (
                          <span className="account-tab-count">{customerOrders.filter((order) => order.status === 'cancelled').length}</span>
                        )}
                      </button>
                    ))}
                  </div>
                ))}
              </nav>
              <section className="account-tab-panel" aria-label={accountTabLabels[accountTab]} aria-live="polite">
                <div className="account-tab-panel-heading">
                  <div><p>EKAMUTHU ACCOUNT</p><h3>{accountTabLabels[accountTab]}</h3></div>
                  {accountTab === 'orders' && <a href="#shop">Shop rice</a>}
                </div>
                {accountTab === 'profile' && (
                  <>
                    {profileError && <p className="account-profile-feedback error" role="alert">{profileError}</p>}
                    {profileMessage && <p className="account-profile-feedback success" role="status">{profileMessage}</p>}
                    {profileLoading ? (
                      <p className="account-profile-loading" role="status">Loading your profile...</p>
                    ) : (
                      <>
                        <div className="account-profile-editor">
                          <div className="account-photo-editor">
                            <div className="account-photo-preview">
                              {profilePhotoPreview || profilePhotoUrl ? (
                                <img src={profilePhotoPreview || profilePhotoUrl || ''} alt={`${profileName || 'Your'} profile`} />
                              ) : (
                                <span>{(profileName || authenticatedUser.email).slice(0, 1).toUpperCase()}</span>
                              )}
                            </div>
                            <label className={`account-photo-change${profileSaving ? ' disabled' : ''}`}>
                              {profileSaving ? 'Saving...' : 'Change photo'}
                              <input type="file" accept="image/*" onChange={uploadProfilePhoto} disabled={profileSaving} />
                            </label>
                            {profilePhotoUrl && (
                              <button className="account-photo-remove" type="button" onClick={() => void removeProfilePhoto()} disabled={profileSaving}>
                                Remove photo
                              </button>
                            )}
                            <p>JPG, PNG or WebP. Max 2 MB after compression.</p>
                          </div>
                          <form className="account-profile-form" onSubmit={saveProfile}>
                            <label>
                              <span>Full name</span>
                              <input
                                name="name"
                                autoComplete="name"
                                value={profileName}
                                maxLength={100}
                                minLength={2}
                                required
                                disabled={profileSaving}
                                onChange={(event) => {
                                  setProfileName(event.target.value)
                                  setProfileError('')
                                  setProfileMessage('')
                                }}
                              />
                            </label>
                            <label>
                              <span>Email address</span>
                              <input name="email" type="email" value={authenticatedUser.email} readOnly />
                            </label>
                            <label>
                              <span>Phone number</span>
                              <input
                                name="phone"
                                type="tel"
                                autoComplete="tel"
                                value={profilePhone}
                                maxLength={32}
                                placeholder="+94 77 123 4567"
                                disabled={profileSaving}
                                onChange={(event) => {
                                  setProfilePhone(event.target.value)
                                  setProfileError('')
                                  setProfileMessage('')
                                }}
                              />
                            </label>
                            <div className="account-profile-form-meta">
                              <span>{authenticatedUser.isAdmin ? 'Administrator account' : 'Customer account'}</span>
                              <span className={authenticatedUser.emailVerified ? 'account-detail-active' : 'account-detail-unverified'}>
                                <i />{authenticatedUser.emailVerified ? 'Verified email' : 'Unverified email'}
                              </span>
                            </div>
                            <button className="account-profile-save" type="submit" disabled={profileSaving}>
                              {profileSaving ? 'Saving...' : 'Save changes'}
                            </button>
                          </form>
                        </div>
                        <div className="account-profile-footer">
                          <a className="account-contact-support" href="#contact">
                            <span className="account-contact-support-icon" aria-hidden="true">
                              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M20 11.5a7.5 7.5 0 0 1-7.5 7.5H7l-3 2v-5.5A7.5 7.5 0 1 1 20 11.5Z" /><path d="M8 11h8M8 14h5" /></svg>
                            </span>
                            <span className="account-contact-support-copy">
                              <strong>Contact support</strong>
                              <small>Need help with your account? We are here to help.</small>
                            </span>
                          </a>
                        </div>
                      </>
                    )}
                  </>
                )}
                {accountTab === 'danger' && (
                  <div className="account-danger-panel">
                    <span className="account-danger-icon" aria-hidden="true">!</span>
                    <div className="account-danger-copy">
                      <p>SESSION ACTION</p>
                      <h4>Sign out of Ekamuthu</h4>
                      <span>This ends your current session on this device. Your profile and order history will remain safe.</span>
                    </div>
                    <button className="account-signout-button" type="button" onClick={() => void signOut()}>
                      Sign out
                    </button>
                  </div>
                )}
                {accountTab === 'orders' && (
                  <AccountOrders
                    orders={customerOrders}
                    loading={customerOrdersLoading}
                    error={customerOrdersError}
                    emailVerified={authenticatedUser.emailVerified === true}
                    emptyTitle="Your rice journey starts here"
                    emptyMessage="Your recent purchases will appear here once you place an order."
                    onSwitchAccount={() => void switchAccount()}
                  />
                )}
                {accountTab === 'cancellations' && (
                  <AccountOrders
                    orders={customerOrders.filter((order) => order.status === 'cancelled')}
                    loading={customerOrdersLoading}
                    error={customerOrdersError}
                    emailVerified={authenticatedUser.emailVerified === true}
                    emptyTitle="No cancelled orders"
                    emptyMessage="Any cancelled orders associated with your account will be listed here."
                    emptyLink="#contact"
                    emptyLinkLabel="Contact support"
                    onSwitchAccount={() => void switchAccount()}
                  />
                )}
                {accountTab === 'addresses' && (
                  <div className="account-feature-panel">
                    <span className="account-feature-icon" aria-hidden="true">
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
                        <path d="M12 21s6-5.2 6-11a6 6 0 1 0-12 0c0 5.8 6 11 6 11Z" />
                        <circle cx="12" cy="10" r="2" />
                      </svg>
                    </span>
                    <h4>Delivery addresses</h4>
                    <p>Delivery details are collected securely at checkout. Saved address book entries are not available yet.</p>
                    <a href="#shop">Continue shopping</a>
                  </div>
                )}
                {accountTab === 'payments' && (
                  <div className="account-option-grid">
                    <article className="account-option-card">
                      <span className="account-feature-icon" aria-hidden="true">◈</span>
                      <div><h4>OnePay online payment</h4><p>Pay securely online during checkout.</p></div>
                      <span className="account-option-badge">Secure</span>
                    </article>
                    <p className="account-feature-note">Payment details are never stored in your account.</p>
                  </div>
                )}
                {accountTab === 'points' && (
                  <div className="account-feature-panel">
                    <span className="account-feature-icon" aria-hidden="true">✦</span>
                    <h4>Rewards are not active yet</h4>
                    <p>Ekamuthu does not currently have a points or rewards programme, so no points balance is being tracked.</p>
                    <a href="#shop">Explore our rice</a>
                  </div>
                )}
                {accountTab === 'returns' && (
                  <div className="account-feature-panel">
                    <span className="account-feature-icon" aria-hidden="true">↩</span>
                    <h4>Need help with an order?</h4>
                    <p>Return requests are handled by our support team and are not submitted through this page yet.</p>
                    <a href="#contact">Contact support</a>
                  </div>
                )}
                {accountTab === 'reviews' && (
                  <div className="account-feature-panel">
                    <span className="account-feature-icon" aria-hidden="true">☆</span>
                    <h4>Reviews are coming soon</h4>
                    <p>Product reviews are not enabled yet. Visit the shop to explore our rice range.</p>
                    <a href="#shop">Browse rice</a>
                  </div>
                )}
              </section>
            </div>
          </div>
        </section>
      )}
      {route === 'home' && (
        <>
          <section className="hero" id="top">
            <div className="hero-slideshow" role="region" aria-roledescription="carousel" aria-label="Ekamuthu rice highlights">
              {heroSlides.map((slide, index) => (
                <img
                  key={slide.image}
                  className={`hero-slide${heroSlide === index ? ' active' : ''}`}
                  src={slide.image}
                  alt={slide.alt}
                  aria-hidden={heroSlide !== index}
                />
              ))}
            </div>
            <div className="hero-copy">
              <div className="hero-tag">Where tradition meets</div>
              <h1 data-typewriter aria-label="Pure heritage in every grain.">
                <TypewriterText text="Pure heritage" />
                <br />
                <span><TypewriterText text="in every grain." startAt={14} /></span>
              </h1>
              <p className="hero-description">
                Discover the authentic taste and rich nutrition of Sri Lanka’s finest traditional rice, sustainably harvested and delivered fresh to your doorstep.
              </p>
              <div className="hero-actions">
                <a className="hero-primary" href="#shop">Shop now <span>↗</span></a>
                <a className="hero-secondary" href="#categories">Explore categories</a>
              </div>
              <div className="hero-trust">
                <div><strong>100% Sri Lankan</strong><span>Locally grown rice</span></div>
                <div><strong>12 months</strong><span>Shelf life</span></div>
                <div><strong>OnePay</strong><span>Secure online payment</span></div>
              </div>
            </div>
            <div className="hero-slide-controls" aria-label="Slideshow controls">
              {heroSlides.map((slide, index) => (
                <button
                  key={slide.image}
                  className={`hero-slide-dot${heroSlide === index ? ' active' : ''}`}
                  type="button"
                  aria-label={`Show slide ${index + 1}`}
                  aria-pressed={heroSlide === index}
                  onClick={() => setHeroSlide(index)}
                />
              ))}
              <button
                className="hero-slide-toggle"
                type="button"
                aria-label={heroSlideshowPaused ? 'Resume slideshow' : 'Pause slideshow'}
                onClick={() => setHeroSlideshowPaused((paused) => !paused)}
              >
                {heroSlideshowPaused ? (
                  <svg className="hero-play-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z" /></svg>
                ) : (
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14M16 5v14" /></svg>
                )}
              </button>
            </div>
            <a className="hero-feature-card" href="#shop">
              <div className="hero-feature-image">
                <img src={catalogProducts[0]?.image || products[0].image} alt={catalogProducts[0]?.name || products[0].name} />
              </div>
              <div className="hero-feature-info">
                <span>Featured rice</span>
                <strong>Lanka Basmathi</strong>
                <small>5kg · Rs. 1,800</small>
              </div>
            </a>
          </section>
          <section className="intro" data-reveal>
            <p className="eyebrow dark">Our promise</p>
            <h2 data-typewriter aria-label="Pure heritage in every grain."><TypewriterText text="Pure heritage in every grain." /></h2>
            <p className="intro-text">Discover authentic rice grown and sourced in Sri Lanka—from fragrant Suwandel to traditional Kurulu Thuda and Kalu Hineti, alongside Lanka Basmathi Kekulu rice.</p>
          </section>
          <section className="shop-section" data-reveal>
            <div className="section-heading">
              <div><p className="eyebrow dark">Ekamuthu rice</p><h2 data-typewriter aria-label="Our best-selling rice"><TypewriterText text="Our best-selling rice" /></h2></div>
              <a href="#collection">View all <span>↗</span></a>
            </div>
            <div className="product-grid">
              {catalogProducts.map((product) => (
                <article className="product-card" data-reveal key={product.name}>
                  <a className="product-image" href={`#product/${product.id}`} aria-label={`View ${product.name}`}>
                    <span className="product-category">{product.origin || 'Sri Lankan rice'}</span>
                    <img src={product.image} alt={product.name} />
                  </a>
                  <div className="product-info">
                    <div className="product-title-row">
                      <h3 data-typewriter aria-label={product.name}><TypewriterText text={product.name} /></h3>
                      <strong className="product-price">{product.price}</strong>
                    </div>
                    <p>{product.description || product.detail}</p>
                    <div className="product-tags" aria-label="Product details">
                      <span>{product.detail.split(' · ')[0]}</span>
                      {product.detail.includes('Suwandel') || product.detail.includes('Kekulu') ? null : <span>Traditional</span>}
                      <span>{product.origin || 'Sri Lanka'}</span>
                    </div>
                    <button className="product-card-add" type="button" onClick={() => addToCart(product.id, product.id === 'lanka-basmathi-kekulu' ? 1 : 3)}>
                      <span aria-hidden="true">🛒</span> Add to cart
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </section>
          <section className="feature" data-reveal>
            <div className="feature-image"><img src={heroImage} alt="Ekamuthu rice products at a Sri Lankan shop" /></div>
            <div className="feature-copy">
              <p className="eyebrow">From farm to table</p>
              <h2 data-typewriter aria-label="A better grain for every meal.">
                <TypewriterText text="A better grain" />
                <br />
                <TypewriterText text="for every meal." startAt={15} />
              </h2>
              <p>Choose from Lanka Basmathi Kekulu, Kurulu Thuda, Kalu Hineti and Suwandel rice—traditional Sri Lankan grains selected for their taste, aroma and heritage.</p>
              <a className="text-link" href="#story">Our story <span>↗</span></a>
            </div>
          </section>
          <section className="partners-section" data-reveal>
            <p className="partners-kicker">Distribution network</p>
            <h2 data-typewriter aria-label="Available across our outlets"><TypewriterText text="Available across our outlets" /></h2>
            <div className="partners-grid" aria-label="Ekamuthu outlets and payment partners">
              <div className="partner-card partner-location">
                <img src="/images/Athukorala Logo Kegalle.png" alt="Athukorala, Kegalle" />
                <span>Kegalle</span>
              </div>
              <div className="partner-card partner-location">
                <img src="/images/ODETA LOGO MAWANELLA.png" alt="ODETA, Mawanella" />
                <span>Mawanella</span>
              </div>
            </div>
          </section>
        </>
      )}

      {route.startsWith('product/') && (() => {
        const product = catalogProducts.find((item) => item.id === route.split('/')[1])
        if (!product) return <section className="catalog-page" data-reveal><h1 data-typewriter aria-label="Product not found"><TypewriterText text="Product not found." /></h1></section>
        const minimum = product.id === 'lanka-basmathi-kekulu' ? 1 : 3
        const gallery = [product.image, '/images/hero-rice-shop.webp', '/images/journal-family-table.webp']
        return (
          <div className="product-page-wrap">
            <nav className="product-breadcrumb" aria-label="Breadcrumb">
              <a href="#home">Home</a><span>/</span><a href="#shop">Shop</a><span>/</span><strong>{product.name}</strong>
            </nav>
            <section className="product-page">
              <div className="product-gallery" data-reveal>
                <div className="product-thumbnails">
                  {gallery.map((image, index) => (
                    <button
                      type="button"
                      className={detailImage === image ? 'active' : ''}
                      key={`${image}-${index}`}
                      onClick={() => setDetailImage(image)}
                      aria-label={`View product image ${index + 1}`}
                    >
                      <img src={image} alt="" />
                    </button>
                  ))}
                </div>
                <div className="product-main-image"><img src={detailImage || product.image} alt={product.name} /></div>
              </div>
              <div className="product-detail" data-reveal>
                <p className="eyebrow dark">Product ID · {product.id}</p>
                <h1 data-typewriter aria-label={product.name}><TypewriterText text={product.name} /></h1>
                <div className="product-rating"><span>★★★★★</span><small>Be the first to review</small></div>
                <strong className="product-detail-price">{product.price}</strong>
                <p className="product-short-detail">{product.detail}</p>
                <div className="product-option-row">
                  <div>
                    <span className="product-option-label">Pack size</span>
                    <div className="pack-options">
                      {product.id === 'lanka-basmathi-kekulu'
                        ? <button type="button" className="active">5 kg</button>
                        : <><button type="button" className="active">1 kg</button><button type="button">3 kg</button><button type="button">5 kg</button></>}
                    </div>
                  </div>
                  <div>
                    <span className="product-option-label">Quantity</span>
                    <div className="quantity-picker">
                      <button type="button" aria-label="Decrease quantity" onClick={() => setDetailQuantity((quantity) => Math.max(minimum, quantity - 1))}>−</button>
                      <span>{detailQuantity}</span>
                      <button type="button" aria-label="Increase quantity" onClick={() => setDetailQuantity((quantity) => quantity + 1)}>＋</button>
                    </div>
                  </div>
                </div>
                <div className="product-purchase-actions">
                  <button className="product-buy" type="button" onClick={() => addToCart(product.id, detailQuantity)}>Add to cart</button>
                  <button className="product-buy-secondary" type="button" onClick={() => buyNow(product.id, detailQuantity)}>Buy now</button>
                </div>
                <div className="product-meta">
                  <span><strong>SKU</strong> EK-{product.id.toUpperCase().slice(0, 12)}</span>
                  <span><strong>Stock</strong> Available</span>
                </div>
              </div>
            </section>
            <nav className="product-detail-tabs" aria-label="Product sections">
              <a href="#details" className="active">Details</a>
              <a href="#reviews">Reviews</a>
            </nav>
            <section className="product-information" id="details">
              <div className="product-description">
                <p className="eyebrow dark">Product details</p>
                <h2 data-typewriter aria-label="Description"><TypewriterText text="Description" /></h2>
                <p>{product.description || 'Authentic Sri Lankan rice, carefully packed for freshness.'}</p>
              </div>
              <table>
                <tbody>
                  <tr><th>Product ID</th><td>{product.id}</td></tr>
                  <tr><th>Origin</th><td>{product.origin || 'Sri Lanka'}</td></tr>
                  <tr><th>Pack details</th><td>{product.detail}</td></tr>
                  <tr><th>Minimum quantity</th><td>{minimum} {product.id === 'lanka-basmathi-kekulu' ? 'bag' : 'kg'}</td></tr>
                  <tr><th>Shelf life</th><td>12 months</td></tr>
                </tbody>
              </table>
            </section>
            <section className="product-reviews" id="reviews" data-reveal>
              <div className="product-review-heading">
                <div><p className="eyebrow dark">Customer reviews</p><h2 data-typewriter aria-label="Reviews"><TypewriterText text="Reviews" /></h2></div>
                <strong>Be the first to review</strong>
              </div>
              <div className="product-review-empty">
                <span>★★★★★</span>
                <p>No reviews yet. Share your experience with this rice.</p>
              </div>
            </section>
            <section className="related-products" data-reveal>
              <div className="related-heading"><p className="eyebrow dark">You may also like</p><h2 data-typewriter aria-label="Related rice"><TypewriterText text="Related rice" /></h2></div>
              <div className="product-grid">
                {catalogProducts.filter((item) => item.id !== product.id).slice(0, 4).map((related) => (
                  <article className="product-card" data-reveal key={related.id}>
                    <a className="product-image" href={`#product/${related.id}`}>
                      <span className="product-category">{related.origin || 'Sri Lankan rice'}</span>
                      <img src={related.image} alt={related.name} />
                    </a>
                    <div className="product-info">
                      <div className="product-title-row">
                        <h3 data-typewriter aria-label={related.name}><TypewriterText text={related.name} /></h3>
                        <strong className="product-price">{related.price}</strong>
                      </div>
                      <p>{related.detail}</p>
                      <button className="product-card-add" type="button" onClick={() => addToCart(related.id, related.id === 'lanka-basmathi-kekulu' ? 1 : 3)}>
                        <span aria-hidden="true">🛒</span> Add to cart
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            </section>
            <section className="product-benefits" data-reveal>
              <div><strong>Free delivery</strong><span>Islandwide delivery</span></div>
              <div><strong>Secure payment</strong><span>OnePay at checkout</span></div>
              <div><strong>Freshly packed</strong><span>Shelf life 12 months</span></div>
            </section>
          </div>
        )
      })()}

      {route === 'categories' && (
        <section className="categories-page">
          <div className="catalog-hero" data-reveal>
            <p className="eyebrow dark">Browse by grain</p>
            <h1 data-typewriter aria-label="Rice categories."><TypewriterText text="Rice categories." /></h1>
          </div>
          <div className="category-grid">
            {[
              ['Lanka Basmathi Kekulu', 'Long-grain raw white rice · 5kg', catalogProducts[0]?.image || products[0].image],
              ['Kurulu Thuda', 'Traditional red rice · minimum 3kg', catalogProducts[1]?.image || products[1].image],
              ['Kalu Hineti', 'Traditional red rice · minimum 3kg', catalogProducts[2]?.image || products[2].image],
              ['Suwandel', 'Naturally aromatic traditional rice', catalogProducts[3]?.image || products[3].image],
            ].map(([title, detail, image]) => (
              <a className="category-card" data-reveal href="#shop" key={title}>
                <img src={image} alt={title} />
                <div>
                  <h2 data-typewriter aria-label={title}><TypewriterText text={title} /></h2>
                  <p>{detail}</p>
                  <span>Shop now ↗</span>
                </div>
              </a>
            ))}
          </div>
        </section>
      )}

      {(route === 'shop' || route === 'collection') && (
        <section className="catalog-page">
          <div className="catalog-hero" data-reveal>
            <p className="eyebrow dark">{route === 'shop' ? 'The rice pantry' : 'Explore our range'}</p>
            <h1
              data-typewriter
              aria-label={route === 'shop' ? 'Shop premium rice.' : 'Our rice collection.'}
            >
              <TypewriterText text={route === 'shop' ? 'Shop premium rice.' : 'Our rice collection.'} />
            </h1>
            {route === 'shop' && <p className="catalog-origin-note">All products are grown and sourced in Sri Lanka.</p>}
          </div>
          <div className="catalog-toolbar">
            <span>{normalizedShopSearch ? `${filteredProducts.length} results` : `${catalogProducts.length} products`}</span>
            <form
              className="catalog-search"
              role="search"
              onSubmit={(event) => event.preventDefault()}
            >
              <span aria-hidden="true">⌕</span>
              <input
                type="search"
                value={shopSearch}
                onChange={(event) => setShopSearch(event.target.value)}
                onInput={(event) => setShopSearch(event.currentTarget.value)}
                placeholder="Search rice"
                aria-label="Search rice products"
              />
              {shopSearch && (
                <button type="button" className="catalog-search-clear" onClick={() => setShopSearch('')} aria-label="Clear search">×</button>
              )}
            </form>
          </div>
          <div className="product-grid catalog-grid">
            {filteredProducts.length > 0 ? filteredProducts.map((product) => (
              <article className="product-card" data-reveal key={product.name}>
                <a className="product-image" href={`#product/${product.id}`} aria-label={`View ${product.name}`}>
                  <span className="product-category">{product.origin || 'Sri Lankan rice'}</span>
                  <img src={product.image} alt={product.name} />
                </a>
                <div className="product-info">
                  <div className="product-title-row">
                    <h3 data-typewriter aria-label={product.name}><TypewriterText text={product.name} /></h3>
                    <strong className="product-price">{product.price}</strong>
                  </div>
                  <p>{product.description || product.detail}</p>
                  <div className="product-tags" aria-label="Product details">
                    <span>{product.detail.split(' · ')[0]}</span>
                    {product.detail.includes('Suwandel') || product.detail.includes('Kekulu') ? null : <span>Traditional</span>}
                    <span>{product.origin || 'Sri Lanka'}</span>
                  </div>
                  <button className="product-card-add" type="button" onClick={() => addToCart(product.id, product.id === 'lanka-basmathi-kekulu' ? 1 : 3)}>
                    <span aria-hidden="true">🛒</span> Add to cart
                  </button>
                </div>
              </article>
            )) : (
              <div className="catalog-no-results">
                <strong>No rice found</strong>
                <span>Try a different name or variety.</span>
                <button type="button" onClick={() => setShopSearch('')}>Clear search</button>
              </div>
            )}
          </div>
        </section>
      )}

      {route === 'payment-result' && (
        <section className="checkout-page">
          <div>
            <p className="eyebrow dark">OnePay payment</p>
            <h1 data-typewriter aria-label="Payment result"><TypewriterText text="Payment result" /></h1>
            <p role="status">{paymentStatus.loading ? 'Verifying payment…' : paymentStatus.message}</p>
            <a className="product-buy-secondary" href="#shop">Return to shop</a>
          </div>
        </section>
      )}

      {route === 'contact' && (
        <section className="contact-page">
          <div className="contact-intro" data-reveal>
            <p className="eyebrow dark">We are here to help</p>
            <h1 data-typewriter aria-label="Get in touch"><TypewriterText text="Get in touch" /></h1>
            <p>Questions about our rice, an order, or delivery? Send a message and our team will get back to you.</p>
          </div>
          <div className="contact-layout">
            <form className="contact-form" data-reveal onSubmit={submitContact}>
              <label>
                <span>Your name</span>
                <input name="name" autoComplete="name" maxLength={100} required />
              </label>
              <label>
                <span>Email address</span>
                <input name="email" type="email" autoComplete="email" maxLength={254} required />
              </label>
              <label>
                <span>Phone number <small>(optional)</small></span>
                <input name="phone" type="tel" autoComplete="tel" maxLength={32} />
              </label>
              <label>
                <span>Your message</span>
                <textarea name="message" rows={6} maxLength={5000} required />
              </label>
              <button type="submit" disabled={contactLoading}>
                {contactLoading ? 'Sending…' : 'Send message ↗'}
              </button>
              {contactMessage && (
                <p className={`contact-feedback ${contactMessageKind}`} role={contactMessageKind === 'error' ? 'alert' : 'status'}>
                  {contactMessage}
                </p>
              )}
            </form>
            <aside className="contact-details" data-reveal>
              <p className="eyebrow dark">Contact details</p>
              <a href="mailto:info@ekamuthustore.lk">info@ekamuthustore.lk</a>
              <a href="tel:+94715175751">+94 71 517 5751</a>
              <a href="https://wa.me/94712175751" target="_blank" rel="noreferrer">Chat on WhatsApp ↗</a>
              <p>Nalaka Senadeera International (Pvt) Ltd<br />No. 17/1, Arambawatta, Dedigama,<br />Nelumdeniya, Sri Lanka</p>
            </aside>
          </div>
        </section>
      )}

      {route === 'checkout' && (
        <section className="checkout-page">
          <div className="checkout-shell">
            <header className="checkout-header">
              <img src="/images/logo-ekamuthu.webp" alt="Ekamuthu Rice" />
              <a href="#shop" aria-label="Return to shop">×</a>
            </header>
            <form className="checkout-form" onSubmit={submitCheckout}>
              <div className="checkout-options">
                <p className="eyebrow dark">Delivery details</p>
                <div className="checkout-fields">
                  <label><span>Name</span><input name="name" required /></label>
                  <label><span>Phone</span><input name="phone" required /></label>
                  <label className="checkout-email"><span>Email</span><input name="email" type="email" /></label>
                  <label className="checkout-address"><span>Delivery address</span><textarea name="address" required /></label>
                </div>

                <fieldset className="payment-options">
                  <legend>Payment method</legend>
                  <div className="payment-option payment-option-selected">
                    <span className="payment-method-icon">◉</span>
                    <strong>Online payment</strong>
                    <small>Secure payment through OnePay</small>
                  </div>
                </fieldset>
                <div className="checkout-security">
                  <div className="checkout-lock" aria-hidden="true">▣</div>
                  <p>Your payment is 100% safe and secure. We use encryption to protect your data and work only with verified payment gateways.</p>
                </div>
              </div>

              <aside className="checkout-summary">
                <p className="checkout-summary-label">Total price</p>
                <strong className="checkout-total">Rs. {(checkoutQuote?.total || 0).toLocaleString('en-LK')}</strong>
                <div className="checkout-line-items">
                  {cartItems.map((item) => {
                    const product = catalogProducts.find((entry) => entry.id === item.productId)
                    if (!product) return null
                    const unitPrice = Number(product.price.replace(/[^\d]/g, ''))
                    return (
                      <div key={item.productId}>
                        <span>{product.name.replace('Ekamuthu ', '')}<small>{item.quantity} {item.productId === 'lanka-basmathi-kekulu' ? 'bag' : 'kg'}</small></span>
                        <strong>Rs. {(unitPrice * item.quantity).toLocaleString('en-LK')}</strong>
                      </div>
                    )
                  })}
                  {checkoutQuote?.packingFee ? <div><span>Packing fee</span><strong>Rs. {checkoutQuote.packingFee.toLocaleString('en-LK')}</strong></div> : null}
                  {checkoutQuote?.deliveryFee ? <div><span>Delivery fee</span><strong>Rs. {checkoutQuote.deliveryFee.toLocaleString('en-LK')}</strong></div> : null}
                </div>
                <button type="submit" disabled={checkoutLoading || cartItems.length === 0}>
                  {checkoutLoading ? 'Processing…' : 'Place order'}
                </button>
                {checkoutMessage && <p className="checkout-message" role="status">{checkoutMessage}</p>}
              </aside>
            </form>
          </div>
        </section>
      )}

      {route === 'story' && (
        <section className="story-page">
          <div className="story-hero" data-reveal>
            <p className="eyebrow">Our story</p>
            <h1 data-typewriter aria-label="Where tradition meets every grain.">
              <TypewriterText text="Where tradition" />
              <br />
              <TypewriterText text="meets every grain." startAt={16} />
            </h1>
          </div>
          <div className="story-content" data-reveal>
            <img src={heroImage} alt="Ekamuthu rice products at a Sri Lankan shop" />
            <div>
              <p className="eyebrow dark">Ekamuthu · Sri Lanka</p>
              <h2 data-typewriter aria-label="Pure heritage in every grain."><TypewriterText text="Pure heritage in every grain." /></h2>
              <p>Ekamuthu brings together some of Sri Lanka’s most loved rice varieties: Lanka Basmathi Kekulu, Kurulu Thuda, Kalu Hineti and naturally aromatic Suwandel.</p>
              <p>Our traditional rice is listed with a 12-month shelf life. See each product for its pack size, minimum order and packaging details.</p>
            </div>
          </div>
        </section>
      )}

      {route === 'journal' && (
        <section className="journal-page">
          <div className="journal-heading" data-reveal>
            <p className="eyebrow dark">Journal</p>
            <h1 data-typewriter aria-label="Field notes."><TypewriterText text="Field notes." /></h1>
          </div>
          <div className="journal-grid">
            {[
              ['A guide to traditional rice', '/images/journal-traditional-rice.webp'],
              ['From field to family table', '/images/journal-family-table.webp'],
              ['How to store rice fresh', '/images/journal-store-rice.webp'],
            ].map(([title, image], index) => (
              <article className="journal-card" data-reveal key={title}>
                <img src={image} alt={title} />
                <p>FIELD NOTE 0{index + 1}</p>
                <h2 data-typewriter aria-label={title}><TypewriterText text={title} /></h2>
                <a href="#journal">Read story <span>↗</span></a>
              </article>
            ))}
          </div>
        </section>
      )}

      {(route === 'home' || route === 'categories' || route === 'story') && (
      <section className="newsletter" data-reveal>
        <p className="eyebrow dark">Fresh rice offers</p>
        <h2 data-typewriter aria-label="Receive pantry updates."><TypewriterText text="Receive pantry updates." /></h2>
        <form onSubmit={(event) => event.preventDefault()}>
          <label className="sr-only" htmlFor="email">Email address</label>
          <input id="email" type="email" placeholder="Email address" required />
          <button type="submit">Subscribe ↗</button>
        </form>
      </section>
      )}

      {route !== 'checkout' && (
      <footer className={`footer${hasPrimaryMobileNavigation ? '' : ' footer-secondary-route'}`}>
        <div className="footer-brand">
          <a href="#home" aria-label="Ekamuthu home">
            <img src="/images/logo-ekamuthu.webp" alt="Ekamuthu" />
          </a>
          <p>Discover the authentic taste and rich nutrition of Sri Lanka’s finest traditional rice.</p>
        </div>
        <div className="footer-links">
          <div>
            <p>Explore</p>
            <a href="#home">Home</a>
            <a href="#shop">Shop</a>
            <a href="#categories">Categories</a>
            <a href="#story">About</a>
            <a href="#contact">Contact us</a>
          </div>
          <div>
            <p>Contact</p>
            <a href="mailto:info@ekamuthustore.lk">info@ekamuthustore.lk</a>
            <a href="tel:+94715175751">+94 71 517 5751</a>
            <a href="https://wa.me/94712175751" target="_blank" rel="noreferrer">WhatsApp us</a>
            <span>Nalaka Senadeera International (Pvt) Ltd<br />No. 17/1, Arambawatta, Dedigama,<br />Nelumdeniya, Sri Lanka</span>
          </div>
        </div>
        <div className="footer-bottom">
          <span>© 2026 Nalaka Senadeera International (Pvt) Ltd. All rights reserved.</span>
          <span><b><i>Developed by :<span><a href="https://nimesha-mihiranga.web.app/" target="_blank" rel="noreferrer">Nimesha Mihiranga</a></span></i></b></span>
        </div>
      </footer>
      )}

      {loginOpen && (
        <div className="login-backdrop" onClick={() => setLoginOpen(false)}>
          <section className="login-modal" onClick={(event) => event.stopPropagation()} aria-label="Sign in">
            <button className="login-close" aria-label="Close login" onClick={() => setLoginOpen(false)}>×</button>
            <div className="login-visual">
              <div className="login-visual-shade" />
              <img className="login-visual-logo" src="/images/logo-ekamuthu.webp" alt="Ekamuthu Rice" />
              <div className="login-visual-copy">
                <p>EKAMUTHU RICE</p>
                <h3>From our fields<br />to your table.</h3>
              </div>
            </div>
            <div className="login-form-panel">
              <div
                className={`login-mode-content ${creatingAccount ? 'is-create' : 'is-signin'}`}
                key={creatingAccount ? 'create-account' : 'sign-in'}
              >
              <p className="eyebrow dark">{creatingAccount ? 'Join Ekamuthu' : 'Welcome to Ekamuthu'}</p>
              <h2 data-typewriter aria-label={creatingAccount ? 'Create your account' : 'Sign in to your account'}>
                <TypewriterText text={creatingAccount ? 'Create your account' : 'Sign in to your account'} />
              </h2>
              <form className="password-login-form" onSubmit={submitPasswordLogin}>
                {creatingAccount ? (
                  <>
                    <div className="floating-field">
                      <input id="register-name" value={registerName} onChange={(event) => setRegisterName(event.target.value)} placeholder=" " autoComplete="name" required />
                      <label htmlFor="register-name">Full name</label>
                    </div>
                    <div className="floating-field">
                      <input id="register-email" type="email" value={registerEmail} onChange={(event) => setRegisterEmail(event.target.value)} placeholder=" " autoComplete="email" required />
                      <label htmlFor="register-email">Email</label>
                    </div>
                    <div className="floating-field">
                      <input id="register-username" value={registerUsername} onChange={(event) => setRegisterUsername(event.target.value)} placeholder=" " autoComplete="username" required />
                      <label htmlFor="register-username">Username</label>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="floating-field">
                      <input
                        id="login-identifier"
                        name="identifier"
                        type="text"
                        autoComplete="username"
                        value={loginIdentifier}
                        onChange={(event) => setLoginIdentifier(event.target.value)}
                        placeholder=" "
                        required
                      />
                      <label htmlFor="login-identifier">Email or username</label>
                    </div>
                  </>
                )}
                <div className="floating-field">
                  <input
                    id="login-password"
                    name="password"
                    type="password"
                    autoComplete="current-password"
                    value={loginPassword}
                    onChange={(event) => setLoginPassword(event.target.value)}
                    placeholder=" "
                    required
                  />
                  <label htmlFor="login-password">Password</label>
                </div>
                <button type="submit" disabled={authLoading}>{creatingAccount ? 'Create account' : 'Sign in'}</button>
              </form>
              <button
                className="account-mode-switch"
                type="button"
                onClick={() => {
                  setCreatingAccount((current) => !current)
                  setAuthMessage('')
                }}
              >
                {creatingAccount ? (
                  <>
                    <span className="account-mode-prompt">Already have an account?</span>
                    <span className="account-mode-action">Sign in</span>
                  </>
                ) : (
                  <>
                    <span className="account-mode-prompt">New here?</span>
                    <span className="account-mode-action">Create an account</span>
                  </>
                )}
              </button>
              <div className="login-divider"><span>or</span></div>
              <button className="firebase-google-button" type="button" onClick={() => void signInWithFirebaseGoogle()} disabled={authLoading}>
                <img className="google-mark" src="/images/google-logo.svg" alt="" />
                Continue with Google
              </button>
              {authLoading && <p className="auth-progress" role="status">Signing you in…</p>}
              {authMessage && <p className="auth-message" role="alert">{authMessage}</p>}
              <p className="auth-demo-note">Google and password sign-in sessions are stored in an HTTP-only cookie.</p>
              </div>
            </div>
          </section>
        </div>
      )}

      {cartOpen && (
        <div className="cart-backdrop" onClick={() => setCartOpen(false)}>
          <aside className="cart-drawer" onClick={(event) => event.stopPropagation()}>
            <div className="cart-heading">
              <h2>Your cart ({cartCount})</h2>
              <button aria-label="Close cart" onClick={() => setCartOpen(false)}>×</button>
            </div>
            {cartCount === 0 ? (
              <p className="cart-empty">Your cart is currently empty.</p>
            ) : (
              <div className="cart-items">
                {cartItems.map((item) => {
                  const product = catalogProducts.find((entry) => entry.id === item.productId)
                  if (!product) return null
                  return (
                    <div className="cart-item" key={item.productId}>
                      <img src={product.image} alt="" />
                      <div><strong>{product.name}</strong><span>{item.quantity} {item.productId === 'lanka-basmathi-kekulu' ? 'bag' : 'kg'}</span></div>
                      <button type="button" aria-label={`Remove ${product.name}`} onClick={() => setCartItems((current) => current.filter((entry) => entry.productId !== item.productId))}>×</button>
                    </div>
                  )
                })}
              </div>
            )}
            {cartCount > 0
              ? <a className="checkout" href="#checkout" onClick={() => setCartOpen(false)}>Continue to checkout</a>
              : <button className="checkout" onClick={() => setCartOpen(false)}>Continue shopping</button>}
          </aside>
        </div>
      )}

      {route !== 'checkout' && (
        <nav className="mobile-bottom-nav" aria-label="Mobile navigation">
          <a className={route === 'home' ? 'active' : ''} href="#home" aria-label="Home">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true"><path d="m3 10 9-7 9 7" /><path d="M5 9v11h14V9M9 20v-6h6v6" /></svg>
            <span>Home</span>
          </a>
          <a className={route === 'shop' || route === 'collection' ? 'active' : ''} href="#shop" aria-label="Shop">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true"><path d="M5 8h14l1 13H4L5 8Z" /><path d="M9 8V6a3 3 0 0 1 6 0v2" /></svg>
            <span>Shop</span>
          </a>
          <a className={route === 'categories' ? 'active' : ''} href="#categories" aria-label="Categories">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" /></svg>
            <span>Categories</span>
          </a>
          <a className={route === 'story' ? 'active' : ''} href="#story" aria-label="About">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 8h.01" /></svg>
            <span>About</span>
          </a>
          <a className={route === 'contact' ? 'active' : ''} href="#contact" aria-label="Contact">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m4 7 8 6 8-6" /></svg>
            <span>Contact</span>
          </a>
          {authenticatedUser ? (
            <a className="mobile-profile-button" href="#profile" aria-label="My profile">
              {profilePhotoUrl ? (
                <img className="mobile-profile-avatar" src={profilePhotoUrl} alt="" />
              ) : (
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true"><circle cx="12" cy="8" r="3.5" /><path d="M5.5 20c.7-4 3-6 6.5-6s5.8 2 6.5 6" /></svg>
              )}
              <span>Profile</span>
            </a>
          ) : (
            <button className="mobile-profile-button" type="button" onClick={() => setLoginOpen(true)} aria-label="Sign in">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true"><circle cx="12" cy="8" r="3.5" /><path d="M5.5 20c.7-4 3-6 6.5-6s5.8 2 6.5 6" /></svg>
              <span>Sign in</span>
            </button>
          )}
        </nav>
      )}
    </main>
  )
}

export default App
