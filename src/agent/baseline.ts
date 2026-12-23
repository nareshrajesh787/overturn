/** What a rushed office sends today: the same form letter for every denial. No model, no reading of the record. */
import type { CaseFile, Decision } from '../core/types.ts';

export function baselineDecision(file: CaseFile): Decision {
  const bare = (text: string) => ({ text, citations: [] });
  return {
    path: 'appeal',
    whyDenied: 'The payer denied this claim.',
    reasoning: [bare('The services were medically necessary and should be paid.')],
    confidence: 'medium',
    letter: {
      subject: `Appeal of claim ${file.claim.id}`,
      paragraphs: [
        bare(`We are writing to appeal the denial of claim ${file.claim.id}.`),
        bare('The patient required skilled physical therapy. The treatment was medically necessary, was provided by a licensed therapist and helped the patient make progress.'),
        bare('We request that you reverse the denial and pay the claim in full.'),
      ],
      attachments: [],
    },
  };
}
