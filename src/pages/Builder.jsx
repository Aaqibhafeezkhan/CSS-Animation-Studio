import { useState, useEffect, useRef } from 'react'
import { nanoid } from 'nanoid'
import useStore from '../store/useStore.js'
import { EASINGS } from '../constants/easings.js'
import {
  MAX_ANIMATION_NAME_LENGTH, MAX_BORDER_RADIUS, MAX_EXPORTED_KEYFRAMES,
  normalizeAnimationName, normalizeBorderRadius,
} from '../utils/builderCss.js'
import './Builder.css'

const ELEMENTS = ['div', 'button', 'span', 'p', 'img']
const SIZES = [40, 60, 80, 100, 120, 160, 200]
const normalizeNameInput = value => String(value || '')
  .trim()
  .replace(/[^a-zA-Z0-9_-]+/g, '-')
  .replace(/^-+|-+$/g, '')
  .slice(0, MAX_ANIMATION_NAME_LENGTH) || 'my-animation'

export default function Builder() {
  const {
    builderKeyframes, builderName, builderDuration, builderEasing, builderIterations,
    builderDirection, builderDelay, builderBg, builderWidth, builderHeight,
    reducedMotion,
    setBuilderName, setBuilderDuration, setBuilderEasing, setBuilderIterations,
    setBuilderDirection, setBuilderDelay, setBuilderBg, setBuilderWidth, setBuilderHeight,
    addKeyframeStop, removeKeyframeStop, updateKeyframeStop, exportBuilderCSS,
    addCustomAnimation, pushNotification,
  } = useStore()

  const [selectedKfId, setSelectedKfId] = useState(builderKeyframes[0]?.id)
  const [preview, setPreview] = useState(false)
  const previewRef = useRef(null)

  // Resolve the selection against the current stops so a stale id can never be
  // used for edits: if the selected stop is gone, the first remaining stop is active.
  const activeKf = builderKeyframes.find(kf => kf.id === selectedKfId) || builderKeyframes[0]
  const activeKfId = activeKf?.id
  const activeBorderRadius = normalizeBorderRadius(activeKf?.borderRadius)

  const css = exportBuilderCSS()

  const updateTransform = (key, value) => {
    updateKeyframeStop(activeKfId, { transform: { ...activeKf.transform, [key]: +value } })
  }

  // Removing the active stop selects its previous neighbour, otherwise the next
  // stop, otherwise the first remaining stop. Removing an inactive stop keeps the
  // current selection.
  const handleRemoveStop = (id) => {
    const index = builderKeyframes.findIndex(kf => kf.id === id)
    if (index === -1 || builderKeyframes.length <= 2) return
    const wasActive = id === activeKfId
    const remaining = builderKeyframes.filter(kf => kf.id !== id)
    removeKeyframeStop(id)
    if (!wasActive) return
    const next = remaining[index - 1] || remaining[index] || remaining[0]
    setSelectedKfId(next ? next.id : null)
  }

  const handleSave = () => {
    const now = new Date().toISOString()
    const safeName = normalizeAnimationName(builderName)
    const id = `custom-${nanoid()}`
    const suffix = id.slice('custom-'.length)
    const namePrefix = safeName.slice(0, MAX_ANIMATION_NAME_LENGTH - suffix.length - 1)
    const uniqueName = normalizeAnimationName(`${namePrefix}-${suffix}`)
    const exportedKeyframes = builderKeyframes.slice(0, MAX_EXPORTED_KEYFRAMES)
    const firstRadius = normalizeBorderRadius(exportedKeyframes[0]?.borderRadius)
    const animatedProperties = ['transform', 'opacity']
    if (exportedKeyframes.some(kf => normalizeBorderRadius(kf.borderRadius) !== firstRadius)) {
      animatedProperties.push('border-radius')
    }
    addCustomAnimation({
      id,
      name: safeName,
      slug: `custom-${uniqueName.toLowerCase()}`,
      category: 'custom',
      tags: ['custom', 'builder'],
      description: `Custom: ${safeName}`,
      longDescription: `A custom animation built with the CSS Animation Studio Builder. Duration: ${builderDuration}ms, Easing: ${builderEasing}.`,
      addedAt: now, updatedAt: now, author: 'Builder',
      browserSupport: { chrome: 43, firefox: 16, safari: 9, edge: 12 },
      performanceScore: 8, complexityScore: 3,
      animatedProperties,
      triggerType: 'auto',
      css: exportBuilderCSS(uniqueName), html: `<div class="${uniqueName}-el">Preview</div>`, js: null,
      keyframes: {}, variants: [], relatedIds: [],
    })
    pushNotification(`Saved "${safeName}" to Library`, 'success')
  }

  return (
    <div className="builder-page">
      <div className="page-header">
        <h1 className="page-title">Animation Builder</h1>
      </div>

      <div className="builder-layout">
        <aside className="builder-controls">
          <section className="builder-section">
            <h3 className="builder-section-title">Animation</h3>
            <div className="builder-field">
              <label className="builder-label">Name</label>
              <input className="builder-input" value={builderName} maxLength={64} onChange={e => setBuilderName(normalizeNameInput(e.target.value))} />
            </div>
            <div className="builder-field">
              <label className="builder-label">Duration: {builderDuration}ms</label>
              <input className="builder-range" type="range" min="100" max="5000" step="50" value={builderDuration} onChange={e => setBuilderDuration(+e.target.value)} />
            </div>
            <div className="builder-field">
              <label className="builder-label">Delay: {builderDelay}ms</label>
              <input className="builder-range" type="range" min="0" max="2000" step="50" value={builderDelay} onChange={e => setBuilderDelay(+e.target.value)} />
            </div>
            <div className="builder-field">
              <label className="builder-label">Easing</label>
              <select className="builder-select" value={builderEasing} onChange={e => setBuilderEasing(e.target.value)}>
                {EASINGS.map(e => <option key={e.value} value={e.value}>{e.label}</option>)}
              </select>
            </div>
            <div className="builder-field">
              <label className="builder-label">Iterations</label>
              <select className="builder-select" value={builderIterations} onChange={e => setBuilderIterations(e.target.value)}>
                {['1', '2', '3', '5', 'infinite'].map(v => <option key={v} value={v}>{v}</option>)}
              </select>
            </div>
            <div className="builder-field">
              <label className="builder-label">Direction</label>
              <select className="builder-select" value={builderDirection} onChange={e => setBuilderDirection(e.target.value)}>
                {['normal', 'reverse', 'alternate', 'alternate-reverse'].map(v => <option key={v} value={v}>{v}</option>)}
              </select>
            </div>
          </section>

          <section className="builder-section">
            <h3 className="builder-section-title">Element</h3>
            <div className="builder-field">
              <label className="builder-label">Background</label>
              <div className="builder-color-row">
                <input type="color" className="builder-color" value={builderBg} onChange={e => setBuilderBg(e.target.value)} />
                <span className="builder-color-val">{builderBg}</span>
              </div>
            </div>
            <div className="builder-field">
              <label className="builder-label">Width: {builderWidth}px</label>
              <input className="builder-range" type="range" min="40" max="240" step="10" value={builderWidth} onChange={e => setBuilderWidth(+e.target.value)} />
            </div>
            <div className="builder-field">
              <label className="builder-label">Height: {builderHeight}px</label>
              <input className="builder-range" type="range" min="40" max="240" step="10" value={builderHeight} onChange={e => setBuilderHeight(+e.target.value)} />
            </div>
          </section>

          <section className="builder-section">
            <div className="builder-section-header">
              <h3 className="builder-section-title">Keyframes</h3>
              <button className="btn btn-sm btn-primary" onClick={addKeyframeStop}>+ Add Stop</button>
            </div>
            <div className="builder-kf-list">
              {builderKeyframes.map(kf => (
                <div
                  key={kf.id}
                  className={`builder-kf-item ${activeKfId === kf.id ? 'builder-kf-item--active' : ''}`}
                  onClick={() => setSelectedKfId(kf.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={e => {
                    if (e.target !== e.currentTarget) return
                    if (e.key === 'Enter') setSelectedKfId(kf.id)
                    if (e.key === ' ') {
                      e.preventDefault()
                      setSelectedKfId(kf.id)
                    }
                  }}
                >
                  <span className="builder-kf-pct">{kf.percentage}%</span>
                  {builderKeyframes.length > 2 && (
                    <button
                      className="icon-btn-xs"
                      onClick={e => { e.stopPropagation(); handleRemoveStop(kf.id) }}
                      aria-label="Remove keyframe stop"
                    >
                      <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
                        <path d="M2 2l6 6M8 2l-6 6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
                      </svg>
                    </button>
                  )}
                </div>
              ))}
            </div>
          </section>

          {activeKf && (
            <section className="builder-section">
              <h3 className="builder-section-title">Stop at {activeKf.percentage}%</h3>
              <div className="builder-field">
                <label className="builder-label">Percentage</label>
                <input className="builder-range" type="range" min="0" max="100" value={activeKf.percentage}
                  onChange={e => updateKeyframeStop(activeKfId, { percentage: +e.target.value })} />
              </div>
              {[
                { key: 'translateX', label: 'TranslateX', min: -300, max: 300 },
                { key: 'translateY', label: 'TranslateY', min: -300, max: 300 },
                { key: 'rotateZ', label: 'RotateZ', min: -360, max: 360 },
                { key: 'scaleX', label: 'ScaleX', min: 0, max: 4, step: 0.1 },
                { key: 'scaleY', label: 'ScaleY', min: 0, max: 4, step: 0.1 },
                { key: 'skewX', label: 'SkewX', min: -60, max: 60 },
              ].map(({ key, label, min, max, step = 1 }) => (
                <div key={key} className="builder-field">
                  <label className="builder-label">{label}: {activeKf.transform[key]}</label>
                  <input className="builder-range" type="range" min={min} max={max} step={step}
                    value={activeKf.transform[key]}
                    onChange={e => updateTransform(key, e.target.value)} />
                </div>
              ))}
              <div className="builder-field">
                <label className="builder-label" htmlFor="builder-border-radius">Border radius: {activeBorderRadius}px</label>
                <input className="builder-range" id="builder-border-radius" type="range" min="0" max={MAX_BORDER_RADIUS}
                  value={activeBorderRadius}
                  onChange={e => updateKeyframeStop(activeKfId, { borderRadius: e.target.valueAsNumber })} />
              </div>
              <div className="builder-field">
                <label className="builder-label">Opacity: {activeKf.opacity}</label>
                <input className="builder-range" type="range" min="0" max="1" step="0.01"
                  value={activeKf.opacity}
                  onChange={e => updateKeyframeStop(activeKfId, { opacity: +e.target.value })} />
              </div>
            </section>
          )}

          <div className="builder-save-row">
            <button className="btn btn-primary" onClick={handleSave}>Save to Library</button>
          </div>
        </aside>

        <main className="builder-preview-area">
          <div className="builder-canvas">
            <style>{css}</style>
            <div
              className={`${normalizeAnimationName(builderName)}-el`}
              style={{
                width: builderWidth,
                height: builderHeight,
                background: builderBg,
              }}
            />
          </div>
          <div className="builder-code-preview">
            <pre className="builder-pre">{css}</pre>
          </div>
        </main>
      </div>
    </div>
  )
}
