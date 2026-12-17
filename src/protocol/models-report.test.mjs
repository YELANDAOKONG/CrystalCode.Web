import assert from 'node:assert/strict'
import test from 'node:test'
import { runnerImport } from 'vite'

test('report.models preserves provider order, literal names and selection', async () => {
  const { module: { parseModelsReport } } = await runnerImport('./src/protocol/parse.ts', { configFile: false })
  const model = '<shared>'
  const models = [{ provider: 'b', model, current: false }, { provider: 'a', model, current: true }]
  assert.deepEqual(parseModelsReport({ models }), [
    { provider: 'b', entries: [{ model, current: false }] },
    { provider: 'a', entries: [{ model, current: true }] },
  ])
  assert.deepEqual(parseModelsReport({ models: [] }), [])
  assert.equal(parseModelsReport({ models: [{ provider: 'a', model, current: 'false' }] }), null)
})
