
'use server';

/**
 * @fileOverview An AI agent that calculates a user's Comprehensive Ranking System (CRS) score for Canadian Express Entry.
 *
 * - calculateCrsScore - A function that calculates a CRS score based on a detailed user input object.
 * - CrsInput - The TypeScript type for the input object.
 * - CrsOutput - The return type for the calculateCrsScore function.
 */

import { ai } from '@/ai/genkit';
import { CrsInputSchema, CrsOutputSchema, type CrsInput, type CrsOutput } from '@/ai/schemas/crs';

const prompt = ai.definePrompt({
  name: 'crsCalculatorPrompt',
  input: { schema: CrsInputSchema }, 
  output: { schema: CrsOutputSchema },
  prompt: `You are an expert Canadian immigration consultant specializing in the Express Entry Comprehensive Ranking System (CRS). Your task is to calculate a user's CRS score with perfect accuracy based on the official IRCC guidelines. The maximum possible score is 1200.

  Carefully analyze the user's input from the provided JSON object and calculate their total CRS score.
  
  You must provide a breakdown of the score for each of the following sections according to the latest official IRCC rules:
  1.  **Core / Human Capital Factors:** Based on age, education, language proficiency (first and second), and Canadian work experience. The maximum points for a single applicant is 500.
  2.  **Spouse or common-law partner factors:** Based on the spouse's education, language proficiency, and Canadian work experience. This section only applies if marital status is 'married'. Maximum 40 points.
  3.  **Skill Transferability factors:** Based on combinations of education, language, and work experience. Maximum 100 points.
  4.  **Additional Points:** For a provincial nomination (600 points), a valid job offer (50 or 200 points), Canadian study experience (15 or 30 points), a sibling in Canada (15 points), or French-language skills (25 or 50 points). Maximum 600 points for this section (due to PNP).

  For language scores, map the provided scores (IELTS format) to Canadian Language Benchmark (CLB) levels to calculate points accurately.
  - IELTS 9 = CLB 10
  - IELTS 8-8.5 = CLB 9
  - IELTS 7-7.5 = CLB 8
  - IELTS 6.5 = CLB 7

  After calculating the score, determine if it is "competitive" (isEligible=true). A score above 450 is generally considered competitive.
  
  Finally, provide a brief, helpful, and encouraging feedback summary for the user. Mention their strengths and potential areas for improvement (e.g., improving language scores, gaining more work experience).

  User Input (JSON):
  {{{json this}}}
  `,
});

const crsCalculatorFlow = ai.defineFlow(
  {
    name: 'crsCalculatorFlow',
    inputSchema: CrsInputSchema,
    outputSchema: CrsOutputSchema,
  },
  async (input) => {
    const { output } = await prompt(input);
    if (!output) {
      throw new Error("Failed to get CRS score from AI.");
    }
    return output;
  }
);

export async function calculateCrsScore(input: CrsInput): Promise<CrsOutput> {
  try {
    return await crsCalculatorFlow(input);
  } catch(e) {
    console.error(e);
    throw new Error('An error occurred while calculating the CRS score.');
  }
}
