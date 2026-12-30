const $ = (id) => document.getElementById(id),
  money = (n) => '₹' + n.toLocaleString('en-IN')
loadCatalog()
  .then(startShop)
  .catch(() => {
    $('grid').innerHTML = 'The collection could not load. <a href="">Try again</a>'
  })
function startShop(items) {
  const escapeText = (value) =>
    value
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
  const available = (p) => p.status !== 'Sold out'
  const label = (p) => (p.status === 'In stock' ? '' : ' · ' + p.status)
  const modal = document.querySelector('dialog'),
    panel = $('panel'),
    query = $('query')
  let slide = 0,
    category = 'All',
    cart = []
  try {
    cart = JSON.parse(localStorage.midhunaBag).filter(
      ([i, s]) => Number.isInteger(i) && items[i]?.sizes.includes(s) && available(items[i]),
    )
  } catch {}
  function save() {
    $('count').textContent = cart.length
    try {
      localStorage.midhunaBag = JSON.stringify(cart)
    } catch {}
  }
  save()
  function move(d) {
    slide = (slide + d + 3) % 3
    $('portrait').src = items[slide].images[0]
    $('portrait').alt = items[slide].name
    $('number').textContent = '0' + (slide + 1) + ' / 03'
  }
  move(0)
  $('next').onclick = () => move(1)
  $('prev').onclick = () => move(-1)
  $('look').onclick = () => detail(slide)
  $('close').onclick = () => modal.close()
  function render() {
    $('filters').innerHTML = ['All', 'Sarees', 'Dresses', 'Frocks', 'Pre-orders']
      .map((c) => `<button aria-pressed="${c === category}">${c}</button>`)
      .join('')
    $('grid').innerHTML =
      items
        .map((p, i) => {
          if (
            category !== 'All' &&
            category !== p.category &&
            !(category === 'Pre-orders' && p.status === 'Pre-order')
          )
            return ''
          if (
            ![p.name, p.fabric, p.color, p.category]
              .join(' ')
              .toLowerCase()
              .includes(query.value.trim().toLowerCase())
          )
            return ''
          return `<button data-item="${i}"><img loading="lazy" src="${p.images[0]}" alt=""><h3>${escapeText(p.name)}</h3>${money(p.price)} ${label(p)}</button>`
        })
        .join('') || 'No matches. Try another style or category.'
  }
  $('filters').onclick = (e) => {
    if (e.target.matches('button')) {
      category = e.target.textContent
      render()
    }
  }
  $('grid').onclick = (e) => {
    const btn = e.target.closest('button')
    if (btn) detail(+btn.dataset.item)
  }
  $('find').onclick = () => {
    query.hidden = false
    category = 'All'
    render()
    $('shop').scrollIntoView()
    query.focus()
  }
  query.oninput = render
  render()
  function show(html) {
    panel.innerHTML = html
    if (!modal.open) modal.showModal()
    modal.scrollTop = 0
  }
  function detail(i) {
    const p = items[i]
    show(`<img id="photo" src="${p.images[0]}" alt="${escapeText(p.name)}">${p.category === 'Sarees' ? '' : '<button id="more">Next photo →</button>'}
 <h3>${escapeText(p.name)}</h3>${money(p.price)} ${label(p)}<p>${escapeText(p.fabric)}</p>
 ${
   available(p)
     ? `<label>Size <select id="size">${p.sizes.map((s) => '<option>' + escapeText(s) + '</option>').join('')}</select></label>
 <button class="solid" id="add">Add to bag</button>`
     : ''
 }`)
    let n = 0
    if ($('more')) $('more').onclick = () => ($('photo').src = p.images[++n % p.images.length])
    if ($('add'))
      $('add').onclick = () => {
        cart.push([i, $('size').value])
        save()
        bagView()
      }
  }
  function bagView() {
    const lines = cart.map(([i, s]) => items[i].name + ' · ' + s + ' · ' + money(items[i].price))
    const body = encodeURIComponent(
      ['Hello Varshitha, please confirm availability, shipping and total for:', ...lines].join(
        '\n',
      ),
    )
    show(
      '<h2>Your bag</h2>' +
        (lines.length
          ? lines
              .map(
                (line, j) =>
                  `<div class="row">${escapeText(line)}<button aria-label="Remove item ${j + 1}" data-index="${j}">×</button></div>`,
              )
              .join('') +
            `<h3>Subtotal ${money(cart.reduce((sum, [i]) => sum + items[i].price, 0))}</h3><p>Send your request to confirm stock, delivery and payment with Varshitha.</p><a class="solid" href="https://wa.me/919398062893?text=${body}">Request via WhatsApp</a><a href="mailto:varshitha@houseofmidhuna.com?subject=Order%20request&body=${body}">Request by email</a>`
          : 'Your bag is empty.'),
    )
    panel.querySelectorAll('[data-index]').forEach(
      (btn) =>
        (btn.onclick = () => {
          cart.splice(+btn.dataset.index, 1)
          save()
          bagView()
        }),
    )
  }
  $('bag').onclick = bagView
}
