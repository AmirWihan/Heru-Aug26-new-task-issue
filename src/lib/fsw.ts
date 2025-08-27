export type FswInput = {
  age?: number;
  education?: 'high_school' | 'diploma' | 'bachelors' | 'masters' | 'phd';
  languageClb?: 'clb4'|'clb5'|'clb6'|'clb7'|'clb8'|'clb9'|'clb10';
  frenchClb?: 'none'|'clb4'|'clb5'|'clb6'|'clb7'|'clb8'|'clb9'|'clb10';
  workYears?: number; // foreign work
  workInCanadaYears?: number; // canadian work exp
  jobOffer?: boolean; // arranged employment
  relativesInCanada?: boolean; // adaptability
  maritalStatus?: 'single'|'married';
  spouseLanguageClb?: 'none'|'clb4'|'clb5'|'clb6'|'clb7'|'clb8'|'clb9'|'clb10';
  spouseEducation?: 'high_school'|'diploma'|'bachelors'|'masters'|'phd'|'';
  canadianStudy?: boolean;
};

export type FswBreakdown = {
  age: number;
  education: number;
  language: number; // first + second official language
  workExperience: number; // foreign work experience
  arrangedEmployment: number;
  adaptability: number;
};

export type FswResult = {
  total: number; // out of 100
  breakdown: FswBreakdown;
  eligible: boolean; // >= 67
  notes: string[]; // quick explanations
};

function clamp(n: number, min: number, max: number) { return Math.max(min, Math.min(max, n)); }

function agePoints(age?: number): number {
  if (!age || age < 18) return 0;
  if (age <= 35) return 12;
  // Lose 1 point per year from 36 to 47
  if (age >= 36 && age <= 47) return clamp(12 - (age - 35), 0, 12);
  return 0;
}

function educationPoints(level?: FswInput['education']): number {
  switch (level) {
    case 'phd': return 25;
    case 'masters': return 23;
    case 'bachelors': return 21;
    case 'diploma': return 19; // 2-year post-secondary equivalent
    case 'high_school': return 5;
    default: return 0;
  }
}

function firstLanguagePoints(clb?: FswInput['languageClb']): number {
  // Approximate FSW per-ability aggregation using single CLB level
  // CLB 7 => 4 pts x4 = 16, CLB 8 => 5 x4 = 20, CLB 9/10 => 6 x4 = 24. Below CLB7 = 0
  if (!clb) return 0;
  const order = ['clb4','clb5','clb6','clb7','clb8','clb9','clb10'] as const;
  const idx = order.indexOf(clb);
  if (idx < 0) return 0;
  if (clb === 'clb7') return 16;
  if (clb === 'clb8') return 20;
  if (clb === 'clb9' || clb === 'clb10') return 24;
  return 0;
}

function secondLanguagePoints(clb?: FswInput['frenchClb']): number {
  // FSW: Up to 4 points for second official language at CLB 5 or higher
  if (!clb || clb === 'none') return 0;
  const order = ['clb4','clb5','clb6','clb7','clb8','clb9','clb10'] as const;
  const idx = order.indexOf(clb as any);
  if (idx <= 0) return 0; // clb4 or not found => 0
  return 4;
}

function languagePoints(primary?: FswInput['languageClb'], second?: FswInput['frenchClb']): number {
  return firstLanguagePoints(primary) + secondLanguagePoints(second);
}

function foreignWorkPoints(years?: number): number {
  const y = years || 0;
  if (y >= 6) return 15;
  if (y >= 4) return 13;
  if (y >= 2) return 11;
  if (y >= 1) return 9;
  return 0;
}

function arrangedEmploymentPoints(hasOffer?: boolean): number {
  return hasOffer ? 10 : 0;
}

function adaptabilityPoints(input: FswInput): number {
  let pts = 0;
  // Relative in Canada: 5
  if (input.relativesInCanada) pts += 5;
  // Canadian work experience (principal applicant): 10 if >=1 year
  if ((input.workInCanadaYears || 0) >= 1) pts += 10;
  // Canadian study: 5
  if (input.canadianStudy) pts += 5;
  // Spouse language CLB 4+: 5
  const spouseOrder = ['clb4','clb5','clb6','clb7','clb8','clb9','clb10'] as const;
  if (input.maritalStatus === 'married' && input.spouseLanguageClb && input.spouseLanguageClb !== 'none') {
    // Any CLB4 or higher qualifies for 5 adaptability points
    pts += 5;
  }
  // Cap at 10
  return Math.min(pts, 10);
}

export function calculateFsw(input: FswInput): FswResult {
  const breakdown: FswBreakdown = {
    age: agePoints(input.age),
    education: educationPoints(input.education),
    language: languagePoints(input.languageClb, input.frenchClb),
    workExperience: foreignWorkPoints(input.workYears),
    arrangedEmployment: arrangedEmploymentPoints(input.jobOffer),
    adaptability: adaptabilityPoints(input),
  };
  const total = clamp(Object.values(breakdown).reduce((a, b) => a + b, 0), 0, 100);
  const eligible = total >= 67;
  const notes: string[] = [];
  if (breakdown.language < 16) notes.push('Primary language below CLB 7 provides no points for FSW.');
  if (breakdown.workExperience < 9) notes.push('Less than 1 year of skilled foreign work gives 0 points.');
  if (!input.jobOffer) notes.push('Arranged employment can add up to 10 points.');
  if (breakdown.adaptability < 10) notes.push('Adaptability factors (Canadian work/study, spouse language, relatives) can add up to 10 points.');
  return { total, breakdown, eligible, notes };
}
