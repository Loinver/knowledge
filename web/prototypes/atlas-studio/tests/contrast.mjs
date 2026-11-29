import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'

import { chromium } from '@playwright/test'

const browser = await chromium.launch({ headless: true })
try {
  const page = await browser.newPage()
  await page.goto('http://127.0.0.1:4317/?contrast=1#/', { waitUntil: 'networkidle' })
  const results = await page.evaluate(() => {
    const rows = []
    const luminance = (color) => {
      let hex = color.replace('#', '')
      if (hex.length === 3) hex = [...hex].map((value) => value + value).join('')
      const rgb = hex
        .match(/../g)
        .map((value) => parseInt(value, 16) / 255)
        .map((value) => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4))
      return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2]
    }
    for (const theme of ['light', 'dark']) {
      document.documentElement.dataset.theme = theme
      const styles = getComputedStyle(document.documentElement)
      for (const [foreground, background] of [
        ['foreground-primary', 'surface-background'],
        ['foreground-muted', 'surface-panel'],
        ['foreground-muted', 'surface-muted'],
        ['foreground-muted', 'surface-background'],
        ['foreground-muted', 'surface-inset'],
        ['foreground-muted', 'surface-selected'],
        ['action-foreground', 'action-primary'],
        ['action-primary', 'action-soft'],
        ['status-violation', 'surface-panel'],
        ['status-not-run', 'surface-panel'],
      ]) {
        const a = luminance(styles.getPropertyValue(`--${foreground}`).trim())
        const b = luminance(styles.getPropertyValue(`--${background}`).trim())
        const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
        rows.push({
          theme,
          foreground,
          background,
          ratio: Number(ratio.toFixed(2)),
          pass: ratio >= 4.5,
        })
      }
    }
    return rows
  })
  await mkdir('/tmp/atlas-review', { recursive: true })
  await writeFile('/tmp/atlas-review/contrast.json', JSON.stringify(results, null, 2))
  assert.deepEqual(
    results.filter((row) => !row.pass),
    [],
    'Common text token pairs meet 4.5:1',
  )
  process.stdout.write(
    `${JSON.stringify({ checked: results.length, minimum: Math.min(...results.map((row) => row.ratio)) })}\n`,
  )
} finally {
  await browser.close()
}
