// Code 39. Each symbol alternates five bars and four spaces, MSB first.
const alphabet = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ-. $/+%*'
const patterns = [
  0x034, 0x121, 0x061, 0x160, 0x031, 0x130, 0x070, 0x025, 0x124, 0x064, 0x109,
  0x049, 0x148, 0x019, 0x118, 0x058, 0x00d, 0x10c, 0x04c, 0x01c, 0x103, 0x043,
  0x142, 0x013, 0x112, 0x052, 0x007, 0x106, 0x046, 0x016, 0x181, 0x0c1, 0x1c0,
  0x091, 0x190, 0x0d0, 0x085, 0x184, 0x0c4, 0x0a8, 0x0a2, 0x08a, 0x02a, 0x094,
]

export function barcodeSvg(value: string) {
  if (!value || value.includes('*')) return null
  let x = 12
  let path = ''
  for (const char of '*' + value + '*') {
    const pattern = patterns[alphabet.indexOf(char)]
    if (!pattern) return null
    for (let bit = 8; bit >= 0; bit--) {
      const width = pattern & (1 << bit) ? 3 : 1
      if (bit % 2 === 0) path += `M${x} 5h${width}v40h-${width}Z`
      x += width
    }
    x++
  }
  const size = x + 11
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size * 3}" height="180" viewBox="0 0 ${size} 60"><rect width="100%" height="60" fill="white"/><path d="${path}"/><text x="${size / 2}" y="56" text-anchor="middle" font-family="monospace" font-size="9" xml:space="preserve">${value}</text></svg>`
}
