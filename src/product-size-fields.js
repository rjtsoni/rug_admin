import { compressImageToDataUrl } from './image-compression.js';

const API = import.meta.env.DEV ? (import.meta.env.VITE_API_URL || 'http://localhost:4000') : 'https://api.tanurugs.com';
const nativeFetch = window.fetch.bind(window);

function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) key === 'text' ? node.textContent = value : node.setAttribute(key, value);
  children.forEach(child => node.append(child));
  return node;
}

async function readVideo(file) {
  const response = await fetch(`${API}/api/admin/product-videos`, {
    method: 'POST', credentials: 'include',
    headers: { 'Content-Type': 'application/octet-stream', 'X-Video-Type': file.type, 'X-Video-Name': encodeURIComponent(file.name) },
    body: file
  });
  const uploaded = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(uploaded.error || `Could not upload ${file.name}.`);
  return { id: uploaded.id, name: uploaded.name || file.name, type: uploaded.type || file.type, size: uploaded.size || file.size, url: `${API}/api/product-videos/${uploaded.id}` };
}
async function compressImage(file) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) throw Error('Choose a JPG, PNG or WebP photo.');
  if (file.size > 12 * 1024 * 1024) throw Error('Choose a photo smaller than 12 MB.');
  return compressImageToDataUrl(file, { maxBytes: 300 * 1024, maxDimension: 1600 });
}

function mountProductSizes(form) {
  if (form.querySelector('h2')?.textContent.trim() !== 'Product details') return;
  form.querySelectorAll('.editor-grid .field').forEach(field => {
    const label = field.textContent.trim();
    if (label.startsWith('Main product image') || label.startsWith('Additional product images') || label.startsWith('Regular price (₹)') || label.startsWith('Regular price ($)') || label.startsWith('Discount (%)')) field.style.display = 'none';
  });
  form.querySelectorAll('.editor-image').forEach(image => { image.style.display = 'none'; });
  if (form.querySelector('[data-product-size-section]')) return;
  let seedProduct = null;
  try { seedProduct = JSON.parse(form.dataset.productSeed || "null"); } catch {}
  const categorySelect = [...form.querySelectorAll('.editor-grid .field')].find(field => field.textContent.trim().startsWith('Category'))?.querySelector('select');
  const isBenchCategory = () => String(categorySelect?.value || seedProduct?.category || '').trim().toLowerCase() === 'bench';
  const sizes = form.__aaraSizeDraft || (seedProduct?.sizes || []).map(({ _id, ...size }) => ({ ...size, images: [...(size.images || [])] }));
  form.__aaraSizeDraft = sizes;
  const seededGallery = [...new Set([seedProduct?.image, ...(seedProduct?.images || []), ...(seedProduct?.sizes || []).flatMap(size => size.images || [])].filter(Boolean))].slice(0, 12);
  const productGallery = form.__aaraProductGalleryDraft || seededGallery;
  form.__aaraProductGalleryDraft = productGallery;
  let changed = Boolean(form.__aaraSizesChanged), sizesLoaded = Boolean(form.__aaraSizesLoaded);
  const details = form.__aaraDetailsDraft || { ...(form.__aaraDetailsDraft = { ...(seedProduct?.details || {}) }) };
  form.__aaraDetailsDraft = details;
  const section = el('section');
  section.dataset.productSizeSection = 'true';
  section.style.cssText = 'border:1px solid #dedbd1;background:#fffdf8;padding:18px;margin:18px 0';
  const merchandising = el('div'); merchandising.style.cssText = 'display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;border-bottom:1px solid #dedbd1;padding:0 0 16px;margin:0 0 16px';
  const youMayAlsoLikeLabel = el('label'); youMayAlsoLikeLabel.style.cssText = 'display:flex;align-items:center;gap:9px;font-size:13px;color:#354335';
  const youMayAlsoLikeInput = el('input', { type: 'checkbox' }); youMayAlsoLikeInput.checked = Boolean(seedProduct?.youMayAlsoLike); youMayAlsoLikeInput.dataset.youMayAlsoLike = 'true'; youMayAlsoLikeLabel.append(youMayAlsoLikeInput, document.createTextNode('Show in You may also like'));
  youMayAlsoLikeInput.addEventListener('change', () => { form.__aaraYouMayAlsoLikeChanged = true; });
  merchandising.append(youMayAlsoLikeLabel);
  const heading = el('h3', { text: 'Sizes, prices & photos' }); heading.style.cssText = 'margin:0 0 5px;font-size:18px;color:#354335';
  const intro = el('p', { text: 'Enter width and height in feet plus a USD rate per square foot. The total price is calculated automatically.' }); intro.style.cssText = 'margin:0 0 14px;font-size:13px;color:#71806b';
  const list = el('div'); const status = el('small'); status.style.cssText = 'display:block;color:#9b5144;margin:8px 0';
  const gallerySection = el('div'); gallerySection.style.cssText = 'padding:12px;margin:0 0 14px;background:#f5f4ee;border:1px solid #e4e1d7';
  gallerySection.append(el('b', { text: 'Product photos (shared by every size)' }));
  const galleryNote = el('small', { text: 'Upload up to 12 photos once. The same gallery will be used for all size options.' }); galleryNote.style.cssText = 'display:block;color:#71806b;margin:5px 0 10px';
  const galleryLoader = el('div', { class: 'image-processing-indicator' }, [el('i'), el('span', { text: 'Optimising selected images…' })]); galleryLoader.style.display = 'none';
  gallerySection.append(galleryNote, galleryLoader);
  const galleryPreview = el('div'); galleryPreview.style.cssText = 'display:flex;flex-wrap:wrap;gap:10px;margin:8px 0';
  const galleryInput = el('input', { type: 'file', accept: 'image/jpeg,image/png,image/webp', multiple: 'multiple' }); galleryInput.hidden = true;
  const galleryButton = el('button', { type: 'button', text: 'Choose image' }); galleryButton.className = 'secondary';
  galleryButton.style.cssText = 'padding:9px 13px;border:1px solid #c8cdbb;background:#fff;color:#354335;cursor:pointer';
  galleryButton.onclick = () => galleryInput.click();
  const refreshGallery = () => {
    galleryPreview.replaceChildren();
    productGallery.forEach((src, imageIndex) => {
      const item = el('div'); item.style.cssText = 'display:grid;gap:5px';
      const image = el('img', { src, alt: `Product photo ${imageIndex + 1}` }); image.style.cssText = 'width:110px;height:82px;object-fit:cover;background:#efeee6';
      const primaryLabel = el('label'); primaryLabel.style.cssText = 'display:flex;align-items:center;gap:5px;font-size:11px;color:#354335'; const primary = el('input', { type: 'radio', name: 'primary-product-image' }); primary.checked = imageIndex === 0; primary.setAttribute('aria-label', 'Set as primary image'); primary.onchange = () => { if (!primary.checked) return; productGallery.splice(0, productGallery.length, productGallery[imageIndex], ...productGallery.filter((_, index) => index !== imageIndex)); form.__aaraProductGalleryChanged = true; changed = form.__aaraSizesChanged = true; refreshGallery(); }; primaryLabel.append(primary, document.createTextNode('Primary image'));
      const remove = el('button', { type: 'button', text: 'Remove image' }); remove.className = 'secondary'; remove.onclick = () => { productGallery.splice(imageIndex, 1); form.__aaraProductGalleryChanged = true; changed = form.__aaraSizesChanged = true; refreshGallery(); };
      item.append(image, primaryLabel, remove); galleryPreview.append(item);
    });
    galleryButton.textContent = productGallery.length ? '+ Add more image' : 'Choose image';
    galleryButton.disabled = productGallery.length >= 12;
  };
  refreshGallery();
  galleryInput.onchange = async () => {
    const files = [...(galleryInput.files || [])];
    if (!files.length) return;
    galleryButton.disabled = true; galleryLoader.style.display = 'flex'; galleryLoader.querySelector('span').textContent = `Compressing ${files.length} photo${files.length === 1 ? '' : 's'}…`; status.textContent = 'Optimising selected images…';
    try {
      const remaining = 12 - productGallery.length;
      if (files.length > remaining) throw Error('You can add up to 12 product images. Remove an image before adding these files.');
      const optimised = [];
      for (const file of files) optimised.push(await compressImage(file));
      productGallery.push(...optimised); form.__aaraProductGalleryChanged = true; changed = form.__aaraSizesChanged = true; refreshGallery(); status.textContent = '';
    } catch (error) { status.textContent = error.message; }
    finally { galleryInput.value = ''; galleryButton.disabled = productGallery.length >= 12; galleryLoader.style.display = 'none'; }
  };
  gallerySection.append(galleryPreview, galleryInput, galleryButton);
  const addButton = el('button', { type: 'button', text: '+ Add size option' }); addButton.className = 'secondary';
  addButton.style.cssText = 'padding:10px 14px;border:1px solid #c8cdbb;background:transparent;color:#354335;cursor:pointer';
  const detailsSection = el('div'); detailsSection.style.cssText = 'border-top:1px solid #dedbd1;margin-top:20px;padding-top:16px';
  const detailsTitle = el('h4', { text: 'Product details shown on the storefront' }); detailsTitle.style.cssText = 'margin:0 0 5px;color:#354335;font-size:16px';
  const detailsIntro = el('p', { text: 'Fill in the specifications and care information you want shoppers to see.' }); detailsIntro.style.cssText = 'margin:0 0 12px;font-size:12px;color:#71806b';
  const detailFields = el('div'); detailFields.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:10px';
  const detailConfig = [['sku', 'SKU', 'text'], ['material', 'Material', 'text'], ['texture', 'Texture', 'text'], ['pileThickness', 'Pile thickness', 'text'], ['origin', 'Origin', 'text'], ['highlights', 'Highlights', 'textarea'], ['care', 'Care instructions', 'textarea'], ['delivery', 'Delivery note', 'textarea'], ['returns', 'Returns & replacement', 'textarea'], ['craftEyebrow', 'Craft story eyebrow', 'text'], ['craftTitle', 'Craft story heading', 'text'], ['craftDescription', 'Craft story paragraph 1', 'textarea'], ['craftSecondParagraph', 'Craft story paragraph 2', 'textarea'], ['craftPoint1Title', 'Craft quality 1 title', 'text'], ['craftPoint1Caption', 'Craft quality 1 caption', 'text'], ['craftPoint2Title', 'Craft quality 2 title', 'text'], ['craftPoint2Caption', 'Craft quality 2 caption', 'text'], ['craftPoint3Title', 'Craft quality 3 title', 'text'], ['craftPoint3Caption', 'Craft quality 3 caption', 'text'], ['craftStep1Title', 'Craft step 1 title', 'text'], ['craftStep1Body', 'Craft step 1 description', 'textarea'], ['craftStep2Title', 'Craft step 2 title', 'text'], ['craftStep2Body', 'Craft step 2 description', 'textarea'], ['craftStep3Title', 'Craft step 3 title', 'text'], ['craftStep3Body', 'Craft step 3 description', 'textarea'], ['craftExpectTitle', 'Craft notes heading', 'text'], ['craftExpect1', 'Craft note 1', 'textarea'], ['craftExpect2', 'Craft note 2', 'textarea'], ['craftExpect3', 'Craft note 3', 'textarea']];
  for (const [key, label, type] of detailConfig) {
    if (key === 'craftEyebrow') { const group = el('div'); group.style.cssText = 'grid-column:1/-1;border-top:1px solid #dedbd1;padding-top:14px;margin-top:6px'; const title = el('b', { text: 'Craft story section' }); const note = el('small', { text: 'This block appears below the product details on the storefront.' }); note.style.cssText = 'display:block;margin-top:4px;color:#71806b'; group.append(title, note); detailFields.append(group); }
    const wrap = el('label'); wrap.style.cssText = 'display:grid;gap:5px;font-size:12px;color:#354335'; wrap.append(document.createTextNode(label));
    const control = el(type === 'textarea' ? 'textarea' : 'input', type === 'textarea' ? {} : { type: 'text' }); control.dataset.detailKey = key; control.value = details[key] || ''; control.style.cssText = 'width:100%;box-sizing:border-box;padding:9px;border:1px solid #dedbd1;background:#fff'; if (type === 'textarea') control.rows = 3;
    control.addEventListener('input', () => { details[key] = control.value; form.__aaraDetailsChanged = true; }); wrap.append(control); detailFields.append(wrap);
  }
  const craftImageField = el('label'); craftImageField.style.cssText = 'display:grid;gap:6px;font-size:12px;color:#354335;margin-top:10px'; craftImageField.append(document.createTextNode('Craft story image'));
  const craftImageInput = el('input', { type: 'file', accept: 'image/jpeg,image/png,image/webp' });
  const craftImagePreview = el('img'); craftImagePreview.alt = 'Craft story image preview'; craftImagePreview.style.cssText = 'display:none;width:180px;height:110px;object-fit:cover;background:#efeee6';
  craftImageInput.onchange = async () => { if (!craftImageInput.files?.[0]) return; status.textContent = 'Optimising craft image…'; try { details.craftImage = await compressImage(craftImageInput.files[0]); craftImagePreview.src = details.craftImage; craftImagePreview.style.display = 'block'; form.__aaraDetailsChanged = true; status.textContent = ''; } catch (error) { status.textContent = error.message; } };
  if (details.craftImage) { craftImagePreview.src = details.craftImage; craftImagePreview.style.display = 'block'; }
  const removeCraftImage = el('button', { type: 'button', text: 'Remove craft image' }); removeCraftImage.style.cssText = 'justify-self:start;padding:7px 10px;border:1px solid #c8cdbb;background:transparent;cursor:pointer'; removeCraftImage.onclick = () => { details.craftImage = ''; craftImagePreview.removeAttribute('src'); craftImagePreview.style.display = 'none'; form.__aaraDetailsChanged = true; };
  craftImageField.append(craftImageInput, craftImagePreview, removeCraftImage);
  const deliveryWrap = el('label'); deliveryWrap.style.cssText = 'display:flex;align-items:center;gap:9px;font-size:13px;color:#354335';
  const freeDelivery = el('input', { type: 'checkbox' }); freeDelivery.checked = details.freeDelivery ?? true;
  deliveryWrap.append(freeDelivery, document.createTextNode('Free delivery'));
  const chargeWrap = el('label'); chargeWrap.style.cssText = 'display:grid;gap:5px;font-size:12px;color:#354335'; chargeWrap.append(document.createTextNode('Delivery charge (USD $)'));
  const deliveryCharge = el('input', { type: 'number', min: '0', step: '1' }); deliveryCharge.value = details.deliveryCharge ?? 0; deliveryCharge.style.cssText = 'width:100%;box-sizing:border-box;padding:9px;border:1px solid #dedbd1;background:#fff';
  chargeWrap.append(deliveryCharge);
  const syncDelivery = () => { details.freeDelivery = freeDelivery.checked; details.deliveryCharge = freeDelivery.checked ? 0 : Math.max(0, Number(deliveryCharge.value) || 0); deliveryCharge.disabled = freeDelivery.checked; form.__aaraDetailsChanged = true; };
  freeDelivery.addEventListener('change', syncDelivery); deliveryCharge.addEventListener('input', syncDelivery); deliveryCharge.disabled = freeDelivery.checked;
  detailFields.append(deliveryWrap, chargeWrap);
  const videoSection = el('div'); videoSection.style.cssText = 'margin-top:14px;padding:12px;background:#f5f4ee;border:1px solid #e4e1d7';
  videoSection.append(el('b', { text: 'Product videos' }));
  const videoNote = el('small', { text: 'Choose multiple MP4 or WebM videos. Up to 5 videos and 30 MB total.' }); videoNote.style.cssText = 'display:block;color:#71806b;margin:5px 0 10px'; videoSection.append(videoNote);
  const videoList = el('div'); videoList.style.cssText = 'display:flex;flex-wrap:wrap;gap:12px;margin:8px 0';
  const videoInput = el('input', { type: 'file', accept: 'video/mp4,video/webm', multiple: 'multiple' });
  const videoButton = el('button', { type: 'button', text: 'Choose videos' }); videoButton.className = 'secondary'; videoButton.onclick = () => videoInput.click();
  const videoBytes = video => Number(video?.size) || 0;
  const normalizeVideo = video => typeof video === 'string' ? { name: 'Product video', type: 'video/mp4', url: video } : { ...video, url: video?.url || (video?.id ? `${API}/api/product-videos/${video.id}` : '') };
  const videoItems = [];
  const loadVideoItems = () => videoItems.splice(0, videoItems.length, ...(Array.isArray(details.videos) ? details.videos.map(normalizeVideo).filter(video => video?.url) : []));
  loadVideoItems();
  const refreshVideos = () => {
    details.videos = videoItems;
    videoList.replaceChildren();
    videoItems.forEach((video, index) => {
      const card = el('div'); card.style.cssText = 'display:grid;gap:6px;width:min(100%,220px)';
      const player = el('video', { src: video.url, controls: 'controls', preload: 'metadata' }); player.style.cssText = 'width:220px;max-width:100%;max-height:150px;background:#25291f';
      const name = el('small', { text: video.name || `Product video ${index + 1}` }); name.style.cssText = 'overflow-wrap:anywhere;color:#59634f';
      const remove = el('button', { type: 'button', text: 'Remove video' }); remove.className = 'secondary'; remove.onclick = () => { const [removed] = videoItems.splice(index, 1); if (removed?.id && form.__aaraNewVideoIds?.includes(removed.id)) { fetch(`${API}/api/admin/product-videos/${removed.id}`, { method: 'DELETE', credentials: 'include' }).catch(() => {}); form.__aaraNewVideoIds = form.__aaraNewVideoIds.filter(id => id !== removed.id); } else if (removed?.id) (form.__aaraRemovedVideoIds ||= []).push(removed.id); form.__aaraDetailsChanged = true; refreshVideos(); };
      card.append(player, name, remove); videoList.append(card);
    });
    videoButton.textContent = videoItems.length ? '+ Add more videos' : 'Choose videos';
    videoButton.disabled = videoItems.length >= 5;
  };
  videoInput.onchange = async () => {
    const files = [...(videoInput.files || [])]; if (!files.length) return;
    status.textContent = 'Preparing selected videos…'; videoButton.disabled = true;
    try {
      if (videoItems.length + files.length > 5) throw Error('You can upload up to 5 product videos.');
      if (files.some(file => !['video/mp4', 'video/webm'].includes(file.type))) throw Error('Choose MP4 or WebM video files.');
      if (files.some(file => file.size > 30 * 1024 * 1024)) throw Error('Each video must be 30 MB or smaller.');
      const total = videoItems.reduce((sum, video) => sum + videoBytes(video), 0) + files.reduce((sum, file) => sum + file.size, 0);
      if (total > 30 * 1024 * 1024) throw Error('Product videos must be 30 MB or smaller in total.');
      const uploadedVideos = [];
      for (const file of files) uploadedVideos.push(await readVideo(file));
      form.__aaraNewVideoIds ||= []; form.__aaraNewVideoIds.push(...uploadedVideos.map(video => video.id));
      videoItems.push(...uploadedVideos);
      form.__aaraDetailsChanged = true; refreshVideos(); status.textContent = '';
    } catch (error) { status.textContent = error.message; }
    finally { videoInput.value = ''; videoButton.disabled = videoItems.length >= 5; }
  };
  videoSection.append(videoList, videoInput, videoButton); detailsSection.append(detailsTitle, detailsIntro, detailFields, craftImageField, videoSection); refreshVideos();
  section.append(heading, intro, merchandising, gallerySection, list, addButton, detailsSection, status);
  const footer = form.querySelector('footer'); if (footer) form.insertBefore(section, footer); else form.append(section);
  form.dataset.productSizesMounted = 'true';

  const render = () => {
    const bench = isBenchCategory();
    intro.textContent = bench ? 'Enter length, width and height in feet, then set a fixed USD price for each bench size.' : 'Enter width and height in feet plus a USD rate per square foot. The total price is calculated automatically.';
    list.replaceChildren();
    sizes.forEach((item, index) => {
      const card = el('div'); card.dataset.productSizeCard = String(index); card.style.cssText = 'border-top:1px solid #dedbd1;padding:16px 0;margin-top:12px';
      const row = el('div'); row.style.cssText = `display:grid;grid-template-columns:repeat(${bench ? 3 : 5},minmax(0,1fr));gap:12px`;
      const makeField = (label, type, value, onInput) => {
        const wrap = el('label'); wrap.style.cssText = 'display:grid;gap:6px;font-size:12px;color:#354335'; wrap.append(document.createTextNode(label));
        const input = el('input', { type }); input.value = value ?? ''; input.style.cssText = 'width:100%;box-sizing:border-box;padding:10px;border:1px solid #dedbd1;background:#fff'; input.addEventListener('input', onInput); wrap.append(input); return wrap;
      };
      const syncDimensions = () => {
        if (bench) item.length = Math.max(0, Number(item.length) || 0);
        item.width = Math.max(0, Number(item.width) || 0);
        item.height = Math.max(0, Number(item.height) || 0);
        if (bench) {
          item.label = item.length && item.width && item.height ? `${item.length} × ${item.width} × ${item.height} ft` : '';
        } else {
          item.squareFeet = item.width * item.height;
          item.price = item.squareFeet * (Number(item.pricePerSqFt) || 0);
          item.label = item.width && item.height ? `${item.width} × ${item.height} ft` : '';
        }
        labelInput.value = item.label;
        changed = form.__aaraSizesChanged = true;
        renderPrice.textContent = getPriceText(item, bench);
      };
      const clearSizeError = () => { card.querySelector('.size-validation-error')?.remove(); window.__aaraInlineProductError = false; };
      if (bench) {
        const lengthField = makeField('Length (ft)', 'number', item.length, event => { clearSizeError(); item.length = event.target.value; syncDimensions(); });
        lengthField.querySelector('input').step = 'any'; lengthField.querySelector('input').min = '0'; row.append(lengthField);
      }
      const widthField = makeField('Width (ft)', 'number', item.width, event => { clearSizeError(); item.width = event.target.value; syncDimensions(); });
      widthField.querySelector('input').step = 'any'; widthField.querySelector('input').min = '0'; row.append(widthField);
      const heightField = makeField('Height (ft)', 'number', item.height, event => { clearSizeError(); item.height = event.target.value; syncDimensions(); });
      heightField.querySelector('input').step = 'any'; heightField.querySelector('input').min = '0'; row.append(heightField);
      const labelField = makeField('Size label', 'text', item.label, event => { clearSizeError(); item.label = event.target.value; changed = form.__aaraSizesChanged = true; });
      const labelInput = labelField.querySelector('input');
      row.append(labelField);
      if (bench) {
        const fixedPriceField = makeField('Fixed price (USD $)', 'number', item.price, event => { clearSizeError(); item.price = Math.max(0, Number(event.target.value) || 0); changed = form.__aaraSizesChanged = true; renderPrice.textContent = getPriceText(item, true); });
        fixedPriceField.querySelector('input').min = '0'; fixedPriceField.querySelector('input').step = '0.01'; row.append(fixedPriceField);
      } else {
        row.append(makeField('Price per sq. ft. (USD $)', 'number', item.pricePerSqFt, event => { clearSizeError(); item.pricePerSqFt = Math.max(0, Number(event.target.value) || 0); item.squareFeet = (Number(item.width) || 0) * (Number(item.height) || 0); item.price = item.squareFeet * item.pricePerSqFt; changed = form.__aaraSizesChanged = true; renderPrice.textContent = getPriceText(item); }));
      }
      row.append(makeField('Discount (%)', 'number', item.discountPercentage, event => { item.discountPercentage = Math.min(100, Math.max(0, Math.round(Number(event.target.value) || 0))); changed = form.__aaraSizesChanged = true; renderPrice.textContent = getPriceText(item, bench); }));
      const renderPrice = el('small', { text: getPriceText(item, bench) }); renderPrice.style.cssText = 'display:block;color:#263526;background:#efefe7;border-left:4px solid #354335;padding:11px 13px;margin:12px 0;font-size:14px;font-weight:700';
      const removeSize = el('button', { type: 'button', text: 'Remove size' }); removeSize.className = 'secondary'; removeSize.style.cssText = 'padding:8px 12px;border:1px solid #c8cdbb;background:transparent;cursor:pointer;margin-top:10px'; removeSize.onclick = () => { sizes.splice(index, 1); changed = form.__aaraSizesChanged = true; render(); };
      card.append(row, renderPrice, removeSize); list.append(card);
    });
  };
  addButton.onclick = () => { sizes.push(isBenchCategory() ? { label: '', length: 0, width: 0, height: 0, price: 0, discountPercentage: 0, images: [] } : { label: '', width: 0, height: 0, squareFeet: 0, pricePerSqFt: 0, price: 0, discountPercentage: 0, images: [] }); changed = form.__aaraSizesChanged = true; render(); };
  categorySelect?.addEventListener('change', render);
  render();
  const record = [...form.querySelectorAll('small')].find(node => node.textContent.includes('Record ID:'));
  const productId = record?.textContent.split('Record ID:')[1]?.trim();
  if (productId && !seedProduct) {
    status.textContent = 'Loading saved size options…';
    nativeFetch(`${API}/api/admin/products/${productId}`, { credentials: 'include' }).then(response => response.ok ? response.json() : Promise.reject()).then(products => {
      const existingProduct = products;
      const saved = existingProduct?.sizes || [];
      youMayAlsoLikeInput.checked = Boolean(existingProduct?.youMayAlsoLike);
      if (!form.__aaraDetailsChanged) { Object.assign(details, existingProduct?.details || {}); loadVideoItems(); refreshVideos(); }
      if (!form.__aaraProductGalleryChanged) {
        const savedGallery = [...new Set([existingProduct?.image, ...(existingProduct?.images || []), ...saved.flatMap(item => item.images || [])].filter(Boolean))].slice(0, 12);
        productGallery.splice(0, productGallery.length, ...savedGallery);
        refreshGallery();
      }
      if (!changed) sizes.splice(0, sizes.length, ...saved.map(item => ({ ...item, images: [...(item.images || [])] })));
      else sizes.unshift(...saved.filter(item => !sizes.some(current => current.label === item.label)).map(item => ({ ...item, images: [...(item.images || [])] })));
      sizesLoaded = form.__aaraSizesLoaded = true; status.textContent = ''; render();
      detailsSection.querySelectorAll('input[data-detail-key],textarea[data-detail-key]').forEach(control => {
        const value = details[control.dataset.detailKey] || '';
        if (control instanceof HTMLTextAreaElement && window.__aaraSetRichTextValue) window.__aaraSetRichTextValue(control, value);
        else control.value = value;
      });
      if (details.craftImage) { craftImagePreview.src = details.craftImage; craftImagePreview.style.display = 'block'; }
      freeDelivery.checked = details.freeDelivery ?? true; deliveryCharge.value = details.deliveryCharge ?? 0; deliveryCharge.disabled = freeDelivery.checked;
    }).catch(() => { sizesLoaded = form.__aaraSizesLoaded = true; status.textContent = 'Could not load saved sizes. Check the API connection and reopen this product.'; });
  } else sizesLoaded = form.__aaraSizesLoaded = true;
}

function getPriceText(item, bench = false) {
  const regular = Number(item.price) || 0, discount = Number(item.discountPercentage) || 0, sale = Math.round(regular * (1 - discount / 100) * 100) / 100;
  if (bench) return `Dimensions: ${[item.length, item.width, item.height].map(value => Number(value) || 0).join(' × ')} ft · Fixed price: $${regular.toLocaleString('en-US', { maximumFractionDigits: 2 })}${discount ? ` · Sale: $${sale.toLocaleString('en-US', { maximumFractionDigits: 2 })} · Save $${(regular - sale).toLocaleString('en-US', { maximumFractionDigits: 2 })}` : ''}`;
  const area = (Number(item.width) || 0) * (Number(item.height) || 0);
  return `Area: ${area.toLocaleString('en-US')} sq. ft. · Total: $${regular.toLocaleString('en-US', { maximumFractionDigits: 2 })}${discount ? ` · Sale: $${sale.toLocaleString('en-US', { maximumFractionDigits: 2 })} · Save $${(regular - sale).toLocaleString('en-US', { maximumFractionDigits: 2 })}` : ''}`;
}

window.fetch = async (input, init = {}) => {
  const url = typeof input === 'string' ? input : input?.url || '';
  const method = String(init.method || (input instanceof Request ? input.method : 'GET')).toUpperCase();
  const form = document.querySelector('form.editor[data-product-sizes-mounted="true"]');
  if (form && (method === 'POST' || method === 'PUT') && /\/api\/admin\/products(?:\/[^/?]+)?(?:\?|$)/.test(url) && init.body) {
    if (!form.__aaraSizesLoaded) return new Response(JSON.stringify({ error: 'Saved size options are still loading. Please wait a moment, then save again.' }), { status: 400, headers: { 'Content-Type': 'application/json' } });
    try {
      const payload = JSON.parse(init.body), sizes = form.__aaraSizeDraft || [], productGallery = form.__aaraProductGalleryDraft || [];
      const bench = String(payload.category || categorySelect?.value || seedProduct?.category || '').trim().toLowerCase() === 'bench';
      if (!sizes.length) return new Response(JSON.stringify({ error: 'Add at least one size option and upload its product photos before saving.' }), { status: 400, headers: { 'Content-Type': 'application/json' } });
      const invalid = sizes.find(item => !item.label?.trim() || (bench ? !(Number(item.length) > 0) || !(Number(item.width) > 0) || !(Number(item.height) > 0) || !(Number(item.price) > 0) : !(Number(item.width) > 0) || !(Number(item.height) > 0) || !(Number(item.pricePerSqFt) > 0)) || !Number.isFinite(Number(item.price)) || Number(item.price) < 0);
      if (invalid) {
        const card = form.querySelector(`[data-product-size-card="${sizes.indexOf(invalid)}"]`);
        if (card) {
          let notice = card.querySelector('.size-validation-error');
          if (!notice) { notice = document.createElement('small'); notice.className = 'size-validation-error'; notice.setAttribute('role', 'alert'); notice.style.cssText = 'display:block;margin:10px 0;padding:10px 12px;background:#f7ebe5;color:#8c5144;font-size:12px'; card.append(notice); }
          notice.textContent = bench ? 'Enter valid length, width, height, size label and fixed price.' : 'Enter a valid width, height, size label and price per sq. ft.';
          window.__aaraInlineProductError = true;
          requestAnimationFrame(() => { card.scrollIntoView({ behavior: 'smooth', block: 'center' }); card.querySelector('input')?.focus({ preventScroll: true }); });
        }
        return new Response(JSON.stringify({ error: bench ? `Complete size “${invalid.label || 'unnamed'}”: enter valid length, width, height and fixed price.` : `Complete size “${invalid.label || 'unnamed'}”: enter a valid width, height and price per sq. ft.` }), { status: 400, headers: { 'Content-Type': 'application/json' } });
      }
      if (method === 'POST' && !productGallery.some(Boolean)) return new Response(JSON.stringify({ error: 'Upload at least one product photo. It will be shared by every size option.' }), { status: 400, headers: { 'Content-Type': 'application/json' } });
      payload.sizes = sizes.map(item => {
        const { _id, images: oldImages, ...sizeData } = item;
        const width = Number(item.width) || 0, height = Number(item.height) || 0;
        const shared = { ...sizeData, width, height, discountPercentage: Math.min(100, Math.max(0, Math.round(Number(item.discountPercentage) || 0))), ...(method === 'POST' ? { images: productGallery[0] ? [productGallery[0]] : [] } : {}) };
        if (bench) {
          const { squareFeet, pricePerSqFt, ...benchData } = shared;
          return { ...benchData, length: Number(item.length) || 0, squareFeet: 0, pricePerSqFt: 0, price: Number(item.price) || 0 };
        }
        const pricePerSqFt = Number(item.pricePerSqFt) || 0;
        return { ...shared, squareFeet: width * height, pricePerSqFt, price: width * height * pricePerSqFt };
      });
      payload.youMayAlsoLike = Boolean(form.querySelector('[data-you-may-also-like]')?.checked);
      payload.details = { ...(payload.details || {}), ...(form.__aaraDetailsDraft || {}) };
      payload.details.videos = (form.__aaraDetailsDraft?.videos || []).filter(video => video?.id).map(({ id, name, type, size }) => ({ id, name, type, size }));
      delete payload.details._id;
      delete payload._id;
      delete payload.__v;
      delete payload.bestSelling;
      delete payload.rating;
      delete payload.reviewCount;
      const featured = [...sizes].sort((a, b) => (Number(b.price) * (1 - Number(b.discountPercentage || 0) / 100)) - (Number(a.price) * (1 - Number(a.discountPercentage || 0) / 100)))[0];
      if (featured?.images?.length) {
        payload.price = Number(featured.price) || 0;
        payload.discountPercentage = Math.min(100, Math.max(0, Math.round(Number(featured.discountPercentage) || 0)));
      }
      if (method === 'POST' || form.__aaraProductGalleryChanged) { payload.image = productGallery[0] || ''; payload.images = productGallery.slice(1); }
      else { delete payload.image; delete payload.images; }
      init = { ...init, body: JSON.stringify(payload) };
    } catch (error) {
      return new Response(JSON.stringify({ error: `Could not prepare product update: ${error.message || 'invalid payload'}` }), { status: 400, headers: { 'Content-Type': 'application/json' } });
    }
  }
  const response = await nativeFetch(input, init);
  if (response.ok && form && (method === 'POST' || method === 'PUT') && /\/api\/admin\/products(?:\/[^/?]+)?(?:\?|$)/.test(url)) {
    await Promise.all((form.__aaraRemovedVideoIds || []).map(id => nativeFetch(`${API}/api/admin/product-videos/${id}`, { method: 'DELETE', credentials: 'include' }).catch(() => {})));
    form.__aaraRemovedVideoIds = [];
    form.__aaraNewVideoIds = [];
  }
  return response;
};

const observer = new MutationObserver(() => document.querySelectorAll('form.editor').forEach(mountProductSizes));
observer.observe(document.body, { childList: true, subtree: true });
document.querySelectorAll('form.editor').forEach(mountProductSizes);
