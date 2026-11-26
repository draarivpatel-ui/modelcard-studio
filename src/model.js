export const SCHEMA_URL = "./schema/modelcard.schema.json";
export const SCHEMA_VERSION = "modelcard-studio/1";

export function emptyEvalRow() {
  return { dataset: "", metric: "", value: "", slice: "", baseline: false, notes: "" };
}

export function emptyExample() {
  return { input: "", output: "", notes: "" };
}

export function emptyCard() {
  return {
    model: { name: "", version: "", developer: "", license: "", contact: "" },
    use: { intended: "", users: "", outOfScope: "" },
    data: { trainingProvenance: "", preprocessing: "" },
    evaluation: { summary: "", rows: [emptyEvalRow()] },
    examples: [emptyExample()],
    limitations: "",
    ethics: ""
  };
}

export function emptyPayload() {
  return { $schema: SCHEMA_URL, schemaVersion: SCHEMA_VERSION, card: emptyCard() };
}

const clean = (value) => String(value ?? "").trim();

function normalizeEvalRow(row = {}) {
  return {
    dataset: clean(row.dataset),
    metric: clean(row.metric),
    value: clean(row.value),
    slice: clean(row.slice),
    baseline: row.baseline === true,
    notes: clean(row.notes)
  };
}

function normalizeExample(example = {}) {
  return {
    input: clean(example.input),
    output: clean(example.output),
    notes: clean(example.notes)
  };
}

export function normalizeCard(input = {}) {
  const base = emptyCard();
  const card = input && typeof input === "object" ? input : {};
  const rows = Array.isArray(card.evaluation?.rows) ? card.evaluation.rows.map(normalizeEvalRow) : base.evaluation.rows;
  const examples = Array.isArray(card.examples) ? card.examples.map(normalizeExample) : base.examples;
  return {
    model: {
      name: clean(card.model?.name),
      version: clean(card.model?.version),
      developer: clean(card.model?.developer),
      license: clean(card.model?.license),
      contact: clean(card.model?.contact)
    },
    use: {
      intended: clean(card.use?.intended),
      users: clean(card.use?.users),
      outOfScope: clean(card.use?.outOfScope)
    },
    data: {
      trainingProvenance: clean(card.data?.trainingProvenance),
      preprocessing: clean(card.data?.preprocessing)
    },
    evaluation: {
      summary: clean(card.evaluation?.summary),
      rows
    },
    examples,
    limitations: clean(card.limitations),
    ethics: clean(card.ethics)
  };
}

export function normalizePayload(input = {}) {
  const source = input && typeof input === "object" && input.card ? input.card : input;
  return {
    $schema: SCHEMA_URL,
    schemaVersion: SCHEMA_VERSION,
    card: normalizeCard(source)
  };
}

export function canonicalize(value) {
  if (Array.isArray(value)) return value.map(canonicalize);
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.keys(value).sort().map((key) => [key, canonicalize(value[key])]));
  }
  return value;
}

export function stableStringify(value) {
  return `${JSON.stringify(canonicalize(value), null, 2)}\n`;
}

export function clone(value) {
  return JSON.parse(JSON.stringify(value));
}
