import { ProtocolError } from './errors'
import { asObject, optNum, optStr, str } from './json'

export type Estimator = { type: 'auto' | 'provider' } | { type: 'builtin'; name: string } | { type: 'plugin'; plugin: string; name: string }

function invalid(): never {
  throw new ProtocolError('invalid-response', 'Invalid token estimator response.')
}

function count(input: unknown): number {
  return typeof input === 'number' && Number.isSafeInteger(input) && input >= 0 ? input : invalid()
}

export function parseEstimator(input: unknown): Estimator {
  const { type, name, plugin } = asObject(input)
  if (type === 'auto' || type === 'provider') return { type }
  if (typeof name !== 'string' || !name) return invalid()
  if (type === 'builtin') return { type, name }
  if (type === 'plugin' && typeof plugin === 'string' && plugin) return { type, name, plugin }
  return invalid()
}

export function parseEstimatorStatus(input: unknown) {
  const data = asObject(input)
  if (!str(data.model) || !str(data.provider) || typeof data.restartRequired !== 'boolean') return invalid()
  return {
    model: str(data.model), provider: str(data.provider), restartRequired: data.restartRequired,
    active: parseEstimator(data.active), resolved: parseEstimator(data.resolved), configured: parseEstimator(data.configured),
  }
}

export function parseEstimatorStatistics(input: unknown) {
  const data = asObject(input)
  if (typeof data.supported !== 'boolean') return invalid()
  return {
    supported: data.supported, samples: count(data.samples), accepted: count(data.acceptedSamples),
    rejected: count(data.rejectedSamples), error: optNum(data.meanAbsolutePercentageError),
    updated: optStr(data.lastUpdated), version: optNum(data.stateVersion),
  }
}

export function parseEstimate(input: unknown) {
  const data = asObject(input)
  if (data.estimated !== true || typeof data.fallback !== 'boolean') return invalid()
  return {
    tokens: count(data.tokens), estimator: parseEstimator(data.estimator), fallback: data.fallback,
    provider: str(data.provider), model: str(data.model),
  }
}
