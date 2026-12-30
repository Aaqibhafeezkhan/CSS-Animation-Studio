import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import CodePanel from './CodePanel.jsx'

vi.hoisted(() => {
  window.matchMedia = vi.fn(() => ({ matches: false }))
})

const animation = {
  id: 'download-test',
  name: 'Download Test',
  slug: 'download-test',
  css: '.box { animation: fade 1s ease; }\n@keyframes fade { from { opacity: 0; } to { opacity: 1; } }',
  html: '<div class="box"></div>',
  js: 'document.querySelector(".box").focus()',
}

let blobs = []
let downloads = []

beforeEach(() => {
  blobs = []
  downloads = []
  URL.createObjectURL = vi.fn((blob) => {
    blobs.push(blob)
    return 'blob:download-test'
  })
  URL.revokeObjectURL = vi.fn()
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function recordClick() {
    downloads.push({ filename: this.download })
  })
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  delete URL.createObjectURL
  delete URL.revokeObjectURL
})

function readBlob(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result)
    reader.onerror = () => reject(reader.error)
    reader.readAsText(blob)
  })
}

function downloadFromTab(name) {
  cleanup()
  render(
    <MemoryRouter>
      <CodePanel animation={animation} />
    </MemoryRouter>,
  )
  fireEvent.click(screen.getByRole('tab', { name }))
  fireEvent.click(screen.getByRole('button', { name: 'Download code' }))
  return { blob: blobs[blobs.length - 1], download: downloads[downloads.length - 1] }
}

describe('CodePanel downloads', () => {
  it('uses a JavaScript file name and MIME type for the JS tab', async () => {
    const { blob, download } = downloadFromTab('JS')
    expect(download.filename).toBe('download-test.js')
    expect(blob.type).toBe('text/javascript')
    expect(await readBlob(blob)).toBe(animation.js)
  })

  it('keeps CSS for the CSS and combined tabs', async () => {
    const css = downloadFromTab('CSS')
    expect(css.download.filename).toBe('download-test-animation.css')
    expect(css.blob.type).toBe('text/css')
    expect(await readBlob(css.blob)).toBe(animation.css)

    const combined = downloadFromTab('COMBINED')
    expect(combined.download.filename).toBe('download-test-animation.css')
    expect(combined.blob.type).toBe('text/css')
    const combinedText = await readBlob(combined.blob)
    expect(combinedText).toContain(animation.css)
    expect(combinedText).toContain(animation.html)
  })

  it('keeps HTML for the HTML tab', async () => {
    const { blob, download } = downloadFromTab('HTML')
    expect(download.filename).toBe('download-test.html')
    expect(blob.type).toBe('text/html')
    expect(await readBlob(blob)).toBe(animation.html)
  })
})
