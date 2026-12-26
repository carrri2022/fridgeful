export async function compressImage(file, maxDimension = 1600, quality = 0.82) {
  if (!file.type.startsWith('image/')) throw new Error('Please select an image file.');
  if (file.size > 12 * 1024 * 1024) throw new Error('Image is too large. Choose a file under 12 MB.');

  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxDimension / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const context = canvas.getContext('2d');
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);

  const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', quality));
  bitmap.close();
  if (!blob) throw new Error('The image could not be processed.');
  return blob;
}

export async function recognizeIngredients(imageBlob, hintLocation = 'Fridge') {
  const base64 = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('The image could not be read.'));
    reader.readAsDataURL(imageBlob);
  });

  const response = await fetch('/.netlify/functions/recognize-ingredients', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ image: base64, storageLocation: hintLocation })
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.error || 'Image recognition is unavailable.');
  if (!Array.isArray(payload.ingredients)) throw new Error('The recognition response was invalid.');
  return payload.ingredients
    .filter(item => item && typeof item.name === 'string')
    .map(item => ({
      name: item.name.trim().slice(0, 80),
      quantity: Number(item.quantity) > 0 ? Number(item.quantity) : null,
      unit: typeof item.unit === 'string' ? item.unit.slice(0, 20) : 'pcs',
      category: typeof item.category === 'string' ? item.category.slice(0, 40) : '',
      confidence: typeof item.confidence === 'number' ? item.confidence : null,
      location: ['Fridge', 'Freezer', 'Pantry'].includes(item.location)
        ? item.location
        : hintLocation,
      uncertainty: Boolean(item.uncertain)
    }));
}
