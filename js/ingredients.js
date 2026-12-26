export function normalizeIngredient(name) {
  return String(name || '')
    .toLowerCase()
    .trim()
    .replace(/fresh|raw|ripe|cooked|diced|chopped|sliced/gi, '')
    .replace(/[^a-z0-9\s]/g, '')
    .replace(/\b(tomatoes)\b/g, 'tomato')
    .replace(/\b(onions)\b/g, 'onion')
    .replace(/\b(eggs)\b/g, 'egg')
    .replace(/\s+/g, ' ')
    .trim();
}

export function ingredientAliases(name) {
  const normalized = normalizeIngredient(name);
  const aliases = new Set([normalized]);
  if (normalized === 'tomato') aliases.add('tomatoes');
  if (normalized === 'onion') aliases.add('onions');
  if (normalized === 'egg') aliases.add('eggs');
  if (normalized === 'cheddar cheese') aliases.add('cheese');
  if (normalized.endsWith(' cheese')) aliases.add('cheese');
  return aliases;
}

export function findInventoryIngredient(inventory, requiredName) {
  const aliases = ingredientAliases(requiredName);
  return inventory.find(item =>
    [...aliases].some(alias => ingredientAliases(item.name).has(alias))
  ) || null;
}

export const UNIT_TO_GRAMS = {
  g: 1,
  kg: 1000,
  oz: 28.3495,
  lb: 453.592,
  ml: 1,
  L: 1000
};

export function convertQuantity(quantity, fromUnit, toUnit) {
  const from = UNIT_TO_GRAMS[fromUnit];
  const to = UNIT_TO_GRAMS[toUnit];
  if (!from || !to) return null;
  return (Number(quantity) * from) / to;
}

export function quantityIsSufficient(inventoryItem, requiredQuantity, requiredUnit) {
  if (!inventoryItem) return false;
  if (!requiredQuantity) return true;
  if (inventoryItem.unit === requiredUnit) return Number(inventoryItem.quantity) >= Number(requiredQuantity);
  const available = convertQuantity(inventoryItem.quantity, inventoryItem.unit, requiredUnit);
  return available !== null && available >= Number(requiredQuantity);
}
