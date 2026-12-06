export const toolDefinitions = [{
  name: "ask_factorylens",
  description: "Send ONE clear question to the FactoryLens analysis engine (Python). The engine computes all numbers from the synthetic factory data. Use it only when the user is really asking for one of the supported analyses.",
  input_schema: { type: "object", properties: { question: { type: "string", description: "One clear question for the engine, in the user's language." } }, required: ["question"], additionalProperties: false }
}];
