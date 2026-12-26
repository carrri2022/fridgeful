import { createNetlifyHandler } from '../../serverless/http.js';
import { recognizeIngredients } from '../../serverless/recognize-ingredients.js';

export const handler = createNetlifyHandler(recognizeIngredients);
