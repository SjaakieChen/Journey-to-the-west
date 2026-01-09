# Gemini Interactions API - Complete Implementation Guide

## Introduction

The **Gemini Interactions API** is Google's unified interface for interacting with Gemini models. It provides stateful conversations, improved function calling, and structured output capabilities. This guide focuses on the **correct** implementation patterns for the Interactions API, avoiding confusion with older API patterns.

### Why Use the Interactions API?

- ✅ **Stateful Conversations**: Server-managed conversation history via `previous_interaction_id`
- ✅ **Better Function Calling**: Improved function result handling with `call_id` matching
- ✅ **Structured Output**: Native JSON schema support via `response_format`
- ✅ **Future-Proof**: Google's new standard API for Gemini models
- ✅ **Unified Interface**: Single API for all interaction types

### Key Differences from Old APIs

| Feature | Old APIs (generateContent, startChat) | Interactions API |
|---------|--------------------------------------|------------------|
| **API Method** | `model.generateContent()` or `chat.sendMessage()` | `client.interactions.create()` |
| **Conversation State** | Manual history management (client-side) | Stateful with `previous_interaction_id` (server-side) |
| **Function Results** | `functionResponse` parts | `function_result` with `call_id` |
| **Structured Output** | Limited support | `response_format: { schema: ... }` |
| **Parameter Style** | camelCase | snake_case (`previous_interaction_id`, `generation_config`) |
| **Model Names** | `gemini-1.5-flash-latest` | `gemini-3-pro-preview`, `gemini-3-flash-preview` |

## Core Concepts

### 1. Interactions vs. Traditional APIs

The Interactions API uses a different mental model:

**Traditional API:**
```typescript
// Old way - manual history management
const chat = model.startChat({ history: [...] });
const result = await chat.sendMessage('Hello');
```

**Interactions API:**
```typescript
// New way - stateful conversations
let interaction = await client.interactions.create({ model, input: 'Hello' });
interaction = await client.interactions.create({ 
  model, 
  previous_interaction_id: interaction.id, 
  input: 'Continue...' 
});
```

### 2. Stateful Conversations

The Interactions API maintains conversation state server-side using `previous_interaction_id`. Each interaction returns an `id` that you use to continue the conversation.

**Key Points:**
- Always include `model` in subsequent calls (even with `previous_interaction_id`)
- Use `previous_interaction_id` to maintain context
- The server manages conversation history automatically

### 3. Function Calling

Function calling in the Interactions API uses a specific format:

**Function Definition:**
```typescript
const tools = [{
  type: 'function' as const,
  name: 'get_weather',
  description: 'Gets weather for a location',
  parameters: {
    type: 'object' as const,
    properties: {
      location: { type: 'string' as const, description: 'City name' }
    },
    required: ['location']
  }
}];
```

**Function Result Format:**
```typescript
{
  type: 'function_result',
  name: 'get_weather',
  call_id: functionCall.id,  // Must match the function call's id
  result: JSON.stringify({ temperature: 22, condition: 'sunny' })  // Can be plain string or JSON string
}
```

**Important:** 
- The `call_id` must exactly match the `id` from the function call output
- The `result` field can be a plain string or a JSON string (using `JSON.stringify()` for structured data)

### 4. Structured Output

Structured output uses the top-level `response_format` parameter (NOT `generation_config.response_json_schema`).

**Correct Format:**
```typescript
const interaction = await client.interactions.create({
  model: 'gemini-3-pro-preview',
  input: 'Your prompt',
  response_format: {  // Top-level parameter
    schema: {
      type: 'object',
      properties: {
        name: { type: 'string' },
        age: { type: 'number' }
      },
      required: ['name']
    }
  }
});
```

## Correct API Usage Patterns

### Initial Interaction

```typescript
import { GoogleGenAI } from '@google/genai';

const client = new GoogleGenAI({ apiKey: 'your-api-key' });

const interaction = await client.interactions.create({
  model: 'gemini-3-pro-preview',
  input: 'Your prompt here',
  tools: [/* function definitions */],  // Optional
  generation_config: {  // Optional
    temperature: 1.0,
    thinking_level: 'medium'  // Flash models: minimal, low, medium | Pro models: low, high
  }
});
```

### Stateful Continuation

```typescript
const nextInteraction = await client.interactions.create({
  model: 'gemini-3-pro-preview',  // Important: include model
  previous_interaction_id: interaction.id,  // Key: snake_case, not camelCase
  input: [/* function_results or text */],
});
```

**Critical:** Always include `model` in subsequent calls, even when using `previous_interaction_id`.

### Function Result Format

When the model calls a function, you must return results in this exact format:

```typescript
// Extract function calls from interaction
const functionCalls = interaction.outputs?.filter(
  (o: any) => o.type === 'function_call'
) as any[];

// Execute functions and format results
const functionResults = functionCalls.map((fc: any) => ({
  type: 'function_result' as const,
  name: fc.name,
  call_id: fc.id,  // Must match function call's id
  result: JSON.stringify({
    // Your function result data here
    success: true,
    data: { /* ... */ }
  })
}));

// Send results back
const nextInteraction = await client.interactions.create({
  model: 'gemini-3-pro-preview',
  previous_interaction_id: interaction.id,
  input: functionResults,  // Array of function_result objects
});
```

### Structured Output

```typescript
const schema = {
  type: 'object',
  properties: {
    terrainType: {
      type: 'string',
      enum: ['mountain', 'forest', 'desert']
    },
    coordinates: {
      type: 'object',
      properties: {
        x: { type: 'number' },
        y: { type: 'number' }
      },
      required: ['x', 'y']
    }
  },
  required: ['terrainType', 'coordinates']
};

const interaction = await client.interactions.create({
  model: 'gemini-3-pro-preview',
  input: 'Analyze terrain at (45, 67)',
  response_format: {  // Top-level, not in generation_config
    schema: schema
  }
});

// Extract JSON from text output
const textOutput = interaction.outputs?.find((o: any) => o.type === 'text');
const parsed = JSON.parse((textOutput as any).text);
```

## Common Mistakes and How to Avoid Them

### ❌ Wrong: Using camelCase Parameters

```typescript
// WRONG - will cause errors
await client.interactions.create({
  model,
  previousInteractionId: interaction.id,  // ❌ camelCase
  generationConfig: { temperature: 1.0 }  // ❌ camelCase
});
```

### ✅ Correct: Using snake_case Parameters

```typescript
// CORRECT
await client.interactions.create({
  model,
  previous_interaction_id: interaction.id,  // ✅ snake_case
  generation_config: { temperature: 1.0 }  // ✅ snake_case
});
```

### ❌ Wrong: Structured Output in generation_config

```typescript
// WRONG - will cause "no such field" error
await client.interactions.create({
  model,
  input: 'Your prompt',
  generation_config: {
    response_mime_type: 'application/json',
    response_json_schema: schema  // ❌ Wrong location
  }
});
```

### ✅ Correct: Top-level response_format

```typescript
// CORRECT
await client.interactions.create({
  model,
  input: 'Your prompt',
  response_format: {  // ✅ Top-level parameter
    schema: schema
  }
});
```

### ❌ Wrong: Using functionResponse Parts

```typescript
// WRONG - old API pattern
const functionResponse = {
  functionResponse: {
    name: 'get_weather',
    response: { temperature: 22 }
  }
};
```

### ✅ Correct: Using function_result with call_id

```typescript
// CORRECT
const functionResult = {
  type: 'function_result',
  name: 'get_weather',
  call_id: functionCall.id,  // ✅ Must match function call's id
  result: JSON.stringify({ temperature: 22 })
};
```

### ❌ Wrong: Manual Conversation History

```typescript
// WRONG - old pattern
const history = [];
history.push({ role: 'user', parts: [{ text: 'Hello' }] });
const result = await model.generateContent({ contents: history });
history.push({ role: 'model', parts: result.response.candidates[0].content.parts });
```

### ✅ Correct: Using previous_interaction_id

```typescript
// CORRECT - stateful conversations
let interaction = await client.interactions.create({ model, input: 'Hello' });
interaction = await client.interactions.create({
  model,
  previous_interaction_id: interaction.id,  // ✅ Server manages history
  input: 'Continue...'
});
```

### ❌ Wrong: Using Old Model Names

```typescript
// WRONG - old model names
const model = 'gemini-1.5-flash-latest';  // ❌ Old API model
```

### ✅ Correct: Using Interactions API Models

```typescript
// CORRECT - Interactions API models
const model = 'gemini-3-pro-preview';  // ✅ Interactions API model
// or
const model = 'gemini-3-flash-preview';  // ✅ Interactions API model
// Note: gemini-2.5-flash also exists but gemini-3-* models are recommended
```

## Output Handling

### Extracting Text

```typescript
function getTextOutput(interaction: any): string | null {
  if (!interaction?.outputs) return null;
  
  const textOutput = interaction.outputs.find((o: any) => o.type === 'text');
  return textOutput?.text || null;
}

const text = getTextOutput(interaction);
```

### Extracting Function Calls

```typescript
const functionCalls = interaction.outputs?.filter(
  (o: any) => o.type === 'function_call'
) as any[];

// Access function call details
for (const fc of functionCalls) {
  console.log(`Function: ${fc.name}`);
  console.log(`Arguments:`, fc.arguments);
  console.log(`ID: ${fc.id}`);  // Use this for call_id in function_result
}
```

### Type Safety

The Interactions API returns `Interaction | Stream<InteractionSSEEvent>`. Always check for outputs:

```typescript
if (!interaction || typeof interaction !== 'object' || !('outputs' in interaction)) {
  throw new Error('Invalid interaction response');
}

if (!interaction.outputs || !Array.isArray(interaction.outputs)) {
  throw new Error('No outputs available');
}

// Use type assertions when needed for TypeScript strictness
const textOutput = (interaction.outputs as any[]).find((o: any) => o.type === 'text');
```

## Multi-Turn Conversation Patterns

### Pattern 1: Simple Stateful Conversation

```typescript
let interaction = await client.interactions.create({ 
  model: 'gemini-3-pro-preview', 
  input: 'Hello, my name is Alice' 
});

interaction = await client.interactions.create({ 
  model: 'gemini-3-pro-preview',  // Include model
  previous_interaction_id: interaction.id, 
  input: 'What is my name?' 
});

const text = getTextOutput(interaction);
// Model should remember: "Alice"
```

### Pattern 2: Function Calling Loop

```typescript
let interaction = await client.interactions.create({ 
  model: 'gemini-3-pro-preview', 
  input: prompt, 
  tools: [weatherTool] 
});

const maxIterations = 10;
for (let i = 0; i < maxIterations; i++) {
  // Extract function calls
  const functionCalls = interaction.outputs?.filter(
    (o: any) => o.type === 'function_call'
  ) as any[];
  
  if (functionCalls.length === 0) {
    break;  // No more function calls, done
  }
  
  // Execute functions
  const functionResults = functionCalls.map((fc: any) => ({
    type: 'function_result' as const,
    name: fc.name,
    call_id: fc.id,
    result: JSON.stringify(executeFunction(fc))
  }));
  
  // Continue conversation
  interaction = await client.interactions.create({
    model: 'gemini-3-pro-preview',
    previous_interaction_id: interaction.id,
    input: functionResults,
  });
}
```

### Pattern 3: Self-Terminating Tasks

```typescript
const tools = [
  {
    type: 'function' as const,
    name: 'end_conversation',
    description: 'Call when task is complete',
    parameters: {
      type: 'object' as const,
      properties: {
        reason: { type: 'string' as const }
      },
      required: ['reason']
    }
  }
];

let interaction = await client.interactions.create({ model, input: prompt, tools });

while (true) {
  // Check for end_conversation call
  const endCall = interaction.outputs?.find(
    (o: any) => o.type === 'function_call' && o.name === 'end_conversation'
  );
  
  if (endCall) {
    console.log(`Task complete: ${endCall.arguments.reason}`);
    break;  // Stop loop
  }
  
  // Process other function calls...
  // Continue conversation...
}
```

## Environment Setup

### API Key Configuration

1. Create a `.env` file in the project root:
```env
VITE_GEMINI_API_KEY=your_api_key_here
```

2. Load environment variables in Node.js/tsx:
```typescript
import 'dotenv/config';  // At the top of your file
```

3. Access the API key:
```typescript
function getApiKey(): string {
  // Try Vite environment variable first (browser/Vite context)
  if (typeof import.meta !== 'undefined' && (import.meta as any).env?.VITE_GEMINI_API_KEY) {
    return (import.meta as any).env.VITE_GEMINI_API_KEY;
  }
  
  // Node.js environment variable (from .env file or system env)
  if (typeof process !== 'undefined' && process.env?.VITE_GEMINI_API_KEY) {
    return process.env.VITE_GEMINI_API_KEY;
  }
  
  throw new Error('VITE_GEMINI_API_KEY not found');
}
```

### Package Requirements

- `@google/genai`: v1.34.0+ (Interactions API support)
- `dotenv`: For loading environment variables in Node.js
- `tsx`: For running TypeScript files directly

### Thinking Level Support by Model

The `thinking_level` parameter in `generation_config` has different support by model type:

- **Flash Models** (e.g., `gemini-3-flash-preview`): Support `minimal`, `low`, and `medium`
- **Pro Models** (e.g., `gemini-3-pro-preview`): Support `low` and `high`

Choose the appropriate level based on your task complexity and latency requirements.

## Testing

This directory contains comprehensive test suites for the Interactions API:

### Run Structured Output Tests

```bash
pnpm test:gemini
```

Tests:
- Simple structured output (terrain classification)
- Complex structured output (map region analysis)
- Enum-based structured output (entrance types)
- Function calling (basic and complex)
- Multi-turn function calling

### Run Multi-Turn Tests

```bash
pnpm test:multiturn
```

Tests:
- Simple multi-turn conversation (context maintenance)
- Multi-turn with function calling
- Multi-turn with multiple sequential function calls
- Self-terminating library research (model calls `end_conversation`)

Both test suites compare Gemini 3 Pro vs Gemini 3 Flash models for performance and quality.

## Reference Examples

The test files in this directory serve as reference implementations:

- **[test-interactions-api.ts](test-interactions-api.ts)** - Structured output and function calling examples
- **[test-multiturn.ts](test-multiturn.ts)** - Stateful conversations and self-termination examples

These files demonstrate:
- Correct parameter usage (snake_case)
- Proper function result formatting
- Stateful conversation patterns
- Error handling and type safety
- Output extraction patterns

## Summary of Key Points

1. **Always use snake_case** for API parameters (`previous_interaction_id`, `generation_config`)
2. **Always include `model`** in subsequent calls, even with `previous_interaction_id`
3. **Use top-level `response_format`** for structured output, not `generation_config.response_json_schema`
4. **Match `call_id` exactly** when returning function results
5. **Use Interactions API models** (`gemini-3-pro-preview`, `gemini-3-flash-preview`)
6. **Check for `outputs`** before accessing interaction data
7. **Use `previous_interaction_id`** for stateful conversations instead of manual history management

## Additional Resources

- [Google AI Studio](https://aistudio.google.com/) - Test the API interactively
- [Gemini API Documentation](https://ai.google.dev/gemini-api/docs) - Official documentation
- [@google/genai Package](https://www.npmjs.com/package/@google/genai) - NPM package

---

**Remember:** The Interactions API is different from traditional APIs. Always refer to this guide when implementing Interactions API features to avoid common mistakes.
