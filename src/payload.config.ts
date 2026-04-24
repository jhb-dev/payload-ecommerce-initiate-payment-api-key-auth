import { mongooseAdapter } from '@payloadcms/db-mongodb'
import { ecommercePlugin, USD } from '@payloadcms/plugin-ecommerce'
import { lexicalEditor } from '@payloadcms/richtext-lexical'
import path from 'path'
import { buildConfig } from 'payload'
import { fileURLToPath } from 'url'
import sharp from 'sharp'

import { Users } from './collections/Users'
import { Media } from './collections/Media'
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
  collections: [Users, Media],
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
      products: {
        variants: true,
      },
    }),
  ],
})
