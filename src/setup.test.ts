import { describe, it } from 'node:test';
import assert from 'node:assert';

describe('Project setup', () => {
  it('should pass a basic test', () => {
    assert.strictEqual(1 + 1, 2);
  });

  it('should have React available', () => {
    const React = require('react');
    assert.strictEqual(typeof React, 'object');
  });

  it('should have idb available', () => {
    const idb = require('idb');
    assert.ok(idb);
  });
});
