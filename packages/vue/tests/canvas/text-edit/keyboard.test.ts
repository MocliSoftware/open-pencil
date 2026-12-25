import { afterEach, describe, expect, test } from 'bun:test'

import { detectPlatform } from '@tanstack/hotkeys'
import { Window } from 'happy-dom'

import { createEditor, type Editor } from '@open-pencil/core'
import type { SceneNode } from '@open-pencil/scene-graph'
import { asDouble } from '@open-pencil/test-support/doubles'

import { createTextKeyDownHandler } from '#vue/canvas/text-edit/keyboard'

const dom = new Window()
let editor: Editor

afterEach(() => {
  editor.dispose()
})

function key(
  code: string,
  modifiers: Partial<Pick<KeyboardEvent, 'altKey' | 'ctrlKey' | 'metaKey' | 'shiftKey'>>
) {
  const event = new dom.KeyboardEvent('keydown', {
    code,
    key: code.startsWith('Key') ? code.slice(3).toLowerCase() : code,
    bubbles: true,
    cancelable: true,
    ...modifiers
  })
  Object.defineProperty(event, 'getModifierState', { value: () => false })
  return event
}

function mod() {
  return detectPlatform() === 'mac' ? { metaKey: true } : { ctrlKey: true }
}

function setup() {
  editor = createEditor()
  const node = editor.graph.createNode('TEXT', editor.state.currentPageId, { text: 'Title' })
  const calls = {
    links: 0,
    strikethrough: 0,
    alignment: [] as Array<SceneNode['textAlignHorizontal']>
  }
  const handler = createTextKeyDownHandler({
    store: asDouble<Editor>({ textEditor: {} }),
    canvasRef: { value: null },
    getEditingNode: () => node,
    isComposing: () => false,
    insertText: () => undefined,
    deleteText: () => undefined,
    resetBlink: () => undefined,
    handleCopy: () => undefined,
    handleCut: () => undefined,
    handlePaste: async () => undefined,
    toggleBold: () => undefined,
    toggleItalic: () => undefined,
    toggleUnderline: () => undefined,
    toggleStrikethrough: () => {
      calls.strikethrough++
    },
    setAlignment: (_node, alignment) => {
      calls.alignment.push(alignment)
    },
    toggleListType: () => undefined,
    changeIndentation: () => false,
    addLink: () => {
      calls.links++
    },
    specInsertTakes: () => false
  })
  return { handler, calls }
}

describe('text keyboard shortcuts', () => {
  test('opens links on Mod+K and the Figma Mod+Shift+U alias', () => {
    const { handler, calls } = setup()
    const primary = key('KeyK', mod())
    const alias = key('KeyU', { ...mod(), shiftKey: true })

    handler(primary)
    handler(alias)

    expect(calls.links).toBe(2)
    expect([primary.defaultPrevented, alias.defaultPrevented]).toEqual([true, true])
  })

  test('toggles strikethrough on Mod+Shift+X', () => {
    const { handler, calls } = setup()
    const event = key('KeyX', { ...mod(), shiftKey: true })

    handler(event)

    expect(calls.strikethrough).toBe(1)
    expect(event.defaultPrevented).toBe(true)
  })

  test('sets all horizontal alignments on the Figma chords', () => {
    const { handler, calls } = setup()
    const chords = [
      ['KeyL', 'LEFT'],
      ['KeyT', 'CENTER'],
      ['KeyR', 'RIGHT'],
      ['KeyJ', 'JUSTIFIED']
    ] as const

    for (const [code] of chords) {
      handler(key(code, { ...mod(), altKey: true }))
    }

    expect(calls.alignment).toEqual(chords.map(([, alignment]) => alignment))
  })
})
