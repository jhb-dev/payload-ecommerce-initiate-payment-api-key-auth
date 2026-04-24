import type { CollectionConfig } from 'payload'

/**
 * A separate auth collection that uses API keys for machine-to-machine auth.
 * This is distinct from the `users` collection (which the ecommerce plugin
 * treats as the customers collection).
 *
 * When a request authenticates with an API key from this collection, Payload
 * sets `req.user` to the api-keys document — which has NO `email` field.
 *
 * The ecommerce plugin's `initiatePayment` endpoint reads `req.user.email`
 * unconditionally, and its Stripe adapter writes `customer: req.user.id`
 * into the transactions collection — both treat this api-key user as if it
 * were a customer, which is the bug we're reproducing.
 */
export const ApiKeys: CollectionConfig = {
  slug: 'api-keys',
  admin: {
    useAsTitle: 'label',
  },
  auth: {
    useAPIKey: true,
    disableLocalStrategy: true,
  },
  fields: [
    {
      name: 'label',
      type: 'text',
    },
  ],
}
