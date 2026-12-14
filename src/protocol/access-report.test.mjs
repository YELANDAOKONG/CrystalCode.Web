import assert from 'node:assert/strict'
import test from 'node:test'
import { runnerImport } from 'vite'

test('report.access preserves workspace, rule order and literal paths', async () => {
  const { module: { parseAccessReport } } = await runnerImport('./src/protocol/parse.ts', { configFile: false })
  const workspace = { path: '/work', mode: 'read' }
  const rules = [{ path: '/b [docs]/<test>', mode: 'write' }, { path: '/a', mode: 'read' }]
  const session = { scope: 'session', workspace, rules, description: 'File tools only.' }
  assert.deepEqual(parseAccessReport(session), session)
  assert.deepEqual(parseAccessReport({ ...session, rules: [] }), { ...session, rules: [] })
  for (const entries of [rules, []]) {
    const defaults = { scope: 'default', rules: entries }
    assert.deepEqual(parseAccessReport(defaults), defaults)
  }
  assert.equal(parseAccessReport({ ...session, workspace: null }), null)
  assert.equal(parseAccessReport({ scope: 'default', rules: [{ path: '/a', mode: 'unknown' }] }), null)
  assert.equal(parseAccessReport({ scope: 'default' }), null)
})
