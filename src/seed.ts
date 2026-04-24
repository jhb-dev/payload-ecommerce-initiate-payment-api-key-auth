import type { Payload } from 'payload'
import mongoose from 'mongoose'

const SEED_FLAG = 'repro-seeded'

export const seed = async (payload: Payload): Promise<void> => {
  // Idempotency: only seed once
  const existingProducts = await payload.find({
    collection: 'products',
    limit: 1,
  })
  if (existingProducts.docs.length > 0) {
    payload.logger.info(`[${SEED_FLAG}] already seeded — attempting duplicate-check to trigger bug`)
    await triggerBug(payload, existingProducts.docs[0]!.id as string)
    return
  }

  payload.logger.info(`[${SEED_FLAG}] seeding variant types, options, product and legacy variant`)

  const colorType = await payload.create({
    collection: 'variantTypes',
    data: { name: 'color', label: 'Color' },
  })

  const [red, blue] = await Promise.all([
    payload.create({
      collection: 'variantOptions',
      data: { label: 'Red', value: 'red', variantType: colorType.id },
    }),
    payload.create({
      collection: 'variantOptions',
      data: { label: 'Blue', value: 'blue', variantType: colorType.id },
    }),
  ])

  const product = await payload.create({
    collection: 'products',
    data: {
      variantTypes: [colorType.id],
      enableVariants: true,
    },
  })

  // Create a legitimate variant — this one is valid and will be compared against
  // by the duplicate-check logic when the next variant is created.
  // We also seed a second "legacy" variant that has NO `options` array. In real
  // databases this can happen when variants were created before the `options`
  // field existed (partial migration, imported data, etc.).
  await payload.create({
    collection: 'variants',
    data: {
      product: product.id,
      options: [red.id],
    },
  })

  // Insert a *legacy* variant directly into MongoDB bypassing Payload validation,
  // so the `options` field is entirely missing (undefined). This is the state
  // `validateOptions` fails on.
  const VariantsModel = (payload.db as any).collections.variants
  await VariantsModel.collection.insertOne({
    product:
      typeof product.id === 'string'
        ? new mongoose.Types.ObjectId(product.id)
        : product.id,
    // NOTE: intentionally no `options` field
    createdAt: new Date(),
    updatedAt: new Date(),
  })

  payload.logger.info(`[${SEED_FLAG}] seeded — now triggering duplicate-check`)
  await triggerBug(payload, product.id as string)
}

const triggerBug = async (payload: Payload, productId: string): Promise<void> => {
  // Find the "blue" option to attempt to create a new variant using it.
  const blueOpt = await payload.find({
    collection: 'variantOptions',
    where: { value: { equals: 'blue' } },
    limit: 1,
  })
  if (blueOpt.docs.length === 0) {
    payload.logger.warn('No blue option found — skipping trigger')
    return
  }

  try {
    await payload.create({
      collection: 'variants',
      data: {
        product: productId,
        options: [blueOpt.docs[0]!.id],
      },
    })
    payload.logger.info('🟢 variant created — bug did NOT reproduce')
  } catch (err: any) {
    payload.logger.error('🔴 variant creation threw while validating options:')
    payload.logger.error(err?.stack || err?.message || String(err))
  }
}
