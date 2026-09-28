import { ZxcvbnFactory } from '@zxcvbn-ts/core';
import * as common from '@zxcvbn-ts/language-common';
import * as english from '@zxcvbn-ts/language-en';
import type { SessionSnapshot } from './session';

const estimator = new ZxcvbnFactory({
  translations: english.translations,
  graphs: common.adjacencyGraphs,
  dictionary: { ...common.dictionary, ...english.dictionary },
  maxLength: 256,
});
const labels = ['Very weak', 'Weak', 'Fair', 'Good', 'Strong'] as const;

export function estimatePasswordStrength(password: string) {
  if (password === '') return null;
  const result = estimator.check(password);
  return {
    score: result.score,
    label: labels[result.score],
    warning: result.feedback.warning,
    suggestions: result.feedback.suggestions,
    limited: password.length > 256,
  };
}

export function analyzePasswordStrength(snapshot: SessionSnapshot) {
  if (snapshot.status !== 'unlocked') return null;
  return snapshot.payload.entries.flatMap((entry) => {
    if (entry.kind === 'note' || entry.password === '') return [];
    const result = estimatePasswordStrength(entry.password)!;
    return [{ id: entry.id, ...result }];
  });
}
