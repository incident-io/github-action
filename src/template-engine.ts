import Mustache from "mustache";
import { TemplateContext } from "./inputs.js";

/**
 * Template engine for rendering alert titles and descriptions
 *
 * Supports Mustache-style templates with variables like {{repo}}, {{actor}}, etc.
 *
 * @example
 * ```typescript
 * const engine = new TemplateEngine();
 * const result = engine.render('Alert from {{repo}}', { repo: 'owner/repo' });
 * // result: 'Alert from owner/repo'
 * ```
 */
export class TemplateEngine {
  /**
   * Creates a new TemplateEngine instance
   */
  constructor() {
    // Disable HTML escaping since we're not rendering HTML
    Mustache.escape = (text: string) => text;
  }

  /**
   * Renders a template string with the provided context
   *
   * @param template - The template string with {{variable}} placeholders
   * @param context - The context object containing variable values
   * @returns The rendered string
   * @throws Error if template rendering fails
   */
  render(template: string, context: TemplateContext): string {
    try {
      return Mustache.render(template, context);
    } catch (error) {
      throw new Error(
        `Failed to render template: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  /**
   * Validates that a template string has valid syntax
   *
   * @param template - The template string to validate
   * @returns True if the template is valid
   * @throws Error if the template has invalid syntax
   */
  validate(template: string): boolean {
    try {
      Mustache.parse(template);
      return true;
    } catch (error) {
      throw new Error(
        `Invalid template syntax: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  /**
   * Extracts all variable names from a template
   *
   * @param template - The template string
   * @returns Array of variable names found in the template
   */
  extractVariables(template: string): string[] {
    const tokens = Mustache.parse(template);
    const variables: string[] = [];

    for (const token of tokens) {
      // Token format: [type, value, start, end]
      // type === 'name' for variables
      if (token[0] === "name") {
        variables.push(token[1]);
      }
    }

    return Array.from(new Set(variables)); // Remove duplicates
  }
}
