import { z } from 'zod';

export const LanguageScoresSchema = z.object({
  listening: z.number().min(0).max(9),
  reading: z.number().min(0).max(9),
  writing: z.number().min(0).max(9),
  speaking: z.number().min(0).max(9),
});

export const CrsInputSchema = z.object({
  maritalStatus: z.enum(['single', 'married']).describe("The applicant's marital status."),
  age: z.number().describe("The applicant's age in years."),

  educationLevel: z.string().describe("The applicant's highest level of education."),
  studiedInCanada: z.enum(['yes', 'no']).describe('Whether the applicant has a Canadian degree, diploma or certificate.'),

  canadianWorkExperience: z.number().describe('Years of Canadian work experience.'),
  foreignWorkExperience: z.number().describe('Years of foreign work experience.'),

  firstLanguage: z.enum(['english', 'french']).describe("The applicant's first official language."),
  englishScores: LanguageScoresSchema.optional().describe("Applicant's English test scores (IELTS or CELPIP equivalent)."),
  frenchScores: LanguageScoresSchema.optional().describe("Applicant's French test scores (TEF or TCF equivalent)."),

  spouse: z.object({
    educationLevel: z.string().describe("Spouse's highest level of education."),
    canadianWorkExperience: z.number().describe("Spouse's years of Canadian work experience."),
    firstLanguageScores: LanguageScoresSchema.describe("Spouse's language test scores."),
  }).optional().describe("Spouse/common-law partner's details, if applicable."),

  hasJobOffer: z.enum(['yes', 'no']).describe('Whether the applicant has a valid job offer in Canada.'),
  hasProvincialNomination: z.enum(['yes', 'no']).describe('Whether the applicant has a provincial nomination.'),
  hasSiblingInCanada: z.enum(['yes', 'no']).describe('Whether the applicant has a sibling living in Canada who is a citizen or permanent resident.'),
});

export const CrsOutputSchema = z.object({
  totalScore: z.number().describe('The final calculated CRS score, out of 1200.'),
  breakdown: z.object({
    coreHumanCapital: z.number().describe("Points from core factors like age, education, language, and Canadian work experience."),
    spouseFactors: z.number().describe("Points from spouse's education, language, and Canadian work experience."),
    skillTransferability: z.number().describe('Points from combinations of education, work experience, and language skills.'),
    additionalPoints: z.number().describe('Points from factors like a provincial nomination, job offer, sibling in Canada, etc.'),
  }),
  feedback: z.string().describe('A brief, helpful summary and interpretation of the score.'),
  isEligible: z.boolean().describe('A simple boolean indicating if the score is generally considered competitive.'),
});

export type CrsInput = z.infer<typeof CrsInputSchema>;
export type CrsOutput = z.infer<typeof CrsOutputSchema>;
