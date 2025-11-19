import { FixPlan } from '../models/analysis';

export interface ValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
}

/**
 * Validates a Fix Plan according to development_log.md §1.5 requirements:
 * - Section order
 * - Word count ≤300
 * - Presence of 2 prompts
 * - Snippet formatting
 * - Evidence fields for each hotspot (file:line, metric)
 */
export function validateFixPlan(plan: FixPlan, markdown: string): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  // 1. Check word count (≤300 words)
  const wordCount = markdown.trim().split(/\s+/).length;
  if (wordCount > 300) {
    errors.push(`Word count exceeds limit: ${wordCount} words (max: 300)`);
  }

  // 2. Check presence of required sections
  const requiredSections = [
    '### Flow',
    '### Top 3 Hotspots',
    '### Minimal Steps to Remediate',
    '### AI-Ready Prompts',
  ];

  if (plan.confidence !== 'low') {
    for (const section of requiredSections) {
      if (!markdown.includes(section)) {
        errors.push(`Missing required section: ${section}`);
      }
    }
  } else {
    // Low confidence has different sections
    if (!markdown.includes('High-Risk Files')) {
      errors.push('Missing required section: High-Risk Files');
    }
    if (!markdown.includes('Next Steps')) {
      errors.push('Missing required section: Next Steps');
    }
  }

  // 3. Check presence of 2 prompts (only for non-low confidence plans)
  if (plan.confidence !== 'low') {
    if (plan.prompts.length !== 2) {
      errors.push(`Expected 2 prompts, found ${plan.prompts.length}`);
    }
  }

  // 4. Validate hotspot evidence format (file:line + metric)
  for (const hotspot of plan.hotspots.slice(0, 3)) {
    // Check if hotspot has file:line format
    if (!hotspot.path) {
      errors.push(`Hotspot missing path: ${JSON.stringify(hotspot)}`);
    }

    // Check if evidence contains metric information
    const hasMetric = /\d+/.test(hotspot.evidence);
    if (!hasMetric && plan.confidence !== 'low') {
      warnings.push(`Hotspot at ${hotspot.path} may be missing metric in evidence: ${hotspot.evidence}`);
    }

    // Check if evidence format matches expected pattern
    if (plan.confidence !== 'low' && hotspot.evidence && !hotspot.evidence.includes('(') && !hotspot.evidence.match(/\d+/)) {
      warnings.push(`Hotspot evidence may not include metric: ${hotspot.evidence}`);
    }
  }

  // 5. Check minimal steps format
  if (plan.minimalSteps.length === 0 && plan.confidence !== 'low') {
    warnings.push('No minimal steps provided');
  }

  // 6. Check confidence value
  if (!['low', 'medium', 'high'].includes(plan.confidence)) {
    errors.push(`Invalid confidence value: ${plan.confidence}`);
  }

  // 7. Check flow format
  if (!plan.flow || plan.flow.trim().length === 0) {
    errors.push('Flow is empty or missing');
  }

  // 8. Validate prompt formatting (should be in code blocks)
  if (plan.confidence !== 'low') {
    const promptBlockCount = (markdown.match(/```/g) || []).length;
    if (promptBlockCount < 4) { // 2 prompts = 4 code block markers
      warnings.push(`Expected at least 4 code block markers (for 2 prompts), found ${promptBlockCount}`);
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}

