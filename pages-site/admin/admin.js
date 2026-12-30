const get = (id) => document.getElementById(id)
const form = get('edit-form')
const fields = form.elements
const editor = get('editor')
const labels = {
  name: 'Name',
  price: 'Price',
  sizes: 'Sizes',
  status: 'Availability',
  fabric: 'Fabric and care',
}
const money = (n) => '₹' + n.toLocaleString('en-IN')
const serialize = (value) => JSON.stringify(value, null, 2) + '\n'
let original, products, selected
const changed = () => products.filter((p, i) => serialize(p) !== serialize(original[i]))

function render() {
  const term = get('search').value.trim().toLowerCase()
  const edits = changed()
  const visible = products.filter((p) => (p.name + ' ' + p.sku).toLowerCase().includes(term))
  get('products').replaceChildren()
  for (const p of visible) {
    const row = get('row').content.firstElementChild.cloneNode(true)
    const dirty = edits.includes(p)
    row.classList.toggle('changed', dirty)
    row.querySelector('small').textContent = p.sku + (dirty ? ' · Draft' : '')
    row.querySelector('h2').textContent = p.name
    row.querySelector('.sizes').textContent = p.sizes.join(' · ')
    row.querySelector('img').src = '../' + p.images[0]
    row.querySelector('strong').textContent = money(p.price)
    row.querySelector('.stock span').textContent = p.status
    const edit = row.querySelector('button')
    edit.setAttribute('aria-label', 'Edit ' + p.name)
    edit.onclick = () => {
      selected = p
      fields.fabric.setCustomValidity('')
      get('sku').textContent = p.sku
      for (const key in labels) fields[key].value = key === 'sizes' ? p.sizes.join(', ') : p[key]
      editor.showModal()
    }
    get('products').append(row)
  }
  get('summary').textContent =
    visible.length + ' of ' + products.length + ' products · ' + edits.length + ' edited'
  get('review').disabled = !edits.length
}

for (const option of stockOptions) fields.status.add(new Option(option))
document
  .querySelectorAll('[data-close]')
  .forEach((btn) => (btn.onclick = () => btn.closest('dialog').close()))
fields.fabric.oninput = () => fields.fabric.setCustomValidity('')
form.onsubmit = (e) => {
  e.preventDefault()
  if (!fields.fabric.value.trim()) {
    fields.fabric.setCustomValidity('Enter fabric and care details.')
    fields.fabric.reportValidity()
    return
  }
  Object.assign(selected, {
    name: fields.name.value.trim(),
    price: fields.price.valueAsNumber,
    status: fields.status.value,
    sizes: [
      ...new Set(
        fields.sizes.value
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      ),
    ],
    fabric: fields.fabric.value.trim(),
  })
  editor.close()
  render()
}

get('review').onclick = async () => {
  get('feedback').textContent = ''
  get('changes').replaceChildren()
  for (const p of changed()) {
    const old = original.find((o) => o.id === p.id)
    const diffs = Object.keys(labels).filter((k) => serialize(p[k]) !== serialize(old[k]))
    const entry = document.createElement('p')
    entry.textContent = [
      p.sku,
      ...diffs.map((k) => labels[k] + ' · ' + old[k] + ' → ' + p[k]),
    ].join('\n')
    get('changes').append(entry)
  }
  get('output').value = serialize(products)
  get('publish').showModal()
  try {
    if (serialize(await loadCatalog()) !== serialize(original)) {
      get('feedback').textContent =
        'The live catalogue changed. Reload and reapply your edits before publishing.'
    }
  } catch {
    get('feedback').textContent =
      'Could not check the latest catalogue. Compare with GitHub before publishing.'
  }
}
get('copy').onclick = async () => {
  try {
    await navigator.clipboard.writeText(get('output').value)
    get('copy').textContent = 'Copied ✓'
  } catch {
    get('output').select()
    get('copy').textContent = 'Copy selected text manually'
  }
}
get('publish').onclose = () => (get('copy').textContent = 'Copy catalogue')
loadCatalog()
  .then((data) => {
    original = data
    products = structuredClone(data)
    get('search').oninput = render
    render()
  })
  .catch(() => {
    get('summary').textContent = 'Catalogue unavailable. Reload to try again.'
  })
