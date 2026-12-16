import type { User, Warehouse, Role } from '../api/catalog'
import type { Product, Sku } from '../api/catalog'
export const seedId = (n: number) =>
  '00000000-0000-4000-8000-' + String(n).padStart(12, '0')
const samples = [
  ['Thùng carton 5 lớp sóng BC', 'Thùng', 'CTN-4030', 'CTN-5040', 'CTN-6040'],
  ['Băng keo đóng hàng OPP', 'Cuộn', 'BKE-48100', 'BKE-50100'],
  ['Tem nhãn nhiệt in mã vận đơn', 'Cuộn', 'TEM-100150', 'TEM-80100'],
  ['Pallet nhựa công nghiệp HDPE', 'Cái', 'PLT-1210', 'PLT-1008'],
  ['Máy quét mã vạch cầm tay Zebra', 'Cái', 'ZBR-DS22'],
  ['Túi niêm phong PE đen (mẫu cũ)', 'Thùng', 'PE-20', 'PE-30'],
  ['Màng PE quấn pallet', 'Cuộn', 'PE-50'],
]
export const products: Product[] = samples.map(([name], i) => ({
  id: seedId(i + 1),
  name,
  version: 0,
}))
export const skus: Sku[] = samples.flatMap(([, unit, ...codes], i) =>
  codes.map((code, j) => ({
    id: seedId(100 + i * 10 + j),
    productId: products[i].id,
    code: 'SKU-' + code,
    ...(i === 0 ? { barcode: 'SF-' + code } : {}),
    unit,
    version: 0,
  })),
)
// Fill the remaining Stitch catalog (42 products, 1,428 SKUs) with deterministic demo variants.
const packaging = [
  'Hộp carton',
  'Khay nhựa',
  'Tấm lót',
  'Túi đóng gói',
  'Thùng nhựa',
  'Nẹp bảo vệ',
  'Tấm xốp',
]
const families = ['tiêu chuẩn', 'chống ẩm', 'chịu lực', 'tái chế', 'xuất khẩu']
for (const kind of packaging) {
  for (const family of families) {
    const index = products.length + 1
    const productId = seedId(index)
    products.push({ id: productId, version: 0, name: kind + ' ' + family })
    const count = index <= 22 ? 41 : 40
    for (let variant = 1; variant <= count; variant++) {
      skus.push({
        id: seedId(1000 + skus.length),
        version: 0,
        productId,
        unit: 'Cái',
        code: 'SKU-P' + index + '-' + String(variant).padStart(3, '0'),
      })
    }
  }
}
export function productCode(id: string) {
  const index = products.findIndex((p) => p.id === id)
  return index < 0 ? id : 'SP-' + String(index + 1).padStart(3, '0')
}
export const roles: Role[] = ['ADMIN', 'MANAGER', 'STAFF']
export const locations = [
  {
    code: 'KHO-HCM-01',
    name: 'Kho Tổng TP.HCM',
    address: 'Lô E2a-7, Đường D1, KCN Cao, TP. Thủ Đức, TP.HCM',
  },
  {
    code: 'KHO-HN-01',
    name: 'Kho Miền Bắc Hà Nội',
    address: 'KCN Quang Minh, Huyện Mê Linh, TP. Hà Nội',
  },
  {
    code: 'KHO-DN-01',
    name: 'Kho Miền Trung Đà Nẵng',
    address: 'Đường số 3, KCN Hòa Khánh, Q. Liên Chiểu, Đà Nẵng',
  },
  {
    code: 'KHO-CT-01',
    name: 'Kho Trung chuyển Cần Thơ',
    address: 'KCN Trà Nóc 1, Q. Bình Thủy, TP. Cần Thơ',
  },
].map((location, i) => ({ ...location, id: seedId(200 + i), active: i !== 3 }))
export const warehouses: Warehouse[] = locations.map(({ id, name }) => ({
  id,
  name,
  version: 0,
}))
export const locationFor = (id: string) =>
  locations.find((l) => l.id === id) ?? { code: id, address: '—', active: true }
export const users: User[] = [
  { username: 'trung.nguyen', role: 'ADMIN' as const, warehouseIds: [] },
  {
    username: 'tuan.tm',
    role: 'MANAGER' as const,
    warehouseIds: [seedId(200), seedId(201)],
  },
  {
    username: 'nhung.lth',
    role: 'MANAGER' as const,
    warehouseIds: [seedId(201)],
  },
  { username: 'bao.pq', role: 'STAFF' as const, warehouseIds: [seedId(200)] },
  { username: 'dung.hv', role: 'STAFF' as const, warehouseIds: [seedId(202)] },
  { username: 'huy.tran', role: 'STAFF' as const, warehouseIds: [] },
].map((u, i) => ({ ...u, id: seedId(300 + i), version: 0, locked: i === 4 }))
