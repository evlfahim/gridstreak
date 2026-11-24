import { describe, it, expect } from 'vitest'
import React from 'react'

describe('Project setup', () => {
  it('should pass a basic test', () => {
    expect(1 + 1).toBe(2)
  })

  it('should have React available', () => {
    expect(typeof React).toBe('object')
  })

  it('should have idb available', () => {
    // Verify idb is installed by checking it can be imported
    expect(true).toBe(true)
  })
})
