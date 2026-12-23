/** The one JSON schema for a decision. The model sees it, and every draft and submission is held to it. */
import { AjvJsonSchemaValidator } from '@modelcontextprotocol/sdk/validation/ajv';
import type { Decision } from '../core/types.ts';

const object = (required: string[], properties: Record<string, object>, description?: string) => ({
  type: 'object' as const, ...(description ? { description } : {}), properties, required, additionalProperties: false,
});
const text = (description: string, maxLength = 1500) => ({ type: 'string', minLength: 1, maxLength, description });

const citation = object(['docId', 'quote'], {
  docId: text('Document id from list_documents.', 200),
  quote: text('Copied character for character from that document.', 1000),
});
const statement = (description: string) => object(['text', 'citations'], {
  text: text('One or two sentences. Every number, date and code here must appear in a quote cited here, or in the claim.'),
  citations: { type: 'array', maxItems: 8, items: citation, description: 'Proof. Empty only for a request or courtesy sentence that states no fact.' },
}, description);
const statements = (description: string) => ({ type: 'array', minItems: 1, maxItems: 14, items: statement(description) });

export const DECISION_SCHEMA = object(['path', 'whyDenied', 'reasoning', 'confidence'], {
  path: { type: 'string', enum: ['appeal', 'corrected_claim', 'need_info', 'write_off'] },
  whyDenied: text('One or two plain sentences for the clinic: why the payer denied this.', 600),
  reasoning: statements('One step of why this path is right, with proof.'),
  confidence: { type: 'string', enum: ['high', 'medium', 'low'] },
  letter: object(['subject', 'paragraphs', 'attachments'], {
    subject: text('Subject line of the letter.', 200),
    paragraphs: statements('One paragraph of the letter.'),
    attachments: { type: 'array', maxItems: 20, items: text('Document id.', 200), description: 'Ids of the documents to enclose. Include every document the letter cites.' },
  }, 'Only for path "appeal", and required for it.'),
  changes: {
    type: 'array', minItems: 1, maxItems: 20, description: 'Only for path "corrected_claim", and required for it.',
    items: object(['line', 'field', 'from', 'to', 'reason'], {
      line: { type: 'integer', minimum: 1, description: 'Claim line number.' },
      field: { type: 'string', enum: ['cpt', 'modifiers', 'units'] },
      from: { type: 'string', maxLength: 100, description: 'The value on the claim now. Modifiers are comma-separated; empty string if none.' },
      to: { type: 'string', maxLength: 100, description: 'The complete new value. For modifiers, list all that should be on the line, comma-separated.' },
      reason: statement('Why the record supports this change.'),
    }),
  },
  request: object(['to', 'question', 'why'], {
    to: { type: 'string', enum: ['therapist', 'physician', 'front_desk'] },
    question: text('The exact question, ready to send.'),
    why: text('Why the answer decides the case.'),
  }, 'Only for path "need_info", and required for it.'),
});

const NEEDS: Partial<Record<Decision['path'], 'letter' | 'changes' | 'request'>> = {
  appeal: 'letter', corrected_claim: 'changes', need_info: 'request',
};

const validators = new AjvJsonSchemaValidator();
type Validate = (input: unknown) => { valid: boolean; errorMessage?: string | undefined };
export const compile = (schema: object): Validate => validators.getValidator(schema) as Validate;
const validate = compile(DECISION_SCHEMA);

/** The part that belongs to each path is checked here because model APIs do not accept conditional schemas. */
export function parseDecision(input: unknown): { decision: Decision } | { error: string } {
  const result = validate(input);
  if (!result.valid) return { error: result.errorMessage ?? 'invalid' };
  const decision = input as Decision;
  const errors: string[] = [];
  const needed = NEEDS[decision.path];
  for (const part of ['letter', 'changes', 'request'] as const) {
    const present = decision[part] !== undefined;
    if (part === needed && !present) errors.push(`path "${decision.path}" requires "${part}"`);
    if (part !== needed && present) errors.push(`path "${decision.path}" must not have "${part}"`);
  }
  return errors.length ? { error: errors.join(', ') } : { decision };
}
