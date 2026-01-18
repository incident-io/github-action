import { Context } from "@actions/github/lib/context.js";
import { ActionInputs, TemplateContext } from "./inputs.js";

export interface HandlerResult {
  context: TemplateContext;
  sourceUrl?: string;
}

export interface EventHandler {
  handle(inputs: ActionInputs, githubContext: Context): Promise<HandlerResult>;
}
