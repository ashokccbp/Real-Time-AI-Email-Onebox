import { GoogleGenerativeAI } from '@google/generative-ai';
import { config } from '../config';
import { AICategory, AICategoryResponse } from '../types';
import { logger } from '../utils/logger';

export class AIService {
  private genAI: GoogleGenerativeAI;
  private model: any;

  constructor() {
    this.genAI = new GoogleGenerativeAI(config.gemini.apiKey);
    this.model = this.genAI.getGenerativeModel({
      model: 'gemini-1.5-flash',
      generationConfig: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: 'object' as any,
          properties: {
            category: {
              type: 'string' as any,
              enum: ['Interested', 'Meeting Booked', 'Not Interested', 'Spam', 'Out of Office'],
            },
          },
          required: ['category'],
        } as any,
      },
    });
  }

  async categorizeEmail(subject: string, body: string, fromAddress: string): Promise<AICategory> {
    const maxRetries = 3;
    let retries = 0;

    while (retries < maxRetries) {
      try {
        const prompt = `You are an expert email classifier. Analyze the following email and categorize it into one of these categories:
- Interested: The sender shows interest in your product/service, asks questions, or wants to learn more
- Meeting Booked: The sender confirms a meeting, suggests times, or references a scheduled call
- Not Interested: The sender explicitly declines, says no, or asks to be removed from communications
- Spam: Promotional content, unsolicited offers, or irrelevant marketing emails
- Out of Office: Automated replies indicating the person is unavailable

Email Details:
From: ${fromAddress}
Subject: ${subject}
Body: ${body.substring(0, 2000)}

Return only the category as a JSON object.`;

        const result = await this.model.generateContent(prompt);
        const response = result.response;
        const text = response.text();

        const parsed: AICategoryResponse = JSON.parse(text);
        logger.info(`Email categorized as: ${parsed.category}`);

        return parsed.category as AICategory;
      } catch (error) {
        retries++;
        logger.warn(`AI categorization attempt ${retries} failed:`, error);

        if (retries >= maxRetries) {
          logger.error('AI categorization failed after max retries');
          return 'Uncategorized';
        }

        await new Promise(resolve => setTimeout(resolve, Math.pow(2, retries) * 1000));
      }
    }

    return 'Uncategorized';
  }

  async generateEmbedding(text: string): Promise<number[]> {
    try {
      const embeddingModel = this.genAI.getGenerativeModel({ model: 'text-embedding-004' });
      const result = await embeddingModel.embedContent(text);
      return result.embedding.values;
    } catch (error) {
      logger.error('Error generating embedding:', error);
      throw error;
    }
  }

  async generateReply(originalEmail: string, context: string[]): Promise<string> {
    try {
      const replyModel = this.genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });

      const prompt = `You are a helpful professional assistant that writes email replies.

Context Information (Product/Company Details):
${context.map((ctx, i) => `${i + 1}. ${ctx}`).join('\n')}

Original Email:
${originalEmail}

Instructions:
- Write a professional, helpful, and concise email reply
- Use ONLY the context information provided above
- Be friendly and conversational but professional
- Include relevant details from the context when appropriate
- Keep the response focused and to the point
- Do not make up information not present in the context

Generate the email reply:`;

      const result = await replyModel.generateContent(prompt);
      const response = result.response;
      const replyText = response.text();

      logger.info('Generated reply suggestion');
      return replyText;
    } catch (error) {
      logger.error('Error generating reply:', error);
      throw error;
    }
  }
}

export const aiService = new AIService();
