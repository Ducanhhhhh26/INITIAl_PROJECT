import type { Direction, Movement, StockDocument } from '../api/inventory'
import { pairKey, projectBalances } from '../features/inventory/stock'
import { locations, seedId, skus } from './catalog'

// Opening receipts and subsequent posted lines share the master SKU and warehouse IDs.
// The preview date matches the 14 December snapshot used by the dashboard.
const presets = [
  {
    pairs: 765,
    month: 349,
    week: 182,
    total: 730,
    inbound: 8,
    outbound: 6,
    extraLow: 5,
    extraLines: 30,
  },
  {
    pairs: 421,
    month: 185,
    week: 95,
    total: 410,
    inbound: 5,
    outbound: 4,
    extraLow: 3,
    extraLines: 17,
  },
  {
    pairs: 242,
    month: 121,
    week: 61,
    total: 279,
    inbound: 3,
    outbound: 2,
    extraLow: 2,
    extraLines: 10,
  },
]
type Sample = {
  code: string
  opening: number
  minimum: number
  change: number
  time: string
  po?: boolean
}
const samples: Sample[][] = [
  [
    {
      code: 'CTN-4030',
      opening: 790,
      minimum: 300,
      change: 450,
      time: '14T15:40',
    },
    {
      code: 'TEM-100150',
      opening: 50,
      minimum: 50,
      change: -50,
      time: '14T11:05',
    },
    {
      code: 'ZBR-DS22',
      opening: 9,
      minimum: 10,
      change: -5,
      time: '14T09:50',
    },
  ],
  [
    {
      code: 'BKE-48100',
      opening: 155,
      minimum: 120,
      change: -120,
      time: '14T14:15',
    },
  ],
  [
    {
      code: 'PE-50',
      opening: 204,
      minimum: 80,
      change: 80,
      time: '14T11:20',
      po: true,
    },
    {
      code: 'PLT-1210',
      opening: 22,
      minimum: 30,
      change: -10,
      time: '13T16:45',
    },
  ],
]
export function buildLedger() {
  const documents = new Map<string, StockDocument>()
  const references = new Map<string, string>()
  const counters = new Map<string, number>()
  function issue(prefix: string) {
    const n = (counters.get(prefix) ?? 0) + 1
    counters.set(prefix, n)
    return prefix + '-' + String(n).padStart(3, '0')
  }
  const minimums = new Map<string, number>()
  const movements: Movement[] = []
  const variants = skus.filter((s) => /^SKU-P\d+-/.test(s.code))
  // Use shared SKUs across sites and leave unposted master variants editable.
  let cursor = 0
  for (const [index, config] of presets.entries()) {
    const warehouseId = locations[index].id
    const examples = samples[index]
    const openingCount = config.total - config.month
    const receipts = Array.from(
      { length: openingCount },
      () => [] as { skuId: string; quantity: number }[],
    )
    const pairs: string[] = []
    function document(
      direction: Direction,
      time: string,
      lines: { skuId: string; quantity: number }[],
      example?: Sample,
    ) {
      const number = documents.size + 1
      const id = seedId(10000 + number)
      const postedAt = new Date('2026-' + time + ':00+07:00').toISOString()
      const items = lines.map((line, i) => ({
        ...line,
        id: seedId(20000 + movements.length + i),
      }))
      const day = '2026' + time.slice(0, 5).replace('-', '')
      const documentCode = issue((direction === 'IN' ? 'PN-' : 'PX-') + day)
      const orderCode = example?.po ? issue('PO-' + day) : null
      const source = {
        documentCode,
        orderCode,
        id,
        warehouseId,
        direction,
        status: 'POSTED' as const,
        postedAt,
        version: 1,
        items,
        purchaseOrderId: example?.po ? seedId(40000 + number) : null,
      }
      documents.set(id, source)
      references.set(id, documentCode)
      for (const item of items)
        movements.push({
          id: seedId(30000 + movements.length),
          stockDocumentId: id,
          documentCode,
          orderCode,
          stockDocumentItemId: item.id,
          warehouseId,
          skuId: item.skuId,
          direction,
          quantity: item.quantity,
          postedAt,
        })
    }
    for (let i = 0; i < config.pairs; i++) {
      const sample = examples[i]
      const sku = sample
        ? skus.find((s) => s.code === 'SKU-' + sample.code)!
        : variants[cursor++ % variants.length]
      pairs.push(sku.id)
      const initial =
        sample?.opening ??
        (i < examples.length + config.extraLow
          ? 4
          : i === 10
            ? 5
            : 100 + (i % 300))
      if (i !== 11)
        minimums.set(
          pairKey({ warehouseId, skuId: sku.id }),
          sample?.minimum ?? 5,
        )
      receipts[i % openingCount].push({ skuId: sku.id, quantity: initial })
    }
    receipts.forEach((lines, i) =>
      document(
        'IN',
        '11-' +
          (15 + (i % 15)) +
          'T08:' +
          String(Math.floor(i / 15)).padStart(2, '0'),
        lines,
      ),
    )
    const today = config.inbound + config.outbound
    const todaySamples = examples.filter((s) => s.time.startsWith('14'))
    const weekCount = config.week - examples.length
    const dailyIn =
      config.inbound - todaySamples.filter((s) => s.change > 0).length
    for (let i = 0; i < config.month - examples.length; i++) {
      const day =
        i < today - todaySamples.length
          ? 14
          : i < weekCount
            ? 8 + (i % 6)
            : 1 + (i % 7)
      const direction =
        day === 14 ? (i < dailyIn ? 'IN' : 'OUT') : i % 2 ? 'OUT' : 'IN'
      const lines = [
        {
          skuId: pairs[15 + (i % (pairs.length - 15))],
          quantity: 1 + (i % 15),
        },
      ]
      if (i < config.extraLines)
        lines.push({ skuId: pairs[pairs.length - 1 - i], quantity: 3 })
      document(
        direction,
        '12-' +
          String(day).padStart(2, '0') +
          'T08:' +
          String(i % 60).padStart(2, '0'),
        lines,
      )
    }
    examples.forEach((s, i) =>
      document(
        s.change > 0 ? 'IN' : 'OUT',
        '12-' + s.time,
        [{ skuId: pairs[i], quantity: Math.abs(s.change) }],
        s,
      ),
    )
  }
  movements.sort(
    (a, b) => b.postedAt.localeCompare(a.postedAt) || a.id.localeCompare(b.id),
  )
  const balances = projectBalances(movements, minimums).sort(
    (a, b) =>
      a.warehouseId.localeCompare(b.warehouseId) ||
      a.skuId.localeCompare(b.skuId),
  )
  return {
    documents,
    references,
    movements,
    balances,
    used: new Set(balances.map((b) => b.skuId)),
  }
}
