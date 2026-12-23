import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

test('the hosting policy allows exactly the one inline script the landing page has', () => {
  const inline = [...readFileSync('app/index.html', 'utf8').matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => `'sha256-${createHash('sha256').update(m[1]!).digest('base64')}'`);
  const policy = readFileSync('vercel.json', 'utf8');
  expect(inline).toHaveLength(1);
  expect(policy.match(/'sha256-[^']+'/g)).toEqual(inline);
});
