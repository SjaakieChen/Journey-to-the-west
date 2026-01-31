/**
 * Generate Image - Wraps the legacy generateContent API (Nano Banana) for use
 * via Interactions API function calling. Callers only interact with Interactions API;
 * this module encapsulates all generateContent usage.
 */

import * as fs from 'fs';
import * as path from 'path';
import type { GoogleGenAI } from '@google/genai';

const IMAGE_MODEL = 'gemini-2.5-flash-image';

export interface GenerateImageOptions {
  /** Aspect ratio for generated image, e.g. '16:9', '1:1' */
  aspectRatio?: string;
  /** Save image to file and return path instead of base64 in result */
  saveToPath?: string;
}

export interface GenerateImageResult {
  success: boolean;
  imageBase64?: string;
  mimeType?: string;
  savedTo?: string;
  error?: string;
}

/**
 * Tool definition for Interactions API function calling.
 * Add this to the tools array when creating an interaction.
 */
export const generateImageTool = {
  type: 'function' as const,
  name: 'generate_image',
  description:
    'Generates an image from a text description using AI. Use when the user wants to create, visualize, or generate an image, illustration, concept art, or any visual.',
  parameters: {
    type: 'object' as const,
    properties: {
      prompt: {
        type: 'string' as const,
        description:
          'Detailed description of the image to generate. Be specific about style, composition, and subject.',
      },
    },
    required: ['prompt'],
  },
};

/**
 * Generates an image from a text prompt using Nano Banana (gemini-2.5-flash-image).
 * Uses the legacy generateContent API internally - callers never need to use it directly.
 *
 * @param client - GoogleGenAI client instance
 * @param prompt - Text description of the image to generate
 * @param options - Optional config (aspectRatio, saveToPath)
 * @returns Result with imageBase64/savedTo on success, or error on failure
 */
export async function generateImage(
  client: GoogleGenAI,
  prompt: string,
  options?: GenerateImageOptions
): Promise<GenerateImageResult> {
  try {
    const response = await client.models.generateContent({
      model: IMAGE_MODEL,
      contents: prompt,
    });

    const parts = response?.candidates?.[0]?.content?.parts;
    if (!parts || !Array.isArray(parts)) {
      return {
        success: false,
        error: 'No content in response',
      };
    }

    for (const part of parts) {
      const inlineData = (part as any).inlineData;
      if (inlineData?.data) {
        const base64Data = inlineData.data;
        const mimeType = inlineData.mimeType ?? 'image/png';

        if (options?.saveToPath) {
          const dir = path.dirname(options.saveToPath);
          if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
          }
          const buffer = Buffer.from(base64Data, 'base64');
          fs.writeFileSync(options.saveToPath, buffer);
          return {
            success: true,
            savedTo: options.saveToPath,
            mimeType,
          };
        }

        return {
          success: true,
          imageBase64: base64Data,
          mimeType,
        };
      }
    }

    return {
      success: false,
      error: 'No image data in response',
    };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    return {
      success: false,
      error: message,
    };
  }
}
