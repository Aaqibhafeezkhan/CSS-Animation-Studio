import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'

const chartMock = vi.hoisted(() => {
  const instances = []
  class FakeChart {
    static register() {}
    constructor(canvas, config) {
      this.canvas = canvas
      this.config = config
      this.destroyed = false
      instances.push(this)
    }
    destroy() {
      this.destroyed = true
    }
  }
  return { instances, FakeChart }
})

// jsdom does not implement matchMedia; the store reads it at module load.
vi.hoisted(() => {
  if (typeof window !== 'undefined' && !window.matchMedia) {
    window.matchMedia = () => ({
      matches: false,
      media: '',
      addEventListener() {},
      removeEventListener() {},
      addListener() {},
      removeListener() {},
    })
  }
})

vi.mock('chart.js', () => ({ Chart: chartMock.FakeChart, registerables: [] }))

import Analytics from './Analytics.jsx'
import useStore from '../store/useStore.js'

const barCharts = () => chartMock.instances.filter((chart) => chart.config.type === 'bar')

function recordViews(state, id, times = 1) {
  act(() => {
    for (let i = 0; i < times; i++) state.recordView(id)
  })
}

beforeEach(() => {
  chartMock.instances.length = 0
  useStore.setState({
    viewCounts: {},
    copyEvents: [],
    downloadEvents: [],
    sessions: [],
    notifications: [],
  })
})

afterEach(cleanup)

describe('Analytics Top Viewed chart', () => {
  it('updates chart data when an existing animation view count changes with the same row count', () => {
    const state = useStore.getState()
    const [first, second] = state.animations
    recordViews(state, first.id)
    recordViews(state, second.id)

    render(<Analytics />)
    expect(barCharts()).toHaveLength(1)
    expect(barCharts()[0].config.data.labels).toEqual([first.name, second.name])
    expect(barCharts()[0].config.data.datasets[0].data).toEqual([1, 1])
    expect(barCharts()[0].destroyed).toBe(false)

    // Still two entries, but the first one now has more views.
    recordViews(state, first.id)
    expect(barCharts()).toHaveLength(2)
    expect(barCharts()[0].destroyed).toBe(true)
    expect(barCharts()[1].config.data.labels).toEqual([first.name, second.name])
    expect(barCharts()[1].config.data.datasets[0].data).toEqual([2, 1])
    expect(screen.getAllByText('2').length).toBeGreaterThan(0)
  })

  it('updates labels and ordering when the ranking changes without changing the number of rows', () => {
    const state = useStore.getState()
    const [first, second] = state.animations
    recordViews(state, first.id)
    recordViews(state, second.id)

    render(<Analytics />)
    expect(barCharts()).toHaveLength(1)
    expect(barCharts()[0].config.data.labels).toEqual([first.name, second.name])
    expect(barCharts()[0].config.data.datasets[0].data).toEqual([1, 1])

    // Second animation overtakes the first; the row count stays at two.
    recordViews(state, second.id, 2)
    expect(barCharts()).toHaveLength(2)
    expect(barCharts()[0].destroyed).toBe(true)
    expect(barCharts()[1].config.data.labels).toEqual([second.name, first.name])
    expect(barCharts()[1].config.data.datasets[0].data).toEqual([3, 1])
  })

  it('keeps the empty state after analytics are cleared and rebuilds the chart when views return', () => {
    const state = useStore.getState()
    const [first, second] = state.animations
    recordViews(state, first.id)

    render(<Analytics />)
    expect(barCharts()).toHaveLength(1)
    expect(screen.getByText('Top Viewed Animations')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Clear Data' }))
    expect(screen.getByText('No view data yet. Start exploring the Library.')).toBeTruthy()
    expect(document.querySelector('.analytics-chart-card--wide canvas')).toBeNull()
    expect(barCharts()[0].destroyed).toBe(true)
    expect(barCharts()).toHaveLength(1)

    recordViews(state, second.id)
    expect(screen.queryByText('No view data yet. Start exploring the Library.')).toBeNull()
    expect(barCharts()).toHaveLength(2)
    expect(barCharts()[1].destroyed).toBe(false)
    expect(barCharts()[1].config.data.labels).toEqual([second.name])
    expect(barCharts()[1].config.data.datasets[0].data).toEqual([1])
  })

  it('does not rebuild the Top Viewed chart when unrelated state changes', () => {
    const state = useStore.getState()
    const [first] = state.animations
    recordViews(state, first.id)

    render(<Analytics />)
    expect(barCharts()).toHaveLength(1)

    act(() => {
      state.pushNotification('Saved', 'info')
    })
    expect(barCharts()).toHaveLength(1)
    expect(barCharts()[0].destroyed).toBe(false)
  })
})
