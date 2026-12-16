import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { URL } from 'node:url'
import { barcodeSvg } from '../src/features/products/barcode.ts'

test('Code 39 preserves the sample label and leading zeroes', () => {
  const sample = new URL('../public/templates/SF-CTN-4030.svg', import.meta.url)
  assert.equal(barcodeSvg('SF-CTN-4030'), readFileSync(sample, 'utf8'))
  const svg = barcodeSvg('00')
  assert.match(svg, />00<\/text>/)
  assert.equal(svg.match(/M/g).length, 20)
})

test('rejects reserved delimiters and unsupported characters', () => {
  for (const value of ['', 'A*', 'abc', '<', 'Đ']) {
    assert.equal(barcodeSvg(value), null)
  }
})
