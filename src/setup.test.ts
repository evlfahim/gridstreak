import { describe, it, expect } from 'vitest'
import * as React from 'react'
import { openDB } from 'idb'

describe('Project setup', () => {
  it('runs a basic test', () => {
    expect(1 + 1).toBe(2)
  })

  it('has React available', () => {
    expect(typeof React.createElement).toBe('function')
    expect(typeof React.useState).toBe('function')
  })

  it('has idb available', () => {
    expect(typeof openDB).toBe('function')
  })
})
