/** Text from a payer's file, a document or a model could carry codes that hide, move or rewrite what the terminal shows. */
export const printable = (text: string): string => text.replace(/[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '');
