export const MODELCARD_SCHEMA = {
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "https://aariv.me/modelcard-studio/schema/modelcard.schema.json",
  "title": "ModelCard Studio export",
  "description": "A deterministic offline model-card export written by ModelCard Studio.",
  "type": "object",
  "required": [
    "$schema",
    "schemaVersion",
    "card"
  ],
  "additionalProperties": false,
  "properties": {
    "$schema": {
      "const": "./schema/modelcard.schema.json"
    },
    "schemaVersion": {
      "const": "modelcard-studio/1"
    },
    "card": {
      "type": "object",
      "required": [
        "model",
        "use",
        "data",
        "evaluation",
        "examples",
        "limitations",
        "ethics"
      ],
      "additionalProperties": false,
      "properties": {
        "model": {
          "type": "object",
          "required": [
            "name",
            "version",
            "developer",
            "license",
            "contact"
          ],
          "additionalProperties": false,
          "properties": {
            "name": {
              "type": "string"
            },
            "version": {
              "type": "string"
            },
            "developer": {
              "type": "string"
            },
            "license": {
              "type": "string"
            },
            "contact": {
              "type": "string"
            }
          }
        },
        "use": {
          "type": "object",
          "required": [
            "intended",
            "users",
            "outOfScope"
          ],
          "additionalProperties": false,
          "properties": {
            "intended": {
              "type": "string"
            },
            "users": {
              "type": "string"
            },
            "outOfScope": {
              "type": "string"
            }
          }
        },
        "data": {
          "type": "object",
          "required": [
            "trainingProvenance",
            "preprocessing"
          ],
          "additionalProperties": false,
          "properties": {
            "trainingProvenance": {
              "type": "string"
            },
            "preprocessing": {
              "type": "string"
            }
          }
        },
        "evaluation": {
          "type": "object",
          "required": [
            "summary",
            "rows"
          ],
          "additionalProperties": false,
          "properties": {
            "summary": {
              "type": "string"
            },
            "rows": {
              "type": "array",
              "items": {
                "type": "object",
                "required": [
                  "dataset",
                  "metric",
                  "value",
                  "slice",
                  "baseline",
                  "notes"
                ],
                "additionalProperties": false,
                "properties": {
                  "dataset": {
                    "type": "string"
                  },
                  "metric": {
                    "type": "string"
                  },
                  "value": {
                    "type": "string"
                  },
                  "slice": {
                    "type": "string"
                  },
                  "baseline": {
                    "type": "boolean"
                  },
                  "notes": {
                    "type": "string"
                  }
                }
              }
            }
          }
        },
        "examples": {
          "type": "array",
          "items": {
            "type": "object",
            "required": [
              "input",
              "output",
              "notes"
            ],
            "additionalProperties": false,
            "properties": {
              "input": {
                "type": "string"
              },
              "output": {
                "type": "string"
              },
              "notes": {
                "type": "string"
              }
            }
          }
        },
        "limitations": {
          "type": "string"
        },
        "ethics": {
          "type": "string"
        }
      }
    }
  }
};
