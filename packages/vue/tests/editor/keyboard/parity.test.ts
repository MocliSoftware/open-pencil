import { afterAll, afterEach, beforeAll, describe, expect, test } from 'bun:test'

import { createKeyboardHarness } from './harness'

const keyboard = createKeyboardHarness()
const { dom, mountKeyboard, press, pressOn } = keyboard

beforeAll(keyboard.install)
afterEach(keyboard.cleanup)
afterAll(keyboard.dispose)

describe('shortcut parity', () => {
  test('Home and End choose adjacent frames on the canvas, not on a focused splitter', () => {
    const editor = mountKeyboard()
    const first = editor.createShape('FRAME', 0, 0, 100, 100)
    const second = editor.createShape('FRAME', 200, 0, 100, 100)
    const canvas = dom.document.createElement('canvas')
    const splitter = dom.document.createElement('div')
    splitter.setAttribute('role', 'separator')
    splitter.tabIndex = 0
    dom.document.body.append(canvas, splitter)

    editor.select([first])
    expect(pressOn(canvas, 'End', { key: 'End' })).toBe(true)
    expect([...editor.state.selectedIds]).toEqual([second])

    splitter.focus()
    expect(pressOn(splitter, 'Home', { key: 'Home' })).toBe(false)
    expect([...editor.state.selectedIds]).toEqual([second])
    canvas.remove()
    splitter.remove()
  })

  test('Shift+Delete heals a selected path point without taking ordinary Delete', () => {
    const editor = mountKeyboard()
    const vector = editor.graph.createNode('VECTOR', editor.state.currentPageId, {
      width: 100,
      height: 100,
      vectorNetwork: {
        vertices: [
          { x: 0, y: 0 },
          { x: 50, y: 0 },
          { x: 100, y: 0 }
        ],
        segments: [
          { start: 0, end: 1, tangentStart: { x: 0, y: 0 }, tangentEnd: { x: 0, y: 0 } },
          { start: 1, end: 2, tangentStart: { x: 0, y: 0 }, tangentEnd: { x: 0, y: 0 } }
        ],
        regions: []
      }
    })
    editor.select([vector.id])
    editor.enterNodeEditMode(vector.id)
    const edit = editor.state.nodeEditState
    if (!edit) throw new Error('Missing vector edit state')
    edit.selectedVertexIndices = new Set([1])

    expect(press('Delete', { key: 'Delete', shiftKey: true })).toBe(true)
    expect(editor.state.nodeEditState?.vertices).toHaveLength(2)
    expect(editor.state.nodeEditState?.segments).toHaveLength(1)
  })

  test('paint shortcuts remove or swap every selected paint list', () => {
    const editor = mountKeyboard()
    const id = editor.createShape('RECTANGLE', 0, 0, 100, 100)
    const fill = {
      type: 'SOLID' as const,
      color: { r: 1, g: 0, b: 0, a: 1 },
      opacity: 1,
      visible: true
    }
    const stroke = {
      type: 'SOLID' as const,
      color: { r: 0, g: 0, b: 1, a: 1 },
      opacity: 1,
      visible: true,
      weight: 4,
      align: 'CENTER' as const
    }
    editor.updateNode(id, { fills: [fill], strokes: [stroke] })
    editor.select([id])

    press('Slash', { key: '/', altKey: true })
    expect(editor.graph.getNode(id)?.fills).toEqual([])

    editor.updateNode(id, { fills: [fill] })
    press('Slash', { key: '?', shiftKey: true })
    expect(editor.graph.getNode(id)?.strokes).toEqual([])

    editor.updateNode(id, { strokes: [stroke] })
    press('KeyX', { key: 'x', shiftKey: true })
    expect(editor.graph.getNode(id)?.fills).toEqual([
      {
        type: 'SOLID',
        color: stroke.color,
        opacity: stroke.opacity,
        visible: stroke.visible
      }
    ])
    expect(editor.graph.getNode(id)?.strokes).toEqual([
      { ...fill, weight: 4, align: 'CENTER', cap: 'NONE', join: 'MITER' }
    ])
  })

  test('paint shortcuts target fills stored only in text runs', () => {
    const editor = mountKeyboard()
    const fill = {
      type: 'SOLID' as const,
      color: { r: 0, g: 0, b: 1, a: 1 },
      opacity: 1,
      visible: true
    }
    const text = editor.graph.createNode('TEXT', editor.state.currentPageId, {
      text: 'Title',
      fills: [],
      styleRuns: [{ start: 1, length: 4, style: { fills: [fill] } }]
    })
    editor.select([text.id])

    press('KeyX', { key: 'x', shiftKey: true })

    const swapped = editor.graph.getNode(text.id)
    expect(swapped?.fills).toEqual([])
    expect(swapped?.strokes).toHaveLength(1)
    expect(swapped?.strokes[0]?.color).toEqual(fill.color)
    expect(swapped?.styleRuns).toEqual([])

    editor.undoAction()
    press('Slash', { key: '/', altKey: true })

    expect(editor.graph.getNode(text.id)?.styleRuns).toEqual([])
  })
})
