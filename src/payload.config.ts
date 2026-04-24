import { mongooseAdapter } from '@payloadcms/db-mongodb'
import { ecommercePlugin, USD } from '@payloadcms/plugin-ecommerce'
import { stripeAdapter } from '@payloadcms/plugin-ecommerce/payments/stripe'
import { lexicalEditor } from '@payloadcms/richtext-lexical'
import path from 'path'
import { buildConfig } from 'payload'
import { fileURLToPath } from 'url'
import sharp from 'sharp'

import { Users } from './collections/Users'
import { Media } from './collections/Media'
import { ApiKeys } from './collections/ApiKeys'
import { seed } from './seed'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

export default buildConfig({
  admin: {
    user: Users.slug,
    importMap: {
      baseDir: path.resolve(dirname),
    },
  },
  collections: [Users, Media, ApiKeys],
  editor: lexicalEditor(),
  secret: process.env.PAYLOAD_SECRET || '',
  typescript: {
    outputFile: path.resolve(dirname, 'payload-types.ts'),
  },
  db: mongooseAdapter({
    url: process.env.DATABASE_URI || '',
  }),
  sharp,
  onInit: async (payload) => {
    await seed(payload)
  },
  plugins: [
    ecommercePlugin({
      access: {
        adminOnlyFieldAccess: ({ req }) => Boolean(req.user),
        adminOrPublishedStatus: ({ req }) => {
          if (req.user) {
            return true
          }
          return { _status: { equals: 'published' } }
        },
        customerOnlyFieldAccess: ({ req }) => Boolean(req.user),
        isAdmin: ({ req }) => Boolean(req.user),
        isAuthenticated: ({ req }) => Boolean(req.user),
        isCustomer: ({ req }) => Boolean(req.user),
        isDocumentOwner: ({ req }) => {
          if (req.user) {
            return { customer: { equals: req.user.id } }
          }
          return false
        },
      },
      customers: {
        slug: 'users',
      },
      currencies: {
        supportedCurrencies: [USD],
        defaultCurrency: 'USD',
      },
      products: true,
      transactions: true,
      carts: true,
      orders: true,
      addresses: true,
      payments: {
        paymentMethods: [
          stripeAdapter({
            // Dummy key: the endpoint-level bug we're reproducing happens
            // BEFORE any Stripe API call is made, inside the adapter's
            // customerEmail validation check.
            secretKey: process.env.STRIPE_SECRET_KEY || 'sk_test_dummy_not_a_real_key',
          }),
        ],
      },
    }),
  ],
})
