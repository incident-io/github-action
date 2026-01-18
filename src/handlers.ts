import { Context } from "@actions/github/lib/context.js";
import { ActionInputs, TemplateContext } from "./inputs.js";

/**
 * Result from a handler processing an event
 */
export interface HandlerResult {
  shouldDispatch: boolean;
  context: TemplateContext;
  reason?: string;
}

/**
 * Base interface for event handlers
 */
export interface EventHandler {
  /**
   * Determines if this handler can process the current event
   */
  canHandle(triggerType: string, githubContext: Context): boolean;

  /**
   * Processes the event and extracts relevant context
   */
  handle(inputs: ActionInputs, githubContext: Context): Promise<HandlerResult>;
}
