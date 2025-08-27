import React, { useMemo, useState } from "react";
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

type Question = {
  key: string;
  label: string;
  type: "number" | "select" | "boolean";
  min?: number;
  max?: number;
  options?: string[];
  showIf?: (answers: Record<string, any>) => boolean;
};

// Step configuration with conditional spouse/children and French language (expanded for CRS)
const BASE_QUESTIONS: Question[] = [
  { key: "age", label: "What is your age?", type: "number", min: 18, max: 60 },
  { key: "education", label: "Highest education completed?", type: "select", options: ["High School", "Diploma", "Bachelor", "Master", "PhD"] },
  { key: "firstLanguage", label: "What is your first official language?", type: "select", options: ["English", "French"] },
  { key: "englishAssessment", label: "English test type", type: "select", options: ["CLB", "IELTS"] },
  { key: "englishClb", label: "English level (CLB)", type: "select", options: ["None", "CLB4", "CLB5", "CLB6", "CLB7", "CLB8", "CLB9", "CLB10"], showIf: (a) => (a.englishAssessment || "CLB") === "CLB" },
  { key: "ieltsListening", label: "IELTS Listening band", type: "number", min: 0, max: 9, showIf: (a) => a.englishAssessment === "IELTS" },
  { key: "ieltsReading", label: "IELTS Reading band", type: "number", min: 0, max: 9, showIf: (a) => a.englishAssessment === "IELTS" },
  { key: "ieltsWriting", label: "IELTS Writing band", type: "number", min: 0, max: 9, showIf: (a) => a.englishAssessment === "IELTS" },
  { key: "ieltsSpeaking", label: "IELTS Speaking band", type: "number", min: 0, max: 9, showIf: (a) => a.englishAssessment === "IELTS" },
  { key: "frenchClb", label: "French level (CLB)", type: "select", options: ["None", "CLB4", "CLB5", "CLB6", "CLB7", "CLB8", "CLB9", "CLB10"] },
  // Primary French per-skill bands (optional for CRS second language; required here only if first language is French)
  { key: "frenchListening", label: "French Listening band (0–9)", type: "number", min: 0, max: 9, showIf: (a) => a.firstLanguage === "French" },
  { key: "frenchReading", label: "French Reading band (0–9)", type: "number", min: 0, max: 9, showIf: (a) => a.firstLanguage === "French" },
  { key: "frenchWriting", label: "French Writing band (0–9)", type: "number", min: 0, max: 9, showIf: (a) => a.firstLanguage === "French" },
  { key: "frenchSpeaking", label: "French Speaking band (0–9)", type: "number", min: 0, max: 9, showIf: (a) => a.firstLanguage === "French" },
  { key: "work", label: "Years of skilled work experience (outside Canada)?", type: "number", min: 0, max: 30 },
  { key: "canadianWorkYears", label: "Years of skilled work experience in Canada?", type: "number", min: 0, max: 30 },
  { key: "jobOffer", label: "Do you have a valid job offer in Canada?", type: "boolean" },
  { key: "canadianStudy", label: "Have you completed study in Canada?", type: "boolean" },
  { key: "provincialNomination", label: "Do you have a provincial nomination (PNP)?", type: "boolean" },
  { key: "adaptability", label: "Do you have relatives in Canada?", type: "select", options: ["Yes", "No"] },
  { key: "maritalStatus", label: "Marital status", type: "select", options: ["Single", "Married"] },
  { key: "hasChildren", label: "Do you have children?", type: "boolean" },
  { key: "childrenCount", label: "How many children?", type: "number", min: 1, max: 12, showIf: (a) => Boolean(a.hasChildren) },
  { key: "spouseEducation", label: "Spouse highest education", type: "select", options: ["High School", "Diploma", "Bachelor", "Master", "PhD"], showIf: (a) => a.maritalStatus === "Married" },
  { key: "spouseEnglishClb", label: "Spouse English level (CLB)", type: "select", options: ["None", "CLB4", "CLB5", "CLB6", "CLB7", "CLB8", "CLB9", "CLB10"], showIf: (a) => a.maritalStatus === "Married" },
  { key: "spouseFrenchClb", label: "Spouse French level (CLB)", type: "select", options: ["None", "CLB4", "CLB5", "CLB6", "CLB7", "CLB8", "CLB9", "CLB10"], showIf: (a) => a.maritalStatus === "Married" },
  { key: "spouseCanadianWorkYears", label: "Spouse Canadian work experience (years)", type: "number", min: 0, max: 30, showIf: (a) => a.maritalStatus === "Married" },
  { key: "spouseListening", label: "Spouse language Listening band (0–9)", type: "number", min: 0, max: 9, showIf: (a) => a.maritalStatus === "Married" },
  { key: "spouseReading", label: "Spouse language Reading band (0–9)", type: "number", min: 0, max: 9, showIf: (a) => a.maritalStatus === "Married" },
  { key: "spouseWriting", label: "Spouse language Writing band (0–9)", type: "number", min: 0, max: 9, showIf: (a) => a.maritalStatus === "Married" },
  { key: "spouseSpeaking", label: "Spouse language Speaking band (0–9)", type: "number", min: 0, max: 9, showIf: (a) => a.maritalStatus === "Married" },
];

function clbPoints(clb: string, scale: "primary" | "spouse" = "primary") {
  const order = ["CLB4", "CLB5", "CLB6", "CLB7", "CLB8", "CLB9", "CLB10"];
  const i = order.indexOf((clb || "").toUpperCase());
  if (i < 0) return 0;
  const tablePrimary = [0, 2, 4, 8, 12, 16, 20];
  const tableSpouse = [0, 1, 2, 3, 4, 5, 6];
  return scale === "primary" ? tablePrimary[i] : tableSpouse[i];
}

// Simplified IELTS-to-CLB mapping (heuristic for screening only)
function ieltsBandToClb(band: number): string {
  const b = Number(band || 0);
  if (b >= 8) return "CLB10";
  if (b >= 7) return "CLB9";
  if (b >= 6) return "CLB8";
  if (b >= 5) return "CLB7";
  if (b >= 4.5) return "CLB6";
  if (b >= 4) return "CLB5";
  if (b > 0) return "CLB4";
  return "None";
}

function frenchBonus(clb: string) {
  const order = ["CLB7", "CLB8", "CLB9", "CLB10"];
  const idx = order.indexOf((clb || "").toUpperCase());
  if (idx < 0) return 0;
  const pts = [10, 12, 15, 20];
  return pts[idx];
}

function educationPoints(level: string, spouse = false) {
  const mapPrimary: Record<string, number> = {
    "High School": 5,
    "Diploma": 10,
    "Bachelor": 15,
    "Master": 20,
    "PhD": 25,
  };
  const mapSpouse: Record<string, number> = {
    "High School": 2,
    "Diploma": 3,
    "Bachelor": 5,
    "Master": 6,
    "PhD": 8,
  };
  return (spouse ? mapSpouse[level] : mapPrimary[level]) || 0;
}

function calculateScore(answers: Record<string, any>) {
  let score = 0;
  // Age (simplified)
  const age = Number(answers.age || 0);
  if (age >= 18 && age <= 35) score += 12;
  else if (age >= 36 && age <= 45) score += 8;
  else if (age >= 46 && age <= 50) score += 4;

  // Education
  score += educationPoints(answers.education);

  // English (primary) — supports CLB or IELTS per-skill (uses min CLB across skills)
  const englishType = answers.englishAssessment || "CLB";
  let effectiveClb = (answers.englishClb as string) || "";
  if (englishType === "IELTS") {
    const clbs = [
      ieltsBandToClb(answers.ieltsListening),
      ieltsBandToClb(answers.ieltsReading),
      ieltsBandToClb(answers.ieltsWriting),
      ieltsBandToClb(answers.ieltsSpeaking),
    ];
    const order = ["None", "CLB4", "CLB5", "CLB6", "CLB7", "CLB8", "CLB9", "CLB10"];
    const minIdx = Math.min(...clbs.map(c => Math.max(0, order.indexOf(c))));
    effectiveClb = order[minIdx] === "None" ? "" : order[minIdx];
  }
  score += clbPoints(effectiveClb, "primary");

  // French bonus
  score += frenchBonus(answers.frenchClb);

  // Work years (simplified)
  const work = Number(answers.work || 0);
  if (work >= 5) score += 15; else if (work > 0) score += 5;

  // Canadian work experience (simplified)
  const canWork = Number(answers.canadianWorkYears || 0);
  if (canWork >= 3) score += 10; else if (canWork >= 1) score += 5;

  // Job offer
  if (answers.jobOffer === true || answers.jobOffer === "Yes") score += 10;

  // Canadian study
  if (answers.canadianStudy === true || answers.canadianStudy === "Yes") score += 5;

  // Provincial Nomination Program
  if (answers.provincialNomination === true || answers.provincialNomination === "Yes") score += 25;

  // Adaptability (relatives in Canada)
  if (answers.adaptability === "Yes") score += 5;

  // Children
  const childrenCount = Number(answers.childrenCount || 0);
  if (answers.hasChildren && childrenCount > 0) {
    score += Math.min(childrenCount * 2, 6);
  }

  // Spouse factors
  if (answers.maritalStatus === "Married") {
    score += educationPoints(answers.spouseEducation, true);
    score += clbPoints(answers.spouseEnglishClb, "spouse");
    score += clbPoints(answers.spouseFrenchClb, "spouse");
  }

  // Clamp to 100
  return Math.max(0, Math.min(score, 100));
}

function getScoreColor(score: number) {
  if (score >= 70) return "success";
  if (score >= 50) return "warning";
  return "destructive";
}

export const IntakeScoreQuestionnaire: React.FC<{
  onScore: (score: number, answers: Record<string, any>) => void;
}> = ({ onScore }) => {
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<Record<string, any>>({});
  const [submitted, setSubmitted] = useState(false);
  const score = calculateScore(answers);
  const color = getScoreColor(score);

  // Build visible steps based on current answers
  const steps = useMemo(() => BASE_QUESTIONS.filter(q => (q.showIf ? q.showIf(answers) : true)), [answers]);

  const handleNext = () => {
    if (step < steps.length - 1) setStep(step + 1);
    else { setSubmitted(true); onScore(score, answers); }
  };

  const handleChange = (key: string, val: any) => {
    // Reset dependent fields if toggled off
    const next = { ...answers, [key]: val } as any;
    if (key === "hasChildren" && !val) {
      next.childrenCount = 0;
    }
    if (key === "maritalStatus" && val !== "Married") {
      next.spouseEducation = "";
      next.spouseEnglishClb = "";
      next.spouseFrenchClb = "";
      next.spouseCanadianWorkYears = 0;
      next.spouseListening = undefined;
      next.spouseReading = undefined;
      next.spouseWriting = undefined;
      next.spouseSpeaking = undefined;
    }
    if (key === "firstLanguage" && val !== "French") {
      // Clear primary French bands if not French-first
      next.frenchListening = undefined;
      next.frenchReading = undefined;
      next.frenchWriting = undefined;
      next.frenchSpeaking = undefined;
    }
    setAnswers(next);
  };

  if (submitted) {
    return (
      <Card className="mb-4 animate-fade-in">
        <CardHeader>
          <CardTitle>Screening Score</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col items-center gap-2">
            <span className="text-4xl font-bold">{score}</span>
            <Badge variant={color}>{color === "success" ? "High" : color === "warning" ? "Medium" : "Low"}</Badge>
          </div>
        </CardContent>
        <CardFooter>
          <Button onClick={() => { setStep(0); setSubmitted(false); }} variant="outline">Retake</Button>
        </CardFooter>
      </Card>
    );
  }

  const q = steps[step];
  return (
    <Card className="mb-4 animate-fade-in">
      <CardHeader>
        <CardTitle>Initial Screening</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="mb-2 font-medium">{q.label}</div>
        {q.type === "select" ? (
          <select
            className="w-full border rounded p-2"
            value={answers[q.key] || ""}
            onChange={e => handleChange(q.key, e.target.value)}
          >
            <option value="" disabled>Select...</option>
            {q.options!.map(opt => (
              <option key={opt} value={opt}>{opt}</option>
            ))}
          </select>
        ) : q.type === "number" ? (
          <input
            type="number"
            className="w-full border rounded p-2"
            min={q.min}
            max={q.max}
            value={answers[q.key] ?? ""}
            onChange={e => handleChange(q.key, Number(e.target.value))}
          />
        ) : (
          <div className="flex items-center gap-6" role="radiogroup" aria-label={`${q.label} yes or no`}>
            <label className="inline-flex items-center gap-2">
              <input
                type="radio"
                name={`bool-${q.key}`}
                value="yes"
                checked={answers[q.key] === true}
                onChange={() => handleChange(q.key, true)}
              />
              <span>Yes</span>
            </label>
            <label className="inline-flex items-center gap-2">
              <input
                type="radio"
                name={`bool-${q.key}`}
                value="no"
                checked={answers[q.key] === false}
                onChange={() => handleChange(q.key, false)}
              />
              <span>No</span>
            </label>
          </div>
        )}
      </CardContent>
      <CardFooter>
        <Button onClick={handleNext} disabled={answers[q.key] === undefined || answers[q.key] === ""}>
          {step === steps.length - 1 ? "Finish" : "Next"}
        </Button>
      </CardFooter>
    </Card>
  );
};
