import { findInventoryIngredient, normalizeIngredient, quantityIsSufficient } from './ingredients.js?v=20261226-3';

export function analyzeRecipe(recipe, inventory) {
  const found = [];
  const missing = [];
  let sufficientCount = 0;

  for (const ingredient of recipe.ingredients) {
    const name = typeof ingredient === 'string' ? ingredient : ingredient.name;
    const quantity = typeof ingredient === 'string' ? null : ingredient.quantity;
    const unit = typeof ingredient === 'string' ? null : ingredient.unit;
    const item = findInventoryIngredient(inventory, name);
    if (item && quantityIsSufficient(item, quantity, unit)) {
      found.push(name);
      sufficientCount++;
    } else {
      missing.push(quantity ? { name, quantity, unit } : { name });
      if (item) found.push(name);
    }
  }

  const score = recipe.ingredients.length
    ? Math.round((sufficientCount / recipe.ingredients.length) * 100)
    : 0;
  return { found, missing, score, ready: missing.length === 0 };
}

export function categorizeRecipes(recipes, inventory, now = new Date()) {
  const soonNames = new Set(
    inventory
      .filter(item => item.expiry)
      .filter(item => {
        const days = (new Date(item.expiry + 'T00:00:00') - now) / 86400000;
        return days >= 0 && days <= 3;
      })
      .map(item => normalizeIngredient(item.name))
  );

  return {
    ready: recipes.filter(recipe => analyzeRecipe(recipe, inventory).ready),
    almost: recipes.filter(recipe => {
      const match = analyzeRecipe(recipe, inventory);
      return !match.ready && match.missing.length <= 2;
    }),
    useSoon: recipes.filter(recipe => recipe.ingredients.some(ingredient => {
      const name = typeof ingredient === 'string' ? ingredient : ingredient.name;
      return soonNames.has(normalizeIngredient(name));
    }))
  };
}

export function validateAiRecipe(recipe) {
  if (!recipe || typeof recipe.title !== 'string') return null;
  if (!Array.isArray(recipe.ingredients) || !Array.isArray(recipe.steps)) return null;
  if (recipe.ingredients.length > 30 || recipe.steps.length > 30) return null;

  const ingredients = recipe.ingredients.filter(item =>
    item && typeof item.name === 'string' && item.name.trim()
  ).map(item => ({
    name: item.name.trim().slice(0, 80),
    quantity: Number.isFinite(Number(item.quantity)) ? Number(item.quantity) : null,
    unit: typeof item.unit === 'string' ? item.unit.slice(0, 20) : null
  }));
  const steps = recipe.steps.filter(step => typeof step === 'string' && step.trim())
    .map(step => step.trim().slice(0, 1000));

  if (!ingredients.length || !steps.length) return null;
  return {
    ...recipe,
    title: recipe.title.trim().slice(0, 120),
    description: typeof recipe.description === 'string' ? recipe.description.slice(0, 1000) : '',
    ingredients,
    steps,
    aiGenerated: true
  };
}
