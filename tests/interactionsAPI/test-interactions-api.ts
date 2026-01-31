/**
 * Comprehensive test suite for Gemini Interactions API
 * 
 * Tests both Gemini 3 Pro and Gemini 3 Flash models with:
 * - Structured output (JSON schema)
 * - Function calling
 * - Performance comparison
 * 
 * See interactionsAPI.md in this directory for comprehensive Interactions API documentation
 * and correct implementation patterns.
 * 
 * API Key: Loaded from VITE_GEMINI_API_KEY environment variable
 */

import * as path from 'path';
import { GoogleGenAI } from '@google/genai';
import { generateImage, generateImageTool } from '../../src/gemini/generateImage';

// Load .env file synchronously for Node.js
// Note: In ES modules, we need to use dotenv/config or load it before other imports
// For tsx, we can load it here
if (typeof process !== 'undefined') {
  try {
    // Try to load dotenv - tsx supports this
    const dotenv = await import('dotenv');
    dotenv.config();
  } catch (e) {
    // dotenv not available or already loaded
  }
}

// Models to test
const MODELS = {
  PRO: 'gemini-3-pro-preview',
  FLASH: 'gemini-3-flash-preview',
} as const;

// Test results interface
interface TestResult {
  testName: string;
  model: string;
  success: boolean;
  duration: number;
  error?: string;
  data?: any;
  validationPassed?: boolean;
}

interface ComparisonResult {
  testName: string;
  proResult: TestResult;
  flashResult: TestResult;
  speedDifference: number; // percentage
  qualityNotes?: string;
}

// ============================================================================
// API Key Loading
// ============================================================================

function getApiKey(): string {
  // Try Vite environment variable first (browser/Vite context)
  if (typeof import.meta !== 'undefined' && (import.meta as any).env?.VITE_GEMINI_API_KEY) {
    return (import.meta as any).env.VITE_GEMINI_API_KEY;
  }
  
  // Node.js environment variable (from .env file or system env)
  if (typeof process !== 'undefined' && process.env?.VITE_GEMINI_API_KEY) {
    return process.env.VITE_GEMINI_API_KEY;
  }
  
  throw new Error(
    'VITE_GEMINI_API_KEY not found. Please set it in your .env file or environment variables.\n' +
    'Make sure your .env file is in the project root and contains: VITE_GEMINI_API_KEY=your_key_here\n' +
    'Or set it as an environment variable: $env:VITE_GEMINI_API_KEY="your_key_here" (PowerShell)'
  );
}

// ============================================================================
// Helper Functions
// ============================================================================

function measureTime<T>(fn: () => Promise<T>): Promise<{ result: T; duration: number }> {
  const start = Date.now();
  return fn().then(result => ({
    result,
    duration: Date.now() - start,
  }));
}

function validateJSONSchema(data: any, schema: any): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  
  if (schema.type === 'object') {
    if (typeof data !== 'object' || data === null || Array.isArray(data)) {
      errors.push(`Expected object, got ${typeof data}`);
      return { valid: false, errors };
    }
    
    // Check required fields
    if (schema.required) {
      for (const field of schema.required) {
        if (!(field in data)) {
          errors.push(`Missing required field: ${field}`);
        }
      }
    }
    
    // Check properties
    if (schema.properties) {
      for (const [key, propSchema] of Object.entries(schema.properties)) {
        if (key in data) {
          const value = data[key];
          const propSchemaTyped = propSchema as any;
          
          if (propSchemaTyped.type === 'string' && typeof value !== 'string') {
            errors.push(`Field ${key}: expected string, got ${typeof value}`);
          } else if (propSchemaTyped.type === 'number' && typeof value !== 'number') {
            errors.push(`Field ${key}: expected number, got ${typeof value}`);
          } else if (propSchemaTyped.type === 'array' && !Array.isArray(value)) {
            errors.push(`Field ${key}: expected array, got ${typeof value}`);
          } else if (propSchemaTyped.type === 'boolean' && typeof value !== 'boolean') {
            errors.push(`Field ${key}: expected boolean, got ${typeof value}`);
          }
          
          // Check enum
          if (propSchemaTyped.enum && !propSchemaTyped.enum.includes(value)) {
            errors.push(`Field ${key}: value "${value}" not in enum ${JSON.stringify(propSchemaTyped.enum)}`);
          }
        }
      }
    }
  } else if (schema.type === 'array') {
    if (!Array.isArray(data)) {
      errors.push(`Expected array, got ${typeof data}`);
      return { valid: false, errors };
    }
    
    if (schema.items) {
      data.forEach((item, index) => {
        const itemValidation = validateJSONSchema(item, schema.items);
        if (!itemValidation.valid) {
          errors.push(`Array item ${index}: ${itemValidation.errors.join(', ')}`);
        }
      });
    }
  }
  
  return { valid: errors.length === 0, errors };
}

// ============================================================================
// Structured Output Tests
// ============================================================================

/**
 * Test 1: Simple structured output (terrain classification)
 */
async function testStructuredOutputSimple(
  client: GoogleGenAI,
  model: string
): Promise<TestResult> {
  const testName = 'Structured Output - Simple Terrain Classification';
  
  const schema = {
    type: 'object',
    properties: {
      terrainType: {
        type: 'string',
        description: 'Type of terrain',
        enum: ['mountain', 'forest', 'desert', 'ocean', 'plains'],
      },
      coordinates: {
        type: 'object',
        properties: {
          x: { type: 'number', description: 'X coordinate' },
          y: { type: 'number', description: 'Y coordinate' },
        },
        required: ['x', 'y'],
      },
      elevation: {
        type: 'number',
        description: 'Elevation in meters',
        minimum: 0,
        maximum: 8848,
      },
    },
    required: ['terrainType', 'coordinates', 'elevation'],
  };
  
  const prompt = 'Analyze a terrain at coordinates (45, 67) with elevation 1200m. Classify it as one of: mountain, forest, desert, ocean, or plains.';
  
  try {
    const result = await measureTime(async () => {
      return await (client.interactions.create as any)({
        model,
        input: prompt,
        response_format: schema,
      });
    });
    const interaction: any = result.result;
    const duration = result.duration;
    
    // Handle interaction type - check if it's not a stream
    if (!interaction || typeof interaction !== 'object' || !('outputs' in interaction) || !interaction.outputs) {
      throw new Error('Invalid interaction response: no outputs');
    }
    
    // Extract JSON from text output
    const textOutput = (interaction.outputs as any[]).find((o: any) => o.type === 'text');
    if (!textOutput || !('text' in textOutput)) {
      throw new Error('No text output found');
    }
    
    const parsed = JSON.parse((textOutput as any).text);
    const validation = validateJSONSchema(parsed, schema);
    
    return {
      testName,
      model,
      success: true,
      duration,
      data: parsed,
      validationPassed: validation.valid,
    };
  } catch (error: any) {
    return {
      testName,
      model,
      success: false,
      duration: 0,
      error: error.message || String(error),
    };
  }
}

/**
 * Test 2: Complex structured output (map region analysis)
 */
async function testStructuredOutputComplex(
  client: GoogleGenAI,
  model: string
): Promise<TestResult> {
  const testName = 'Structured Output - Complex Map Region Analysis';
  
  const schema = {
    type: 'object',
    properties: {
      regions: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            name: { type: 'string', description: 'Region name' },
            type: {
              type: 'string',
              enum: ['settlement', 'road', 'landmark'],
            },
            cells: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  x: { type: 'number' },
                  y: { type: 'number' },
                },
                required: ['x', 'y'],
              },
            },
            description: { type: 'string', description: 'Region description' },
          },
          required: ['name', 'type', 'cells'],
        },
        minItems: 1,
        maxItems: 10,
      },
      summary: {
        type: 'string',
        description: 'Overall map summary',
      },
    },
    required: ['regions', 'summary'],
  };
  
  const prompt = `Analyze a Journey to the West themed map with the following features:
- A settlement region at coordinates (10,15) to (15,20) - name it thematically
- A road connecting (15,20) to (25,30) - name it as a path
- A landmark at (20,25) - name it as an entrance

Provide a structured analysis with all regions and a summary.`;
  
  try {
    const result = await measureTime(async () => {
      return await (client.interactions.create as any)({
        model,
        input: prompt,
        response_format: schema,
      });
    });
    const interaction: any = result.result;
    const duration = result.duration;
    
    // Handle interaction type - check if it's not a stream
    if (!interaction || typeof interaction !== 'object' || !('outputs' in interaction) || !interaction.outputs) {
      throw new Error('Invalid interaction response: no outputs');
    }
    
    const textOutput = (interaction.outputs as any[]).find((o: any) => o.type === 'text');
    if (!textOutput) {
      throw new Error('No text output found');
    }
    
    const parsed = JSON.parse((textOutput as any).text);
    const validation = validateJSONSchema(parsed, schema);
    
    return {
      testName,
      model,
      success: true,
      duration,
      data: parsed,
      validationPassed: validation.valid,
    };
  } catch (error: any) {
    return {
      testName,
      model,
      success: false,
      duration: 0,
      error: error.message || String(error),
    };
  }
}

/**
 * Test 3: Enum-based structured output (entrance types)
 */
async function testStructuredOutputEnum(
  client: GoogleGenAI,
  model: string
): Promise<TestResult> {
  const testName = 'Structured Output - Enum-based Entrance Types';
  
  const schema = {
    type: 'object',
    properties: {
      entranceType: {
        type: 'string',
        enum: [
          'city_gate',
          'ferry_pond',
          'demon_lair_cave',
          'mountain_pass',
          'forest_path',
          'bridge',
          'temple_gate',
          'village_entrance',
        ],
        description: 'Type of entrance',
      },
      location: {
        type: 'object',
        properties: {
          x: { type: 'number' },
          y: { type: 'number' },
        },
        required: ['x', 'y'],
      },
      landmark: {
        type: 'string',
        description: 'Descriptive landmark name',
      },
      description: {
        type: 'string',
        description: 'Why this entrance type was chosen',
      },
    },
    required: ['entranceType', 'location', 'landmark'],
  };
  
  const prompt = `A road connects to a settlement near water at coordinates (50, 60). 
Determine the appropriate entrance type and create a thematic landmark name for a Journey to the West game.`;
  
  try {
    const result = await measureTime(async () => {
      return await (client.interactions.create as any)({
        model,
        input: prompt,
        response_format: schema,
      });
    });
    const interaction: any = result.result;
    const duration = result.duration;
    
    // Handle interaction type - check if it's not a stream
    if (!interaction || typeof interaction !== 'object' || !('outputs' in interaction) || !interaction.outputs) {
      throw new Error('Invalid interaction response: no outputs');
    }
    
    const textOutput = (interaction.outputs as any[]).find((o: any) => o.type === 'text');
    if (!textOutput) {
      throw new Error('No text output found');
    }
    
    const parsed = JSON.parse((textOutput as any).text);
    const validation = validateJSONSchema(parsed, schema);
    
    return {
      testName,
      model,
      success: true,
      duration,
      data: parsed,
      validationPassed: validation.valid,
    };
  } catch (error: any) {
    return {
      testName,
      model,
      success: false,
      duration: 0,
      error: error.message || String(error),
    };
  }
}

// ============================================================================
// Function Calling Tests
// ============================================================================

/**
 * Test 4: Basic function calling (get weather simulation)
 */
async function testFunctionCallingBasic(
  client: GoogleGenAI,
  model: string
): Promise<TestResult> {
  const testName = 'Function Calling - Basic Weather Simulation';
  
  const weatherTool = {
    type: 'function' as const,
    name: 'get_weather',
    description: 'Gets the weather for a given location',
    parameters: {
      type: 'object' as const,
      properties: {
        location: {
          type: 'string' as const,
          description: 'The city and state, e.g., San Francisco, CA',
        },
      },
      required: ['location'],
    },
  };
  
  const prompt = 'What is the weather in Paris, France?';
  
  try {
    const { result: interaction, duration } = await measureTime(async () => {
      let currentInteraction = await client.interactions.create({
        model,
        input: prompt,
        tools: [weatherTool],
      });
      
      // Handle interaction type - check if it's not a stream
      if (!('outputs' in currentInteraction) || !currentInteraction.outputs) {
        throw new Error('Invalid interaction response: no outputs');
      }
      
      // Handle function calls
      const functionCalls: any[] = [];
      for (const output of currentInteraction.outputs) {
        if ((output as any).type === 'function_call') {
          functionCalls.push(output);
        }
      }
      
      if (functionCalls.length > 0) {
        // Execute function (simulated)
        const functionResults = functionCalls.map(fc => ({
          type: 'function_result' as const,
          name: (fc as any).name,
          call_id: (fc as any).id,
          result: JSON.stringify({
            location: (fc as any).arguments.location,
            temperature: 22,
            condition: 'sunny',
            humidity: 65,
          }),
        }));
        
        // Send results back
        currentInteraction = await client.interactions.create({
          model,
          previous_interaction_id: currentInteraction.id,
          input: functionResults,
        });
      }
      
      return currentInteraction;
    });
    
    // Handle interaction type - check if it's not a stream
    if (!('outputs' in interaction) || !interaction.outputs) {
      throw new Error('Invalid interaction response: no outputs');
    }
    
    const textOutput = interaction.outputs.find((o: any) => o.type === 'text');
    const functionCallOutput = interaction.outputs.find((o: any) => o.type === 'function_call');
    
    return {
      testName,
      model,
      success: true,
      duration,
      data: {
        hasFunctionCall: !!functionCallOutput,
        hasTextResponse: !!textOutput,
        textResponse: textOutput && 'text' in textOutput ? (textOutput as any).text : undefined,
      },
    };
  } catch (error: any) {
    return {
      testName,
      model,
      success: false,
      duration: 0,
      error: error.message || String(error),
    };
  }
}

/**
 * Test 5: Complex function calling (terrain analysis)
 */
async function testFunctionCallingComplex(
  client: GoogleGenAI,
  model: string
): Promise<TestResult> {
  const testName = 'Function Calling - Complex Terrain Analysis';
  
  const tools = [
    {
      type: 'function' as const,
      name: 'analyze_terrain',
      description: 'Analyzes terrain characteristics at given coordinates',
      parameters: {
        type: 'object' as const,
        properties: {
          x: { type: 'number' as const, description: 'X coordinate' },
          y: { type: 'number' as const, description: 'Y coordinate' },
        },
        required: ['x', 'y'],
      },
    },
    {
      type: 'function' as const,
      name: 'name_region',
      description: 'Names a region based on terrain analysis',
      parameters: {
        type: 'object' as const,
        properties: {
          name: { type: 'string' as const, description: 'Region name' },
          coordinates: {
            type: 'array' as const,
            items: {
              type: 'object' as const,
              properties: {
                x: { type: 'number' as const },
                y: { type: 'number' as const },
              },
            },
            description: 'Array of coordinates in the region',
          },
        },
        required: ['name', 'coordinates'],
      },
    },
  ];
  
  const prompt = `Analyze the terrain at coordinates (30, 40) and (35, 45), then name the region thematically for a Journey to the West game.`;
  
  try {
    const { result: interaction, duration } = await measureTime(async () => {
      let currentInteraction = await client.interactions.create({
        model,
        input: prompt,
        tools,
      });
      
      const maxIterations = 5;
      for (let i = 0; i < maxIterations; i++) {
        // Handle interaction type - check if it's not a stream
        if (!('outputs' in currentInteraction) || !currentInteraction.outputs) {
          break;
        }
        
        const functionCalls = currentInteraction.outputs.filter(
          (o: any) => o.type === 'function_call'
        );
        
        if (functionCalls.length === 0) {
          break;
        }
        
        // Execute functions
        const functionResults = functionCalls.map((fc: any) => {
          if (fc.type === 'function_call') {
            if (fc.name === 'analyze_terrain') {
              return {
                type: 'function_result' as const,
                name: fc.name,
                call_id: fc.id,
                result: JSON.stringify({
                  terrainType: 'mountain',
                  elevation: 1500,
                  features: ['rocky', 'forested'],
                }),
              };
            } else if (fc.name === 'name_region') {
              return {
                type: 'function_result' as const,
                name: fc.name,
                call_id: fc.id,
                result: JSON.stringify({
                  success: true,
                  message: `Region "${fc.arguments.name}" named successfully`,
                }),
              };
            }
          }
          return null;
        }).filter(Boolean) as any[];
        
        if (functionResults.length > 0) {
          currentInteraction = await client.interactions.create({
            model,
            previous_interaction_id: currentInteraction.id,
            input: functionResults,
          });
        }
      }
      
      // Ensure we have outputs before returning
      if (!('outputs' in currentInteraction) || !currentInteraction.outputs) {
        // If no outputs, the interaction might be a stream or empty - try to get a response
        // by checking if it's a valid interaction object
        if (currentInteraction && typeof currentInteraction === 'object' && 'id' in currentInteraction) {
          // Valid interaction but no outputs yet - might need to wait or it's complete
          // Return it anyway and let the error handling catch it
        }
      }
      return currentInteraction;
    });
    
    // Handle interaction type - check if it's not a stream
    if (!interaction || typeof interaction !== 'object') {
      throw new Error('Invalid interaction response: interaction is not an object');
    }
    
    if (!('outputs' in interaction) || !interaction.outputs) {
      // Some interactions might not have outputs if they're still processing
      // Return a result indicating this
      return {
        testName,
        model,
        success: false,
        duration,
        error: 'Interaction completed but no outputs available - may need additional processing',
        data: {
          hasInteraction: true,
          hasOutputs: false,
        },
      };
    }
    
    const functionCalls = interaction.outputs.filter((o: any) => o.type === 'function_call');
    const textOutput = interaction.outputs.find((o: any) => o.type === 'text');
    
    return {
      testName,
      model,
      success: true,
      duration,
      data: {
        functionCallCount: functionCalls.length,
        hasTextResponse: !!textOutput,
        textResponse: textOutput && 'text' in textOutput ? (textOutput as any).text : undefined,
      },
    };
  } catch (error: any) {
    return {
      testName,
      model,
      success: false,
      duration: 0,
      error: error.message || String(error),
    };
  }
}

/**
 * Test 6: Multi-turn function calling
 */
async function testFunctionCallingMultiTurn(
  client: GoogleGenAI,
  model: string
): Promise<TestResult> {
  const testName = 'Function Calling - Multi-turn Conversation';
  
  const tools = [
    {
      type: 'function' as const,
      name: 'get_map_info',
      description: 'Gets information about a map region',
      parameters: {
        type: 'object' as const,
        properties: {
          regionId: { type: 'string' as const, description: 'Region identifier' },
        },
        required: ['regionId'],
      },
    },
    {
      type: 'function' as const,
      name: 'suggest_name',
      description: 'Suggests a name based on context',
      parameters: {
        type: 'object' as const,
        properties: {
          context: { type: 'string' as const, description: 'Context for naming' },
        },
        required: ['context'],
      },
    },
  ];
  
  try {
    const { result: finalInteraction, duration } = await measureTime(async () => {
      // First turn
      let interaction = await client.interactions.create({
        model,
        input: 'Get information about region A1, then suggest a name for it.',
        tools,
      });
      
      // Process multiple turns
      const maxTurns = 3;
      for (let turn = 0; turn < maxTurns; turn++) {
        // Handle interaction type - check if it's not a stream
        if (!('outputs' in interaction) || !interaction.outputs) {
          break;
        }
        
        const functionCalls = interaction.outputs.filter(
          (o: any) => o.type === 'function_call'
        );
        
        if (functionCalls.length === 0) {
          break;
        }
        
        const functionResults = functionCalls.map((fc: any) => {
          if (fc.type === 'function_call') {
            if (fc.name === 'get_map_info') {
              return {
                type: 'function_result' as const,
                name: fc.name,
                call_id: fc.id,
                result: JSON.stringify({
                  regionId: fc.arguments.regionId,
                  terrain: 'mountain',
                  size: 'large',
                  theme: 'Journey to the West',
                }),
              };
            } else if (fc.name === 'suggest_name') {
              return {
                type: 'function_result' as const,
                name: fc.name,
                call_id: fc.id,
                result: JSON.stringify({
                  suggestion: 'Flower Fruit Mountain',
                  reasoning: 'Matches the mountain terrain and Journey to the West theme',
                }),
              };
            }
          }
          return null;
        }).filter(Boolean) as any[];
        
        if (functionResults.length > 0) {
          interaction = await client.interactions.create({
            model,
            previous_interaction_id: interaction.id,
            input: functionResults,
          });
        }
      }
      
      // Ensure we have outputs before returning
      if (!('outputs' in interaction) || !interaction.outputs) {
        // If no outputs, the interaction might be a stream or empty
        // Return it anyway and let the error handling catch it
      }
      return interaction;
    });
    
    // Handle interaction type - check if it's not a stream
    if (!finalInteraction || typeof finalInteraction !== 'object') {
      throw new Error('Invalid interaction response: interaction is not an object');
    }
    
    if (!('outputs' in finalInteraction) || !finalInteraction.outputs) {
      // Some interactions might not have outputs if they're still processing
      // Return a result indicating this
      return {
        testName,
        model,
        success: false,
        duration,
        error: 'Interaction completed but no outputs available - may need additional processing',
        data: {
          hasInteraction: true,
          hasOutputs: false,
        },
      };
    }
    
    const functionCalls = finalInteraction.outputs.filter(
      (o: any) => o.type === 'function_call'
    );
    const textOutput = finalInteraction.outputs.find((o: any) => o.type === 'text');
    
    return {
      testName,
      model,
      success: true,
      duration,
      data: {
        totalFunctionCalls: functionCalls.length,
        hasTextResponse: !!textOutput,
        textResponse: textOutput && 'text' in textOutput ? (textOutput as any).text : undefined,
      },
    };
  } catch (error: any) {
    return {
      testName,
      model,
      success: false,
      duration: 0,
      error: error.message || String(error),
    };
  }
}

/**
 * Test 7: Image generation via function call (generate_image tool)
 * Models call generate_image; we execute it using Nano Banana via the legacy
 * generateContent API. Callers only use Interactions API.
 */
async function testImageGenerationViaFunctionCall(
  client: GoogleGenAI,
  model: string
): Promise<TestResult> {
  const testName = 'Function Calling - Image Generation via generate_image';

  const prompt =
    'Generate an image of a Chinese temple in a mountain landscape for a Journey to the West game.';

  const saveToPath = path.join(process.cwd(), 'temp', 'generated-image.png');

  try {
    const { result: finalInteraction, duration } = await measureTime(async () => {
      let interaction = await client.interactions.create({
        model,
        input: prompt,
        tools: [generateImageTool],
      });

      if (!('outputs' in interaction) || !interaction.outputs) {
        throw new Error('Invalid interaction response: no outputs');
      }

      const generateImageCalls = interaction.outputs.filter(
        (o: any) => o.type === 'function_call' && o.name === 'generate_image'
      );

      if (generateImageCalls.length === 0) {
        // Model didn't call generate_image - return interaction as-is
        return interaction;
      }

      const functionResults: any[] = [];
      for (let i = 0; i < generateImageCalls.length; i++) {
        const fc = generateImageCalls[i];
        const promptArg = (fc as any).arguments?.prompt ?? prompt;
        const outputPath =
          generateImageCalls.length === 1
            ? saveToPath
            : path.join(process.cwd(), 'temp', `generated-image-${i}.png`);
        const result = await generateImage(client, promptArg, { saveToPath: outputPath });
        functionResults.push({
          type: 'function_result' as const,
          name: (fc as any).name,
          call_id: (fc as any).id,
          result: JSON.stringify(
            result.success
              ? {
                  success: true,
                  message: 'Image generated successfully',
                  ...(result.savedTo && { savedTo: result.savedTo }),
                }
              : { success: false, error: result.error }
          ),
        });
      }

      interaction = await client.interactions.create({
        model,
        previous_interaction_id: interaction.id,
        input: functionResults,
      });

      return interaction;
    });

    if (!finalInteraction || typeof finalInteraction !== 'object') {
      throw new Error('Invalid interaction response: interaction is not an object');
    }

    if (!('outputs' in finalInteraction) || !finalInteraction.outputs) {
      return {
        testName,
        model,
        success: false,
        duration: 0,
        error: 'Interaction completed but no outputs available',
      };
    }

    const generateImageCalls = (finalInteraction.outputs as any[]).filter(
      (o) => o.type === 'function_call' && o.name === 'generate_image'
    );
    const textOutput = (finalInteraction.outputs as any[]).find((o) => o.type === 'text');

    return {
      testName,
      model,
      success: true,
      duration,
      data: {
        generateImageCalled: generateImageCalls.length > 0,
        hasTextResponse: !!textOutput,
        textResponse: textOutput?.text,
      },
    };
  } catch (error: any) {
    return {
      testName,
      model,
      success: false,
      duration: 0,
      error: error.message || String(error),
    };
  }
}

// ============================================================================
// Test Runner
// ============================================================================

async function runAllTests(): Promise<void> {
  console.log('='.repeat(80));
  console.log('Gemini Interactions API Test Suite');
  console.log('Testing Gemini 3 Pro and Gemini 3 Flash');
  console.log('='.repeat(80));
  console.log();
  
  // Initialize client
  const apiKey = getApiKey();
  const client = new GoogleGenAI({ apiKey });
  
  console.log(`API Key: ${apiKey.substring(0, 8)}...`);
  console.log();
  
  const allResults: TestResult[] = [];
  const comparisons: ComparisonResult[] = [];
  
  // Structured Output Tests
  console.log('📊 STRUCTURED OUTPUT TESTS');
  console.log('-'.repeat(80));
  
  const structuredTests = [
    testStructuredOutputSimple,
    testStructuredOutputComplex,
    testStructuredOutputEnum,
  ];
  
  for (const testFn of structuredTests) {
    console.log(`\nRunning: ${testFn.name}...`);
    
    // Test Pro
    console.log(`  Testing ${MODELS.PRO}...`);
    const proResult = await testFn(client, MODELS.PRO);
    allResults.push(proResult);
    logResult(proResult);
    
    // Test Flash
    console.log(`  Testing ${MODELS.FLASH}...`);
    const flashResult = await testFn(client, MODELS.FLASH);
    allResults.push(flashResult);
    logResult(flashResult);
    
    // Compare
    if (proResult.success && flashResult.success) {
      const speedDiff = ((flashResult.duration - proResult.duration) / proResult.duration) * 100;
      comparisons.push({
        testName: proResult.testName,
        proResult,
        flashResult,
        speedDifference: speedDiff,
      });
    }
    
    // Small delay between tests
    await new Promise(resolve => setTimeout(resolve, 1000));
  }
  
  // Function Calling Tests
  console.log('\n\n🔧 FUNCTION CALLING TESTS');
  console.log('-'.repeat(80));
  
  const functionTests = [
    testFunctionCallingBasic,
    testFunctionCallingComplex,
    testFunctionCallingMultiTurn,
  ];
  
  for (const testFn of functionTests) {
    console.log(`\nRunning: ${testFn.name}...`);
    
    // Test Pro
    console.log(`  Testing ${MODELS.PRO}...`);
    const proResult = await testFn(client, MODELS.PRO);
    allResults.push(proResult);
    logResult(proResult);
    
    // Test Flash
    console.log(`  Testing ${MODELS.FLASH}...`);
    const flashResult = await testFn(client, MODELS.FLASH);
    allResults.push(flashResult);
    logResult(flashResult);
    
    // Compare
    if (proResult.success && flashResult.success) {
      const speedDiff = ((flashResult.duration - proResult.duration) / proResult.duration) * 100;
      comparisons.push({
        testName: proResult.testName,
        proResult,
        flashResult,
        speedDifference: speedDiff,
      });
    }
    
    // Small delay between tests
    await new Promise(resolve => setTimeout(resolve, 1000));
  }
  
  // Image Generation via Function Call
  console.log('\n\n🖼️ IMAGE GENERATION (generate_image tool)');
  console.log('-'.repeat(80));
  console.log('\nRunning: testImageGenerationViaFunctionCall...');
  console.log(`  Testing ${MODELS.FLASH}...`);
  const imageGenResult = await testImageGenerationViaFunctionCall(client, MODELS.FLASH);
  allResults.push(imageGenResult);
  logResult(imageGenResult);
  await new Promise(resolve => setTimeout(resolve, 1000));
  
  // Summary
  console.log('\n\n' + '='.repeat(80));
  console.log('TEST SUMMARY');
  console.log('='.repeat(80));
  
  const successful = allResults.filter(r => r.success).length;
  const total = allResults.length;
  console.log(`\nTotal Tests: ${total}`);
  console.log(`Successful: ${successful}`);
  console.log(`Failed: ${total - successful}`);
  
  // Comparison Summary
  console.log('\n' + '='.repeat(80));
  console.log('MODEL COMPARISON (Pro vs Flash)');
  console.log('='.repeat(80));
  
  for (const comp of comparisons) {
    console.log(`\n${comp.testName}:`);
    console.log(`  Pro:   ${comp.proResult.duration}ms ${comp.proResult.validationPassed !== undefined ? (comp.proResult.validationPassed ? '✓' : '✗') : ''}`);
    console.log(`  Flash: ${comp.flashResult.duration}ms ${comp.flashResult.validationPassed !== undefined ? (comp.flashResult.validationPassed ? '✓' : '✗') : ''}`);
    if (comp.speedDifference > 0) {
      console.log(`  Flash is ${comp.speedDifference.toFixed(1)}% slower`);
    } else {
      console.log(`  Flash is ${Math.abs(comp.speedDifference).toFixed(1)}% faster`);
    }
  }
  
  // Failed tests
  const failed = allResults.filter(r => !r.success);
  if (failed.length > 0) {
    console.log('\n' + '='.repeat(80));
    console.log('FAILED TESTS');
    console.log('='.repeat(80));
    for (const result of failed) {
      console.log(`\n${result.testName} (${result.model}):`);
      console.log(`  Error: ${result.error}`);
    }
  }
  
  console.log('\n' + '='.repeat(80));
  console.log('Test suite complete!');
  console.log('='.repeat(80));
}

function logResult(result: TestResult): void {
  if (result.success) {
    const validation = result.validationPassed !== undefined
      ? result.validationPassed ? '✓ Valid' : '✗ Invalid'
      : '';
    console.log(`    ✓ Success (${result.duration}ms) ${validation}`);
    if (result.data && typeof result.data === 'object') {
      console.log(`    Data: ${JSON.stringify(result.data).substring(0, 100)}...`);
    }
  } else {
    console.log(`    ✗ Failed: ${result.error}`);
  }
}

// ============================================================================
// Main Execution
// ============================================================================

// Run tests when executed directly
// Check if this file is being run as the main script
const isMainModule = 
  typeof process !== 'undefined' && 
  process.argv[1] && 
  (process.argv[1].includes('test-interactions-api') || 
   import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/')));

if (isMainModule) {
  // Node.js execution
  runAllTests()
    .then(() => {
      console.log('\n✅ All tests completed');
      process.exit(0);
    })
    .catch((error) => {
      console.error('\n❌ Test suite failed:', error);
      console.error(error);
      process.exit(1);
    });
}

// Export for use in other modules
export {
  runAllTests,
  testStructuredOutputSimple,
  testStructuredOutputComplex,
  testStructuredOutputEnum,
  testFunctionCallingBasic,
  testFunctionCallingComplex,
  testFunctionCallingMultiTurn,
  testImageGenerationViaFunctionCall,
  MODELS,
  type TestResult,
  type ComparisonResult,
};
