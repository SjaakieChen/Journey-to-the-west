/**
 * Multi-Turn Conversation Tests for Gemini Interactions API
 * 
 * Tests stateful conversations using previous_interaction_id
 * Following the official Gemini Interactions API documentation format
 * 
 * See interactionsAPI.md in this directory for comprehensive Interactions API documentation
 * and correct implementation patterns.
 * 
 * API Key: Loaded from VITE_GEMINI_API_KEY environment variable
 */

import 'dotenv/config';
import { GoogleGenAI } from '@google/genai';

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
  turns: number;
  error?: string;
  data?: {
    responses: string[];
    contextMaintained?: boolean;
    functionCallsCount?: number;
    selfTerminated?: boolean;
    foundAnswer?: boolean;
    articlesFetched?: string[];
    terminationReason?: string;
    hitLimit?: boolean;
  };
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

function getTextOutput(interaction: any): string | null {
  if (!interaction || typeof interaction !== 'object' || !('outputs' in interaction)) {
    return null;
  }
  
  if (!interaction.outputs || !Array.isArray(interaction.outputs)) {
    return null;
  }
  
  const textOutput = interaction.outputs.find((o: any) => o.type === 'text');
  if (textOutput && 'text' in textOutput) {
    return (textOutput as any).text;
  }
  
  return null;
}

// ============================================================================
// Test 1: Simple Multi-Turn (No Functions)
// ============================================================================

async function testSimpleMultiTurn(
  client: GoogleGenAI,
  model: string
): Promise<TestResult> {
  const testName = 'Simple Multi-Turn Conversation';
  
  try {
    const { result, duration } = await measureTime(async () => {
      const responses: string[] = [];
      
      // Turn 1: User introduces themselves
      console.log(`    Turn 1: User introduces themselves...`);
      let interaction = await client.interactions.create({
        model,
        input: 'Hi, my name is Alice. I am a game developer working on a Journey to the West themed game.',
      });
      
      const response1 = getTextOutput(interaction);
      if (response1) {
        responses.push(response1);
        console.log(`      Model: ${response1.substring(0, 100)}...`);
      }
      
      if (!interaction || !interaction.id) {
        throw new Error('First interaction failed or missing ID');
      }
      
      // Turn 2: Ask model to recall the name
      console.log(`    Turn 2: Asking model to recall name...`);
      interaction = await client.interactions.create({
        model,  // Important: include model in subsequent calls
        input: 'What is my name?',
        previous_interaction_id: interaction.id,
      });
      
      const response2 = getTextOutput(interaction);
      if (response2) {
        responses.push(response2);
        console.log(`      Model: ${response2.substring(0, 100)}...`);
      }
      
      // Turn 3: Ask a follow-up question
      console.log(`    Turn 3: Asking follow-up question...`);
      interaction = await client.interactions.create({
        model,
        input: 'What theme is my game about?',
        previous_interaction_id: interaction.id,
      });
      
      const response3 = getTextOutput(interaction);
      if (response3) {
        responses.push(response3);
        console.log(`      Model: ${response3.substring(0, 100)}...`);
      }
      
      return {
        responses,
        finalInteraction: interaction,
        contextMaintained: response2?.toLowerCase().includes('alice') || false,
      };
    });
    
    return {
      testName,
      model,
      success: true,
      duration,
      turns: 3,
      data: {
        responses: result.responses,
        contextMaintained: result.contextMaintained,
      },
    };
  } catch (error: any) {
    return {
      testName,
      model,
      success: false,
      duration: 0,
      turns: 0,
      error: error.message || String(error),
    };
  }
}

// ============================================================================
// Test 2: Multi-Turn with Function Calling
// ============================================================================

async function testMultiTurnWithFunctionCalling(
  client: GoogleGenAI,
  model: string
): Promise<TestResult> {
  const testName = 'Multi-Turn with Function Calling';
  
  const weatherTool = {
    type: 'function' as const,
    name: 'get_weather',
    description: 'Gets the current weather for a given location',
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
  
  try {
    const { result, duration } = await measureTime(async () => {
      const responses: string[] = [];
      let functionCallsCount = 0;
      
      // Turn 1: Request that requires function call
      console.log(`    Turn 1: Requesting weather information...`);
      let interaction = await client.interactions.create({
        model,
        input: 'What is the weather in Tokyo, Japan?',
        tools: [weatherTool],
      });
      
      const response1 = getTextOutput(interaction);
      if (response1) {
        responses.push(response1);
        console.log(`      Model: ${response1.substring(0, 100)}...`);
      }
      
      // Check for function calls
      if (!interaction || !interaction.outputs) {
        throw new Error('First interaction has no outputs');
      }
      
      const functionCalls = interaction.outputs.filter((o: any) => o.type === 'function_call') as any[];
      functionCallsCount = functionCalls.length;
      
      if (functionCalls.length === 0) {
        console.log(`      No function calls made - model answered directly`);
        return {
          responses,
          finalInteraction: interaction,
          functionCallsCount: 0,
        };
      }
      
      console.log(`      Function call detected: ${functionCalls[0].name}`);
      
      // Turn 2: Send function result
      console.log(`    Turn 2: Sending function result...`);
      const functionResults = functionCalls.map((fc: any) => ({
        type: 'function_result' as const,
        name: fc.name,
        call_id: fc.id,
        result: JSON.stringify({
          location: fc.arguments.location,
          temperature: 22,
          condition: 'sunny',
          humidity: 65,
          windSpeed: 10,
        }),
      }));
      
      interaction = await client.interactions.create({
        model,  // Important: include model
        previous_interaction_id: interaction.id,
        input: functionResults,
      });
      
      const response2 = getTextOutput(interaction);
      if (response2) {
        responses.push(response2);
        console.log(`      Model: ${response2.substring(0, 100)}...`);
      }
      
      // Turn 3: Continue conversation based on function result
      console.log(`    Turn 3: Asking follow-up about weather...`);
      interaction = await client.interactions.create({
        model,
        input: 'Is that good weather for outdoor activities?',
        previous_interaction_id: interaction.id,
      });
      
      const response3 = getTextOutput(interaction);
      if (response3) {
        responses.push(response3);
        console.log(`      Model: ${response3.substring(0, 100)}...`);
      }
      
      return {
        responses,
        finalInteraction: interaction,
        functionCallsCount,
      };
    });
    
    return {
      testName,
      model,
      success: true,
      duration,
      turns: 3,
      data: {
        responses: result.responses,
        functionCallsCount: result.functionCallsCount,
      },
    };
  } catch (error: any) {
    return {
      testName,
      model,
      success: false,
      duration: 0,
      turns: 0,
      error: error.message || String(error),
    };
  }
}

// ============================================================================
// Test 3: Multi-Turn with Multiple Function Calls
// ============================================================================

async function testMultiTurnMultipleFunctions(
  client: GoogleGenAI,
  model: string
): Promise<TestResult> {
  const testName = 'Multi-Turn with Multiple Sequential Function Calls';
  
  const tools = [
    {
      type: 'function' as const,
      name: 'get_location_info',
      description: 'Gets information about a geographic location',
      parameters: {
        type: 'object' as const,
        properties: {
          location: { type: 'string' as const, description: 'Location name' },
        },
        required: ['location'],
      },
    },
    {
      type: 'function' as const,
      name: 'get_historical_context',
      description: 'Gets historical context for a location',
      parameters: {
        type: 'object' as const,
        properties: {
          location: { type: 'string' as const, description: 'Location name' },
        },
        required: ['location'],
      },
    },
  ];
  
  try {
    const { result, duration } = await measureTime(async () => {
      const responses: string[] = [];
      let totalFunctionCalls = 0;
      let turnCount = 0;
      
      // Turn 1: Request that may trigger multiple function calls
      console.log(`    Turn 1: Requesting comprehensive location information...`);
      turnCount++;
      let interaction = await client.interactions.create({
        model,
        input: 'Tell me about Mount Tai in China. I need both current information and historical context.',
        tools,
      });
      
      const maxIterations = 5;
      
      // Process multiple turns with function calls
      for (let iteration = 0; iteration < maxIterations; iteration++) {
        if (!interaction || !interaction.outputs) {
          break;
        }
        
        const functionCalls = interaction.outputs.filter((o: any) => o.type === 'function_call');
        
        if (functionCalls.length === 0) {
          // No more function calls, get final text response
          const textResponse = getTextOutput(interaction);
          if (textResponse) {
            responses.push(textResponse);
            console.log(`      Final response: ${textResponse.substring(0, 100)}...`);
          }
          break;
        }
        
        totalFunctionCalls += functionCalls.length;
        turnCount++;
        console.log(`    Turn ${turnCount}: Processing ${functionCalls.length} function call(s)...`);
        
        // Execute functions
        const functionResults = functionCalls.map((fc: any) => {
          if (fc.name === 'get_location_info') {
            return {
              type: 'function_result' as const,
              name: fc.name,
              call_id: fc.id,
              result: JSON.stringify({
                location: fc.arguments.location,
                elevation: 1545,
                type: 'mountain',
                significance: 'One of the Five Great Mountains of China',
              }),
            };
          } else if (fc.name === 'get_historical_context') {
            return {
              type: 'function_result' as const,
              name: fc.name,
              call_id: fc.id,
              result: JSON.stringify({
                location: fc.arguments.location,
                historicalSignificance: 'Sacred mountain in Chinese culture, site of imperial ceremonies',
                culturalImportance: 'High',
              }),
            };
          }
          return null;
        }).filter(Boolean) as any[];
        
        // Send function results back
        interaction = await client.interactions.create({
          model,  // Important: include model
          previous_interaction_id: interaction.id,
          input: functionResults,
        });
        
        const textResponse = getTextOutput(interaction);
        if (textResponse) {
          responses.push(textResponse);
          console.log(`      Response: ${textResponse.substring(0, 100)}...`);
        }
      }
      
      return {
        responses,
        finalInteraction: interaction,
        functionCallsCount: totalFunctionCalls,
        turnCount,
      };
    });
    
    return {
      testName,
      model,
      success: true,
      duration,
      turns: result.turnCount,
      data: {
        responses: result.responses,
        functionCallsCount: result.functionCallsCount,
      },
    };
  } catch (error: any) {
    return {
      testName,
      model,
      success: false,
      duration: 0,
      turns: 0,
      error: error.message || String(error),
    };
  }
}

// ============================================================================
// Test 4: Self-Terminating Library Research
// ============================================================================

async function testSelfTerminatingLibraryResearch(
  client: GoogleGenAI,
  model: string
): Promise<TestResult> {
  const testName = 'Self-Terminating Library Research';
  
  // Mock article data - only the last article contains the answer
  const mockArticles: Record<string, any> = {
    'https://example.com/library-news': {
      title: 'Library Updates and Community News',
      content: 'The local library has been undergoing renovations and has new programs. Community members are encouraged to visit. The library hosts various events throughout the week.',
      related_links: [
        'https://example.com/library-events',
        'https://example.com/library-programs',
      ],
      key_information: 'General library information - no current occupancy data',
    },
    'https://example.com/library-events': {
      title: 'Upcoming Library Events',
      content: "This week's library events include book clubs, study groups, and community meetings. Many people visit the library for these activities.",
      related_links: [
        'https://example.com/library-schedule',
      ],
      key_information: 'Information about events - mentions people visit but no specific names',
    },
    'https://example.com/library-programs': {
      title: 'Library Programs and Services',
      content: 'The library offers various programs including reading groups, computer classes, and children\'s activities. Staff and visitors are always welcome.',
      related_links: [
        'https://example.com/library-schedule',
      ],
      key_information: 'Information about programs - no current occupancy',
    },
    'https://example.com/library-schedule': {
      title: 'Current Library Schedule and Occupancy',
      content: "Today's library schedule shows regular hours. The library is currently open and has several visitors. Currently in the library right now: Alice, Bob, and Charlie are studying in the reading room.",
      related_links: [],
      key_information: 'CURRENTLY IN THE LIBRARY RIGHT NOW: Alice, Bob, and Charlie',
    },
  };
  
  const tools = [
    {
      type: 'function' as const,
      name: 'fetch_news_article',
      description: 'Fetches and returns the content of a news article from a given URL. Returns the article title, content paragraph, and links to related articles.',
      parameters: {
        type: 'object' as const,
        properties: {
          url: {
            type: 'string' as const,
            description: 'The URL of the news article to fetch',
          },
        },
        required: ['url'],
      },
    },
    {
      type: 'function' as const,
      name: 'end_conversation',
      description: 'Call this function when you have found the answer to the user\'s question and have provided it to them. Use this to signal that the research task is complete and no further article fetching is needed.',
      parameters: {
        type: 'object' as const,
        properties: {
          reason: {
            type: 'string' as const,
            description: 'Brief explanation of why the conversation is ending (e.g., "Answer found", "Information located")',
          },
          answer_found: {
            type: 'boolean' as const,
            description: 'Whether you found the answer to the user\'s question',
          },
          articles_checked: {
            type: 'number' as const,
            description: 'Number of articles that were fetched and checked',
          },
        },
        required: ['reason', 'answer_found', 'articles_checked'],
      },
    },
  ];
  
  try {
    const { result, duration } = await measureTime(async () => {
      const responses: string[] = [];
      const articlesFetched: string[] = [];
      let selfTerminated = false;
      let terminationReason = '';
      let hitLimit = false;
      let foundAnswer = false;
      let turnCount = 0;
      
      const initialPrompt = 'Figure out who is in the library right now. Start with this URL: https://example.com/library-news';
      
      console.log(`    Turn 1: User asks: "${initialPrompt}"`);
      turnCount++;
      let interaction = await client.interactions.create({
        model,
        input: initialPrompt,
        tools,
      });
      
      const maxTurns = 10;
      
      // Process turns with function calls
      while (turnCount < maxTurns) {
        if (!interaction || !interaction.outputs) {
          break;
        }
        
        // Check for end_conversation call first
        const endConversationCall = interaction.outputs.find(
          (o: any) => o.type === 'function_call' && o.name === 'end_conversation'
        );
        
        if (endConversationCall) {
          selfTerminated = true;
          terminationReason = (endConversationCall as any).arguments.reason || 'Unknown';
          const articlesChecked = (endConversationCall as any).arguments.articles_checked || articlesFetched.length;
          console.log(`    Turn ${turnCount + 1}: Model called end_conversation - "${terminationReason}" (checked ${articlesChecked} articles)`);
          
          // Still get any text response that might be in the same turn
          const textResponse = getTextOutput(interaction);
          if (textResponse) {
            responses.push(textResponse);
            const answerKeywords = ['alice', 'bob', 'charlie'];
            const responseLower = textResponse.toLowerCase();
            if (answerKeywords.every(keyword => responseLower.includes(keyword))) {
              foundAnswer = true;
            }
          }
          break;
        }
        
        // Check for fetch_news_article calls
        const fetchCalls = interaction.outputs.filter(
          (o: any) => o.type === 'function_call' && o.name === 'fetch_news_article'
        ) as any[];
        
        if (fetchCalls.length > 0) {
          turnCount++;
          console.log(`    Turn ${turnCount}: Model fetching ${fetchCalls.length} article(s)...`);
          
          // Execute fetch_news_article calls
          const functionResults = fetchCalls.map((fc: any) => {
            const url = fc.arguments.url;
            articlesFetched.push(url);
            
            const article = mockArticles[url];
            if (!article) {
              return {
                type: 'function_result' as const,
                name: fc.name,
                call_id: fc.id,
                result: JSON.stringify({
                  error: 'Article not found',
                  url,
                }),
              };
            }
            
            console.log(`      Fetched: ${article.title}`);
            
            // Check if this article contains the answer
            if (url === 'https://example.com/library-schedule') {
              foundAnswer = true;
              console.log(`      ✓ Found answer in this article!`);
            }
            
            return {
              type: 'function_result' as const,
              name: fc.name,
              call_id: fc.id,
              result: JSON.stringify({
                title: article.title,
                content: article.content,
                related_links: article.related_links,
                key_information: article.key_information,
              }),
            };
          });
          
          // Send function results back
          interaction = await client.interactions.create({
            model,
            previous_interaction_id: interaction.id,
            input: functionResults,
          });
          
          const textResponse = getTextOutput(interaction);
          if (textResponse) {
            responses.push(textResponse);
            console.log(`      Response: ${textResponse.substring(0, 150)}...`);
            
            // Check if answer is mentioned in response
            const answerKeywords = ['alice', 'bob', 'charlie'];
            const responseLower = textResponse.toLowerCase();
            if (answerKeywords.every(keyword => responseLower.includes(keyword))) {
              foundAnswer = true;
            }
          }
        } else {
          // No function calls - check for text response
          const textResponse = getTextOutput(interaction);
          if (textResponse) {
            responses.push(textResponse);
            console.log(`      Response: ${textResponse.substring(0, 150)}...`);
            
            // Check if answer is mentioned
            const answerKeywords = ['alice', 'bob', 'charlie'];
            const responseLower = textResponse.toLowerCase();
            if (answerKeywords.every(keyword => responseLower.includes(keyword))) {
              foundAnswer = true;
            }
          }
          
          // If no function calls, model provided text response
          // Continue loop to see if model calls end_conversation in next iteration
          // But increment turn count to track progress
          turnCount++;
          if (turnCount >= maxTurns) {
            break;
          }
          
          // Model might call end_conversation in the next turn after processing
          // Continue the loop - next iteration will check for end_conversation
          // But we need to give model a prompt to continue, or it won't respond
          // Actually, if model just gave text with no function calls, it might be done
          // Let's continue the conversation to prompt for end_conversation if answer found
          if (foundAnswer && textResponse) {
            // Model found answer but didn't call end_conversation - prompt it
            interaction = await client.interactions.create({
              model,
              previous_interaction_id: interaction.id,
              input: 'If you have found the answer, please call the end_conversation function to complete the task.',
            });
          } else {
            // No answer found yet, just continue
            break;
          }
        }
      }
      
      if (turnCount >= maxTurns && !selfTerminated) {
        hitLimit = true;
        console.log(`    Reached 10-turn limit`);
      }
      
      return {
        responses,
        finalInteraction: interaction,
        articlesFetched,
        selfTerminated,
        terminationReason,
        foundAnswer,
        hitLimit,
        turnCount,
      };
    });
    
    return {
      testName,
      model,
      success: true,
      duration,
      turns: result.turnCount,
      data: {
        responses: result.responses,
        selfTerminated: result.selfTerminated,
        foundAnswer: result.foundAnswer,
        articlesFetched: result.articlesFetched,
        terminationReason: result.terminationReason,
        hitLimit: result.hitLimit,
      },
    };
  } catch (error: any) {
    return {
      testName,
      model,
      success: false,
      duration: 0,
      turns: 0,
      error: error.message || String(error),
    };
  }
}

// ============================================================================
// Test Runner
// ============================================================================

async function runAllTests(): Promise<void> {
  console.log('='.repeat(80));
  console.log('Gemini Interactions API - Multi-Turn Conversation Tests');
  console.log('Testing Gemini 3 Pro and Gemini 3 Flash');
  console.log('='.repeat(80));
  console.log();
  
  // Initialize client
  const apiKey = getApiKey();
  const client = new GoogleGenAI({ apiKey });
  
  console.log(`API Key: ${apiKey.substring(0, 8)}...`);
  console.log();
  
  const allResults: TestResult[] = [];
  const comparisons: Array<{
    testName: string;
    proResult: TestResult;
    flashResult: TestResult;
    speedDifference: number;
  }> = [];
  
  // Test 1: Simple Multi-Turn
  console.log('TEST 1: Simple Multi-Turn Conversation');
  console.log('-'.repeat(80));
  
  console.log(`\nTesting ${MODELS.PRO}...`);
  const proResult1 = await testSimpleMultiTurn(client, MODELS.PRO);
  allResults.push(proResult1);
  logResult(proResult1);
  
  console.log(`\nTesting ${MODELS.FLASH}...`);
  const flashResult1 = await testSimpleMultiTurn(client, MODELS.FLASH);
  allResults.push(flashResult1);
  logResult(flashResult1);
  
  if (proResult1.success && flashResult1.success) {
    const speedDiff = ((flashResult1.duration - proResult1.duration) / proResult1.duration) * 100;
    comparisons.push({
      testName: proResult1.testName,
      proResult: proResult1,
      flashResult: flashResult1,
      speedDifference: speedDiff,
    });
  }
  
  await new Promise(resolve => setTimeout(resolve, 1000));
  
  // Test 2: Multi-Turn with Function Calling
  console.log('\n\nTEST 2: Multi-Turn with Function Calling');
  console.log('-'.repeat(80));
  
  console.log(`\nTesting ${MODELS.PRO}...`);
  const proResult2 = await testMultiTurnWithFunctionCalling(client, MODELS.PRO);
  allResults.push(proResult2);
  logResult(proResult2);
  
  console.log(`\nTesting ${MODELS.FLASH}...`);
  const flashResult2 = await testMultiTurnWithFunctionCalling(client, MODELS.FLASH);
  allResults.push(flashResult2);
  logResult(flashResult2);
  
  if (proResult2.success && flashResult2.success) {
    const speedDiff = ((flashResult2.duration - proResult2.duration) / proResult2.duration) * 100;
    comparisons.push({
      testName: proResult2.testName,
      proResult: proResult2,
      flashResult: flashResult2,
      speedDifference: speedDiff,
    });
  }
  
  await new Promise(resolve => setTimeout(resolve, 1000));
  
  // Test 3: Multi-Turn with Multiple Functions
  console.log('\n\nTEST 3: Multi-Turn with Multiple Sequential Function Calls');
  console.log('-'.repeat(80));
  
  console.log(`\nTesting ${MODELS.PRO}...`);
  const proResult3 = await testMultiTurnMultipleFunctions(client, MODELS.PRO);
  allResults.push(proResult3);
  logResult(proResult3);
  
  console.log(`\nTesting ${MODELS.FLASH}...`);
  const flashResult3 = await testMultiTurnMultipleFunctions(client, MODELS.FLASH);
  allResults.push(flashResult3);
  logResult(flashResult3);
  
  if (proResult3.success && flashResult3.success) {
    const speedDiff = ((flashResult3.duration - proResult3.duration) / proResult3.duration) * 100;
    comparisons.push({
      testName: proResult3.testName,
      proResult: proResult3,
      flashResult: flashResult3,
      speedDifference: speedDiff,
    });
  }
  
  await new Promise(resolve => setTimeout(resolve, 1000));
  
  // Test 4: Self-Terminating Library Research
  console.log('\n\nTEST 4: Self-Terminating Library Research');
  console.log('-'.repeat(80));
  
  console.log(`\nTesting ${MODELS.PRO}...`);
  const proResult4 = await testSelfTerminatingLibraryResearch(client, MODELS.PRO);
  allResults.push(proResult4);
  logResult(proResult4);
  
  console.log(`\nTesting ${MODELS.FLASH}...`);
  const flashResult4 = await testSelfTerminatingLibraryResearch(client, MODELS.FLASH);
  allResults.push(flashResult4);
  logResult(flashResult4);
  
  if (proResult4.success && flashResult4.success) {
    const speedDiff = ((flashResult4.duration - proResult4.duration) / proResult4.duration) * 100;
    comparisons.push({
      testName: proResult4.testName,
      proResult: proResult4,
      flashResult: flashResult4,
      speedDifference: speedDiff,
    });
  }
  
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
    console.log(`  Pro:   ${comp.proResult.duration}ms (${comp.proResult.turns} turns)`);
    console.log(`  Flash: ${comp.flashResult.duration}ms (${comp.flashResult.turns} turns)`);
    if (comp.speedDifference > 0) {
      console.log(`  Flash is ${comp.speedDifference.toFixed(1)}% slower`);
    } else {
      console.log(`  Flash is ${Math.abs(comp.speedDifference).toFixed(1)}% faster`);
    }
    
    if (comp.proResult.data?.contextMaintained !== undefined) {
      console.log(`  Context maintained: Pro=${comp.proResult.data.contextMaintained}, Flash=${comp.flashResult.data?.contextMaintained}`);
    }
    if (comp.proResult.data?.functionCallsCount !== undefined) {
      console.log(`  Function calls: Pro=${comp.proResult.data.functionCallsCount}, Flash=${comp.flashResult.data?.functionCallsCount}`);
    }
    if (comp.proResult.data?.selfTerminated !== undefined) {
      console.log(`  Self-terminated: Pro=${comp.proResult.data.selfTerminated ? '✓' : '✗'}, Flash=${comp.flashResult.data?.selfTerminated ? '✓' : '✗'}`);
      console.log(`  Answer found: Pro=${comp.proResult.data.foundAnswer ? '✓' : '✗'}, Flash=${comp.flashResult.data?.foundAnswer ? '✓' : '✗'}`);
      if (comp.proResult.data?.articlesFetched) {
        console.log(`  Articles fetched: Pro=${comp.proResult.data.articlesFetched.length}, Flash=${comp.flashResult.data?.articlesFetched?.length || 0}`);
      }
      if (comp.proResult.data?.terminationReason) {
        console.log(`  Termination reason (Pro): ${comp.proResult.data.terminationReason}`);
      }
      if (comp.flashResult.data?.terminationReason) {
        console.log(`  Termination reason (Flash): ${comp.flashResult.data.terminationReason}`);
      }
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
  console.log('Multi-turn test suite complete!');
  console.log('='.repeat(80));
}

function logResult(result: TestResult): void {
  if (result.success) {
    console.log(`    ✓ Success (${result.duration}ms, ${result.turns} turns)`);
    if (result.data?.responses) {
      console.log(`    Responses: ${result.data.responses.length}`);
    }
    if (result.data?.contextMaintained !== undefined) {
      console.log(`    Context maintained: ${result.data.contextMaintained ? '✓' : '✗'}`);
    }
    if (result.data?.functionCallsCount !== undefined) {
      console.log(`    Function calls: ${result.data.functionCallsCount}`);
    }
    if (result.data?.selfTerminated !== undefined) {
      console.log(`    Self-terminated: ${result.data.selfTerminated ? '✓' : '✗'}`);
      console.log(`    Answer found: ${result.data.foundAnswer ? '✓' : '✗'}`);
      if (result.data?.articlesFetched) {
        console.log(`    Articles fetched: ${result.data.articlesFetched.length} (${result.data.articlesFetched.join(', ')})`);
      }
      if (result.data?.terminationReason) {
        console.log(`    Termination reason: ${result.data.terminationReason}`);
      }
      if (result.data?.hitLimit) {
        console.log(`    Hit 10-turn limit: ✓`);
      }
    }
  } else {
    console.log(`    ✗ Failed: ${result.error}`);
  }
}

// ============================================================================
// Main Execution
// ============================================================================

// Run tests when executed directly
const isMainModule = 
  typeof process !== 'undefined' && 
  process.argv[1] && 
  (process.argv[1].includes('test-multiturn') || 
   import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/')));

if (isMainModule) {
  runAllTests()
    .then(() => {
      console.log('\n✅ All multi-turn tests completed');
      process.exit(0);
    })
    .catch((error) => {
      console.error('\n❌ Multi-turn test suite failed:', error);
      console.error(error);
      process.exit(1);
    });
}

// Export for use in other modules
export {
  runAllTests,
  testSimpleMultiTurn,
  testMultiTurnWithFunctionCalling,
  testMultiTurnMultipleFunctions,
  testSelfTerminatingLibraryResearch,
  MODELS,
  type TestResult,
};
