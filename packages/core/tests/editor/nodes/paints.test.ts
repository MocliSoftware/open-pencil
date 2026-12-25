import { describe, expect, test } from 'bun:test'

import { createEditor } from '@open-pencil/core'
import type { Fill, Stroke } from '@open-pencil/scene-graph'
import { colorToFill } from '@open-pencil/scene-graph/color'
import { expectDefined } from '@open-pencil/test-support/assert'

const RED = colorToFill('#ff0000')
const BLUE = colorToFill('#0000ff')
const GREEN = colorToFill('#00ff00')

function stroke(fill: Fill, weight = 7): Stroke {
  return { ...fill, weight, align: 'OUTSIDE', cap: 'ROUND', join: 'MITER' }
}

function paintedSelection() {
  const editor = createEditor()
  const node = editor.graph.createNode('RECTANGLE', editor.state.currentPageId, {
    fills: [RED],
    strokes: [stroke(BLUE)],
    boundVariables: {
      'fills/0/color': 'fill-color',
      'strokes/0/color': 'stroke-color'
    },
    variableBindingScales: {
      'fills/0/opacity': 0.5,
      'strokes/0/opacity': 0.75
    }
  })
  editor.select([node.id])
  return { editor, id: node.id }
}

describe('selection paint actions', () => {
  test('removing fills keeps stroke paints and bindings and is undoable', () => {
    const { editor, id } = paintedSelection()

    editor.removeSelectedFills()

    expect(editor.graph.getNode(id)).toMatchObject({
      fills: [],
      strokes: [stroke(BLUE)],
      boundVariables: { 'strokes/0/color': 'stroke-color' },
      variableBindingScales: { 'strokes/0/opacity': 0.75 }
    })

    editor.undoAction()
    expect(editor.graph.getNode(id)).toMatchObject({
      fills: [RED],
      strokes: [stroke(BLUE)],
      boundVariables: {
        'fills/0/color': 'fill-color',
        'strokes/0/color': 'stroke-color'
      }
    })
  })

  test('removing strokes keeps fill paints and bindings and is undoable', () => {
    const { editor, id } = paintedSelection()

    editor.removeSelectedStrokes()

    expect(editor.graph.getNode(id)).toMatchObject({
      fills: [RED],
      strokes: [],
      boundVariables: { 'fills/0/color': 'fill-color' },
      variableBindingScales: { 'fills/0/opacity': 0.5 }
    })

    editor.undoAction()
    expect(editor.graph.getNode(id)).toMatchObject({
      fills: [RED],
      strokes: [stroke(BLUE)]
    })
  })

  test('swapping paints moves bindings with them and keeps stroke geometry', () => {
    const { editor, id } = paintedSelection()
    const original = expectDefined(editor.graph.getNode(id))

    editor.swapSelectedFillsAndStrokes()

    const swapped = expectDefined(editor.graph.getNode(id))
    expect(swapped.fills).toEqual([BLUE])
    expect(swapped.strokes).toEqual([stroke(RED)])
    expect(swapped.boundVariables).toEqual({
      'fills/0/color': 'stroke-color',
      'strokes/0/color': 'fill-color'
    })
    expect(swapped.variableBindingScales).toEqual({
      'fills/0/opacity': 0.75,
      'strokes/0/opacity': 0.5
    })

    editor.undoAction()
    const restored = expectDefined(editor.graph.getNode(id))
    expect(restored.fills).toEqual(original.fills)
    expect(restored.strokes).toEqual(original.strokes)
    expect(restored.boundVariables).toEqual(original.boundVariables)
    expect(restored.variableBindingScales).toEqual(original.variableBindingScales)
  })

  test('swapping keeps each stroke paint geometry aligned by index', () => {
    const { editor, id } = paintedSelection()
    editor.updateNode(id, {
      fills: [RED, GREEN],
      strokes: [stroke(BLUE, 7), stroke(RED, 3)]
    })

    editor.swapSelectedFillsAndStrokes()

    expect(expectDefined(editor.graph.getNode(id)).strokes).toEqual([
      stroke(RED, 7),
      stroke(GREEN, 3)
    ])
  })
})
