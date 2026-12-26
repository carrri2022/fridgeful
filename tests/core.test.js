import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeIngredient, convertQuantity, quantityIsSufficient } from '../js/ingredients.js';
import { analyzeRecipe, validateAiRecipe } from '../js/recipe-engine.js';
import { normalizeBarcode } from '../js/barcode.js';

test('normalizes common ingredient plurals', () => {
  assert.equal(normalizeIngredient('Fresh Tomatoes'), 'tomato');
  assert.equal(normalizeIngredient('  TOMATOES  '), 'tomato');
});

test('converts compatible quantities', () => {
  assert.equal(convertQuantity(1, 'kg', 'g'), 1000);
  assert.equal(quantityIsSufficient({quantity: 500, unit: 'g'}, 0.5, 'kg'), true);
});

test('recipe matching verifies quantities', () => {
  const recipe = {ingredients: [{name:'eggs',quantity:2,unit:'pcs'},{name:'tomato',quantity:1,unit:'pcs'}]};
  assert.equal(analyzeRecipe(recipe, [{name:'Eggs',quantity:1,unit:'pcs'},{name:'Tomatoes',quantity:3,unit:'pcs'}]).ready, false);
  assert.equal(analyzeRecipe(recipe, [{name:'Eggs',quantity:3,unit:'pcs'},{name:'Tomatoes',quantity:2,unit:'pcs'}]).ready, true);
});

test('AI recipes must contain valid titles, ingredients, and steps', () => {
  assert.equal(validateAiRecipe({title:'Soup',ingredients:[],steps:['Cook it']}), null);
  assert.ok(validateAiRecipe({title:'Soup',ingredients:[{name:'Tomato'}],steps:['Cook it']}));
});

test('barcode normalization removes non-digits', () => {
  assert.equal(normalizeBarcode(' 01234567-89 '), '0123456789');
});
