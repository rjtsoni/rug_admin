const WEBP_QUALITIES = [0.9, 0.86, 0.82, 0.78, 0.74];

function asDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('Could not read the compressed image.'));
    reader.readAsDataURL(blob);
  });
}

export async function compressImageToDataUrl(file, { maxBytes = 350 * 1024, maxDimension = 1600 } = {}) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) throw new Error('Choose a JPG, PNG or WebP image.');
  const bitmap = await createImageBitmap(file);
  try {
    const longestSide = Math.max(bitmap.width, bitmap.height);
    const initialScale = Math.min(1, maxDimension / longestSide);
    if (file.size <= maxBytes && longestSide <= maxDimension) return await asDataUrl(file);
    const minimumScale = Math.min(initialScale, 1000 / longestSide);
    let scale = initialScale;
    while (scale >= minimumScale - 0.001) {
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      const context = canvas.getContext('2d');
      if (!context) throw new Error('Could not prepare this image for compression.');
      context.fillStyle = '#f6f4ee';
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      for (const quality of WEBP_QUALITIES) {
        const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/webp', quality));
        if (blob && blob.size <= maxBytes) return await asDataUrl(blob);
      }
      if (scale <= minimumScale + 0.001) break;
      scale = Math.max(minimumScale, scale * 0.9);
    }
    throw new Error('This photo could not reach the size limit without reducing its clarity too much.');
  } finally {
    bitmap.close();
  }
}
