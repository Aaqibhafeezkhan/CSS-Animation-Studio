import { useRef, useEffect, useCallback, useState } from 'react'
import { buildPreviewDoc } from '../utils/buildPreviewDoc.js'
import { useIntersectionObserver } from '../hooks/useIntersectionObserver.js'
import useStore from '../store/useStore.js'
import './PreviewIframe.css'

export default function PreviewIframe({ animation, variant = null, stagger = false, speed }) {
  const iframeRef = useRef(null)
  const customVars = useStore(state => state.customVars)
  const defaultSpeed = useStore(state => state.defaultSpeed)
  const playbackSpeed = speed ?? defaultSpeed
  const previewQuality = useStore(state => state.previewQuality)
  const reducedMotion = useStore(state => state.reducedMotion)
  const autoPlay = useStore(state => state.autoPlay)
  const [documentHidden, setDocumentHidden] = useState(() => document.hidden)
  const { ref: wrapperRef, isIntersecting } = useIntersectionObserver({ threshold: 0.05, rootMargin: '200px' })

  useEffect(() => {
    const handleVisibilityChange = () => setDocumentHidden(document.hidden)
    document.addEventListener('visibilitychange', handleVisibilityChange)
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange)
  }, [])

  const getActiveCss = useCallback(() => {
    if (variant) {
      const v = animation.variants?.find(v => v.name === variant)
      if (v) return { ...animation, css: v.css }
    }
    return animation
  }, [animation, variant])

  const controlAnimations = useCallback(() => {
    const iframe = iframeRef.current
    if (!iframe?.contentWindow) return
    iframe.contentWindow.postMessage({
      type: 'preview-animation-control',
      action: isIntersecting && autoPlay && !reducedMotion && !documentHidden ? 'play' : 'pause',
    }, '*')
  }, [isIntersecting, autoPlay, reducedMotion, documentHidden])

  const inject = useCallback(() => {
    const iframe = iframeRef.current
    if (!iframe) return
    const active = getActiveCss()
    const doc = buildPreviewDoc(active, customVars, { speed: playbackSpeed, quality: previewQuality, stagger })
    iframe.srcdoc = doc
  }, [getActiveCss, customVars, playbackSpeed, previewQuality, stagger])

  useEffect(() => {
    if (isIntersecting) inject()
  }, [isIntersecting, inject])

  useEffect(() => {
    controlAnimations()
  }, [controlAnimations])

  return (
    <div ref={wrapperRef} className="preview-iframe-wrapper" aria-label="Animation preview">
      <iframe
        ref={iframeRef}
        className="preview-iframe"
        title={`Preview of ${animation.name}`}
        sandbox="allow-scripts"
        loading="lazy"
        onLoad={controlAnimations}
      />
    </div>
  )
}
