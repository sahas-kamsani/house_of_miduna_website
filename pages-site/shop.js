const DEFAULT_PRODUCTS = [
  {
    id: 1,
    sku: "HOM-FRK-001",
    name: "Vermilion Red Lotus Paithani Frock",
    category: "Frocks",
    price: 3499,
    compare: 4199,
    sizes: ["S", "M", "L", "XL"],
    color: "Vermilion Red",
    isPreorder: false,
    badge: "New · Bestseller",
    fabric: "Rich tissue-cotton silk blend with woven lotus motifs & peacock Paithani border. Dry clean only.",
    desc: "Statement vermilion red silk pleated frock dotted with woven lotus motifs, wide peacock Paithani border & tailored back tie-up.",
    images: ["assets/hom-red-lotus-front.jpg", "assets/hom-red-lotus-back.jpg", "assets/hom-red-lotus-collage.jpg"],
  },
  {
    id: 2,
    sku: "HOM-FRK-002",
    name: "Forest Green Lotus Paithani Frock",
    category: "Frocks",
    price: 3699,
    compare: 4399,
    sizes: ["XS", "S", "M", "L"],
    color: "Forest Green",
    isPreorder: true,
    dispatch: "18 Jan 2027",
    advancePct: 100,
    badge: "Pre-Order",
    fabric: "Handloom tissue-cotton silk with woven lotus butis & soft cotton lining. Dry clean only.",
    desc: "Deep forest green festive frock adorned with scattered colourful lotus weaves & antique-gold peacock Paithani border.",
    images: ["assets/hom-forest-lotus-front.jpg", "assets/hom-forest-lotus-flare.jpg"],
  },
  {
    id: 3,
    sku: "HOM-DRS-001",
    name: "Lime Yellow Embroidered Gather Dress",
    category: "Dresses",
    price: 2499,
    compare: 2999,
    sizes: ["XS", "S", "M", "L", "XL"],
    color: "Lime Yellow",
    isPreorder: false,
    badge: "New · Daily Luxe",
    fabric: "Pure breathable cotton-linen slub with soft mul lining & floral yoke embroidery. Cold gentle wash.",
    desc: "Sunlit lime yellow pleated dress featuring scalloped neckline trim & delicate floral yoke embroidery.",
    images: ["assets/hom-lime-gather-front.jpg", "assets/hom-lime-gather-flare.jpg", "assets/hom-lime-gather-detail.jpg"],
  },
  {
    id: 4,
    sku: "HOM-DRS-002",
    name: "Leaf Green Embroidered Gather Dress",
    category: "Dresses",
    price: 2499,
    compare: 2999,
    sizes: ["S", "M", "L", "XL"],
    color: "Leaf Green",
    isPreorder: false,
    badge: "Bestseller",
    fabric: "Soft handloom cotton-linen blend with hand-embroidered yoke & lining. Gentle wash or dry clean.",
    desc: "Vibrant leaf green gathered dress detailed with dainty floral beadwork across the yoke & airy sleeves.",
    images: ["assets/hom-leaf-gather-front.jpg", "assets/hom-leaf-gather-flare.jpg"],
  },
  {
    id: 5,
    sku: "HOM-SAR-001",
    name: "Heritage Wine Kanjeevaram Saree",
    category: "Sarees",
    price: 8950,
    compare: 10500,
    sizes: ["Free Size"],
    color: "Deep Wine",
    isPreorder: false,
    badge: "Saree · Bestseller",
    fabric: "100% Pure Kanjeevaram Mulberry Silk with tested antique gold zari. Dry clean only.",
    desc: "A luminous deep burgundy Kanjeevaram silk saree finished with an antique gold zari border and woven pallu.",
    images: ["assets/saree-kanjeevaram.jpg", "assets/saree-rose-banarasi.jpg"],
  },
  {
    id: 6,
    sku: "HOM-SAR-002",
    name: "Rose-Wine Banarasi Organza Saree",
    category: "Sarees",
    price: 6900,
    compare: 7900,
    sizes: ["Free Size"],
    color: "Rose Wine",
    isPreorder: true,
    dispatch: "22 Jan 2027",
    advancePct: 100,
    badge: "Pre-Order · Saree",
    fabric: "Handloom silk organza with fine gold zari motifs. Dry clean only.",
    desc: "Feather-light Banarasi organza saree in dusty rose-wine with delicate floral zari butis.",
    images: ["assets/saree-rose-banarasi.jpg", "assets/saree-kanjeevaram.jpg"],
  },
];
const $=id=>document.getElementById(id), money=n=>'₹'+n.toLocaleString('en-IN')
const items=[4,0,2,5,1,3].map(i=>DEFAULT_PRODUCTS[i])
const modal=document.querySelector('dialog'), panel=$('panel'), query=$('query')
let slide=0, category='All', cart=[]
try{cart=JSON.parse(localStorage.midhunaBag).filter(([i,s])=>Number.isInteger(i)&&items[i]?.sizes.includes(s))}catch{}
function save(){
 $('count').textContent=cart.length
 try{localStorage.midhunaBag=JSON.stringify(cart)}catch{}
}
save()
function move(d){
 slide=(slide+d+3)%3
 $('portrait').src=items[slide].images[0]
 $('portrait').alt=items[slide].name
 $('number').textContent='0'+(slide+1)+' / 03'
}
$('next').onclick=()=>move(1)
$('prev').onclick=()=>move(-1)
$('look').onclick=()=>detail(slide)
$('close').onclick=()=>modal.close()
function render(){
 $('filters').innerHTML=['All','Sarees','Dresses','Frocks','Pre-orders'].map(c=>`<button aria-pressed="${c===category}">${c}</button>`).join('')
 $('grid').innerHTML=items.map((p,i)=>{
 if(category!=='All'&&category!==p.category&&!(category==='Pre-orders'&&p.isPreorder))return ''
 if(![p.name,p.fabric,p.color,p.category].join(' ').toLowerCase().includes(query.value.trim().toLowerCase()))return ''
 return `<button data-item="${i}"><img loading="lazy" src="${p.images[0]}" alt=""><h3>${p.name}</h3>${money(p.price)} ${p.isPreorder?' · Pre-order':''}</button>`
 }).join('')||'No matches. Try another style or category.'
}
$('filters').onclick=e=>{if(e.target.matches('button')){category=e.target.textContent;render()}}
$('grid').onclick=e=>{const btn=e.target.closest('button');if(btn)detail(+btn.dataset.item)}
$('find').onclick=()=>{query.hidden=false;category='All';render();$('shop').scrollIntoView();query.focus()}
query.oninput=render
render()
function show(html){
 panel.innerHTML=html
 if(!modal.open)modal.showModal()
 modal.scrollTop=0
}
function detail(i){
 const p=items[i]
 show(`<img id="photo" src="${p.images[0]}" alt="${p.name}">${p.category==='Sarees'?'':'<button id="more">Next photo →</button>'}
 <h3>${p.name}</h3>${money(p.price)} ${p.isPreorder?' · Pre-order':''}<p>${p.fabric}</p>
 <label>Size <select id="size">${p.sizes.map(s=>'<option>'+s+'</option>').join('')}</select></label>
 <button class="solid" id="add">Add to bag</button>`)
 let n=0
 if($('more'))$('more').onclick=()=>$('photo').src=p.images[++n%p.images.length]
 $('add').onclick=()=>{cart.push([i,$('size').value]);save();bagView()}
}
function bagView(){
 const lines=cart.map(([i,s])=>items[i].name+' · '+s+' · '+money(items[i].price))
 const body=encodeURIComponent(['Hello Varshitha, please confirm availability, shipping and total for:',...lines].join('\n'))
 show('<h2>Your bag</h2>'+(lines.length?lines.map((line,j)=>`<div class="row">${line}<button aria-label="Remove item ${j+1}" data-index="${j}">×</button></div>`).join('')+
 `<h3>Subtotal ${money(cart.reduce((sum,[i])=>sum+items[i].price,0))}</h3><p>Send your request to confirm stock, delivery and payment with Varshitha.</p><a class="solid" href="https://wa.me/919398062893?text=${body}">Request via WhatsApp</a><a href="mailto:varshitha@houseofmidhuna.com?subject=Order%20request&body=${body}">Request by email</a>`:'Your bag is empty.'))
 panel.querySelectorAll('[data-index]').forEach(btn=>btn.onclick=()=>{cart.splice(+btn.dataset.index,1);save();bagView()})
}
$('bag').onclick=bagView
