import { inventory, reference } from '../mocks/inventory'
import { ledger } from '../mocks/store'
import { restInventory } from './inventory'
import type { Session } from './services'
import {
  restCatalog,
  restUsers,
  restWarehouses,
  type AccountInput,
} from './catalog'
import { products, skus } from '../mocks/products'
import { warehouses } from '../mocks/warehouses'
import { users } from '../mocks/users'
import { locationFor, productCode } from '../mocks/catalog'

// Choose an adapter once, never retry a failed REST request against mock data.
export function masterServices(
  source: { mode: 'preview' } | { mode: 'rest'; session: Session },
) {
  if (source.mode === 'preview')
    return {
      mode: source.mode,
      inventory,
      reference,
      products,
      skus,
      warehouses,
      users,
      productCode,
      locationFor,
      hasHistory: (id: string) => ledger.used.has(id),
      createUser: (input: AccountInput) => users.create(input),
    }
  const { session } = source
  const accounts = restUsers(session)
  return {
    mode: source.mode,
    ...restCatalog(session),
    inventory: restInventory(session),
    reference: (id: string) => id,
    warehouses: restWarehouses(session),
    users: accounts,
    productCode: (id: string) => id,
    locationFor: (id: string) => ({
      code: id,
      address: '—',
      active: undefined,
    }),
    // The API decides whether PUT is allowed and returns 409 for a used SKU.
    hasHistory: () => false,
    createUser: (input: AccountInput, form: FormData) =>
      accounts.create({
        ...input,
        password: String(form.get('password') ?? ''),
      }),
  }
}
export const master = masterServices({ mode: 'preview' })
