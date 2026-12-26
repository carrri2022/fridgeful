import { kitchenAssistant } from '../../serverless/kitchen-assistant.js';

export function onRequest(context) {
  return kitchenAssistant(context.request, context.env);
}
