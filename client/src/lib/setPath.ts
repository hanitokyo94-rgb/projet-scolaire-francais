// Immutably set a value at a dot-path inside an object, returning a shallow
// copy along the touched path. Replaces the repeated
// `field.includes('.') → split → spread` pattern in tickets/custom-actions.
//
//   setPath(config, "footer.text", "hi")  // { ...config, footer: { ...footer, text: "hi" } }
//   setPath(config, "title", "hi")        // { ...config, title: "hi" }
export function setPath<T extends Record<string, any>>(obj: T, path: string, value: unknown): T {
  const keys = path.split(".");
  const next: any = Array.isArray(obj) ? [...obj] : { ...obj };
  let cursor = next;
  for (let i = 0; i < keys.length - 1; i++) {
    const key = keys[i];
    const child = cursor[key];
    cursor[key] = Array.isArray(child) ? [...child] : { ...(child ?? {}) };
    cursor = cursor[key];
  }
  cursor[keys[keys.length - 1]] = value;
  return next;
}
