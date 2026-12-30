const catalogURL = new URL('catalog.json', document.currentScript.src)
// The original bag stores product positions. Keep them stable across catalogue edits.
const productOrder = [5, 1, 3, 6, 2, 4]
const stockOptions = ['In stock', 'Pre-order', 'Sold out']

async function loadCatalog() {
  const response = await fetch(catalogURL, { cache: 'no-cache' })
  if (!response.ok) throw new Error('Could not load the catalogue.')
  const products = await response.json()
  const text = (value) => typeof value === 'string' && value.trim().length > 0
  const valid = (p) =>
    p &&
    [p.sku, p.name, p.color, p.fabric].every(text) &&
    ['Dresses', 'Sarees', 'Frocks'].includes(p.category) &&
    Number.isSafeInteger(p.price) &&
    p.price > 0 &&
    stockOptions.includes(p.status) &&
    Array.isArray(p.sizes) &&
    p.sizes.length &&
    p.sizes.every(text) &&
    Array.isArray(p.images) &&
    p.images.length &&
    p.images.every((src) => /^assets\/[\w-]+\.(jpg|jpeg|png|webp)$/i.test(src))
  const sorted = productOrder.map((id) => products.find((p) => p.id === id))
  if (products.length !== sorted.length || !sorted.every(valid))
    throw new Error('Invalid catalogue.')
  return sorted
}
