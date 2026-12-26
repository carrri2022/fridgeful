export function normalizeBarcode(value) {
  return String(value || '').replace(/\D/g, '').trim();
}

export async function lookupProduct(barcode) {
  const code = normalizeBarcode(barcode);
  if (!/^\d{8,14}$/.test(code)) throw new Error('Enter a valid barcode containing 8 to 14 digits.');

  const response = await fetch(`https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(code)}.json`);
  if (!response.ok) throw new Error('The product service is unavailable.');
  const payload = await response.json();
  if (payload.status !== 1 || !payload.product) return { found: false, barcode: code };

  const product = payload.product;
  return {
    found: true,
    barcode: code,
    name: product.product_name || product.generic_name || '',
    brand: product.brands || '',
    category: product.categories_tags?.[0]?.replace('en:', '') || '',
    image: product.image_front_small_url || product.image_front_url || '',
    ingredients: product.ingredients_text || '',
    quantity: product.quantity || '',
    packageQuantity: product.product_quantity || null,
    packageUnit: product.product_quantity_unit || null
  };
}
