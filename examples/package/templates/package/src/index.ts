// @{{ config.scope }}/{{ inputs.name }}
// Relative imports need a .js extension (this package is ESM): export * from "./thing.js";

export function {{ camelCase inputs.name }}Hello(name: string): string {
  return `Hello, ${name} from @{{ config.scope }}/{{ inputs.name }}`;
}
