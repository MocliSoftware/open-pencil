import type { SceneGraph } from '../graph'
import type { Fill, SceneNode } from '../types'

export interface NodeFillSource {
  fills: Fill[]
  boundVariables: Record<string, string>
  variableBindingScales: Partial<Record<string, number>>
}

function shiftedFillMetadata<Value>(
  source: Readonly<Partial<Record<string, Value>>>,
  offset: number,
  count: number
): Record<string, Value> {
  const shifted: Record<string, Value> = {}
  const prefix = 'fills/'
  for (const [field, value] of Object.entries(source)) {
    if (value === undefined || !field.startsWith(prefix)) continue
    const slash = field.indexOf('/', prefix.length)
    if (slash === -1) continue
    const index = Number(field.slice(prefix.length, slash))
    if (!Number.isInteger(index) || index < 0 || index >= count) continue
    shifted[`fills/${index + offset}/${field.slice(slash + 1)}`] = value
  }
  return shifted
}

function appendFillSource(
  target: NodeFillSource,
  fills: readonly Fill[],
  boundVariables: Readonly<Partial<Record<string, string>>>,
  variableBindingScales: Readonly<Partial<Record<string, number>>>
) {
  const offset = target.fills.length
  for (const fill of fills) target.fills.push(fill)
  Object.assign(target.boundVariables, shiftedFillMetadata(boundVariables, offset, fills.length))
  Object.assign(
    target.variableBindingScales,
    shiftedFillMetadata(variableBindingScales, offset, fills.length)
  )
}

/**
 * A node's editable fill paints: its layer paints followed by every region that carries its own
 * paints or shared fill style. A text run is the fallback when the layer has no paint of its own.
 */
export function nodeFillSource(graph: SceneGraph, node: SceneNode): NodeFillSource {
  const source: NodeFillSource = {
    fills: [],
    boundVariables: {},
    variableBindingScales: {}
  }
  appendFillSource(source, node.fills, node.boundVariables, node.variableBindingScales)
  for (const region of node.vectorNetwork?.regions ?? []) {
    const style = region.fillStyleId
      ? graph.getSharedStyleNode(region.fillStyleId, 'FILL')
      : undefined
    const fills = region.fills ?? style?.fills ?? []
    appendFillSource(source, fills, style?.boundVariables ?? {}, style?.variableBindingScales ?? {})
  }
  if (source.fills.length > 0) return source
  const run = node.styleRuns.find(({ style }) => style.fills?.length)
  if (run?.style.fills) {
    appendFillSource(
      source,
      run.style.fills,
      run.style.boundVariables ?? node.boundVariables,
      node.variableBindingScales
    )
  }
  return source
}

/** Whether a node's editable fill source contains any paint. */
export function hasNodeFillSource(graph: SceneGraph, node: SceneNode): boolean {
  return nodeFillSource(graph, node).fills.length > 0
}
