import { recognizeIngredients } from '../../serverless/recognize-ingredients.js';

export function onRequest(context) {
  return recognizeIngredients(context.request, context.env);
}
