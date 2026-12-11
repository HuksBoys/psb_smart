import assert from 'node:assert/strict';
import test from 'node:test';
import { normalizeDatabaseUrl } from '../server/db';

test('normalizes an Aiven service URI missing its mysql scheme', () => {
  assert.equal(
    normalizeDatabaseUrl('//user:pass@db.aivencloud.com:10003/defaultdb?ssl-mode=REQUIRED'),
    'mysql://user:pass@db.aivencloud.com:10003/defaultdb?ssl-mode=REQUIRED'
  );
});

test('preserves a valid MySQL URI', () => {
  assert.equal(
    normalizeDatabaseUrl('mysql://user:pass@db.example.com:3306/defaultdb'),
    'mysql://user:pass@db.example.com:3306/defaultdb'
  );
});
