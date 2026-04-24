import type { Payload } from 'payload'

const SEED_FLAG = 'repro-seeded'
const API_KEY = '00000000-0000-0000-0000-000000000001'

export const seed = async (payload: Payload): Promise<void> => {
  // Idempotency: only seed once
  const existing = await payload.find({
    collection: 'api-keys',
    limit: 1,
  })
  if (existing.docs.length > 0) {
    payload.logger.info(`[${SEED_FLAG}] already seeded — skipping`)
    return
  }

  payload.logger.info(`[${SEED_FLAG}] seeding api-keys doc, product, and cart`)

  // 1. Create an api-keys doc (non-customer auth collection).
  // When a request uses this API key, `req.user` is set to THIS doc — which has no `email`.
  await payload.create({
    collection: 'api-keys',
    data: {
      label: 'Web app integration key',
      enableAPIKey: true,
      apiKey: API_KEY,
    },
  })

  // 2. Create a product with a USD price so the cart can resolve a subtotal.
  const product = await payload.create({
    collection: 'products',
    data: {
      title: 'Test Product',
      _status: 'published',
      enableVariants: false,
      inventory: 100,
      priceInUSD: 1000, // 10 USD in cents
    } as never,
  })

  // 3. Create a guest cart with the product.
  await payload.create({
    collection: 'carts',
    data: {
      currency: 'USD',
      customerEmail: 'guest@example.com',
      subtotal: 1000,
      items: [
        {
          product: product.id,
          quantity: 1,
        },
      ],
    } as never,
  })

  payload.logger.info(
    `[${SEED_FLAG}] seeded. Reproduce by POSTing to /api/payments/stripe/initiate with` +
      ` Authorization: api-keys API-Key ${API_KEY}`,
  )
}
