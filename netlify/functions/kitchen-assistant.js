import { createNetlifyHandler } from '../../serverless/http.js';
import { kitchenAssistant } from '../../serverless/kitchen-assistant.js';

export const handler = createNetlifyHandler(kitchenAssistant);
