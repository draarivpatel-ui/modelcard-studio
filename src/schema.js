// Minimal JSON Schema validator for the subset used by schema/modelcard.schema.json.
// It is deliberately small and dependency-free so the same code runs in a browser and Node.

function typeOf(value) {
  if (value === null) return "null";
  if (Array.isArray(value)) return "array";
  return typeof value;
}

function matchesType(value, expected) {
  if (Array.isArray(expected)) return expected.some((one) => matchesType(value, one));
  if (expected === "integer") return Number.isInteger(value);
  if (expected === "number") return typeof value === "number" && Number.isFinite(value);
  return typeOf(value) === expected;
}

function displayPath(path) {
  return path || "$";
}

export function validateAgainstSchema(value, schema, path = "$", errors = []) {
  if (!schema || typeof schema !== "object") {
    errors.push({ path: displayPath(path), message: "schema node is missing" });
    return errors;
  }

  if (schema.const !== undefined && value !== schema.const) {
    errors.push({ path: displayPath(path), message: `must equal ${JSON.stringify(schema.const)}` });
    return errors;
  }
  if (schema.enum && !schema.enum.some((one) => Object.is(one, value))) {
    errors.push({ path: displayPath(path), message: `must be one of ${schema.enum.map(String).join(", ")}` });
    return errors;
  }
  if (schema.type && !matchesType(value, schema.type)) {
    errors.push({ path: displayPath(path), message: `must be ${schema.type}, got ${typeOf(value)}` });
    return errors;
  }

  if (typeof value === "string") {
    if (schema.minLength !== undefined && value.length < schema.minLength) {
      errors.push({ path: displayPath(path), message: `must be at least ${schema.minLength} characters` });
    }
    if (schema.maxLength !== undefined && value.length > schema.maxLength) {
      errors.push({ path: displayPath(path), message: `must be at most ${schema.maxLength} characters` });
    }
    if (schema.pattern && !(new RegExp(schema.pattern).test(value))) {
      errors.push({ path: displayPath(path), message: `must match pattern ${schema.pattern}` });
    }
  }

  if (Array.isArray(value)) {
    if (schema.minItems !== undefined && value.length < schema.minItems) {
      errors.push({ path: displayPath(path), message: `must contain at least ${schema.minItems} item(s)` });
    }
    if (schema.maxItems !== undefined && value.length > schema.maxItems) {
      errors.push({ path: displayPath(path), message: `must contain at most ${schema.maxItems} item(s)` });
    }
    if (schema.items) {
      value.forEach((item, index) => validateAgainstSchema(item, schema.items, `${path}[${index}]`, errors));
    }
  }

  if (value && typeof value === "object" && !Array.isArray(value)) {
    const properties = schema.properties || {};
    for (const key of schema.required || []) {
      if (!Object.prototype.hasOwnProperty.call(value, key)) {
        errors.push({ path: `${displayPath(path)}.${key}`, message: "required property is missing" });
      }
    }
    if (schema.additionalProperties === false) {
      for (const key of Object.keys(value)) {
        if (!Object.prototype.hasOwnProperty.call(properties, key)) {
          errors.push({ path: `${displayPath(path)}.${key}`, message: "additional property is not allowed" });
        }
      }
    }
    for (const [key, childSchema] of Object.entries(properties)) {
      if (Object.prototype.hasOwnProperty.call(value, key)) {
        validateAgainstSchema(value[key], childSchema, `${displayPath(path)}.${key}`, errors);
      }
    }
  }

  return errors;
}
