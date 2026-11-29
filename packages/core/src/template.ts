import Handlebars from "handlebars";

const hb = Handlebars.create();

hb.registerHelper("eq", (a: unknown, b: unknown) => a === b);
hb.registerHelper("ne", (a: unknown, b: unknown) => a !== b);
hb.registerHelper("includes", (arr: unknown, val: unknown) => Array.isArray(arr) && arr.includes(val));
hb.registerHelper("or", (...args: unknown[]) => args.slice(0, -1).some(Boolean));
hb.registerHelper("and", (...args: unknown[]) => args.slice(0, -1).every(Boolean));
hb.registerHelper("not", (a: unknown) => !a);
hb.registerHelper("year", () => String(new Date().getFullYear()));
hb.registerHelper("date", () => new Date().toISOString().slice(0, 10)); // YYYY-MM-DD

const words = (s: string) =>
  s
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2") // acronym runs: HTMLParser → HTML Parser
    .split(/[-_\s]+/)
    .filter(Boolean)
    .map((w) => w.toLowerCase());
const cap = (w: string) => w.charAt(0).toUpperCase() + w.slice(1);
const caseHelper = (fn: (w: string[]) => string) => (s: unknown) => (typeof s === "string" ? fn(words(s)) : s);

hb.registerHelper("capitalize", (s: unknown) => (typeof s === "string" ? cap(s) : s));
hb.registerHelper("camelCase", caseHelper((w) => w.map((x, i) => (i ? cap(x) : x)).join("")));
hb.registerHelper("pascalCase", caseHelper((w) => w.map(cap).join("")));
hb.registerHelper("kebabCase", caseHelper((w) => w.join("-")));
hb.registerHelper("snakeCase", caseHelper((w) => w.join("_")));

/** Render a Handlebars template. No HTML escaping. Missing values render as "". */
export function render(source: string, scope: object): string {
  if (!source.includes("{{")) return source;
  return hb.compile(source, { noEscape: true })(scope);
}

/** Render every string inside a value, including object keys (objects and arrays are walked). */
export function renderDeep<T>(value: T, scope: object): T {
  if (typeof value === "string") return render(value, scope) as T;
  if (Array.isArray(value)) return value.map((v) => renderDeep(v, scope)) as T;
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([k, v]) => [render(k, scope), renderDeep(v, scope)]),
    ) as T;
  }
  return value;
}
