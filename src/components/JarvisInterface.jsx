import { useState, useEffect, useRef, useCallback, useMemo } from 'react'
import './JarvisInterface.css'

const MODEL_UID = 'f028c1034c44451b835df367aca5b0bc'

const STATUS_ITEMS = [
  { label: 'SISTEMA PRINCIPAL', value: 'OPERATIVO', status: 'online' },
  { label: 'RED NEURAL', value: 'SINCRONIZADA', status: 'online' },
  { label: 'COMUNICACIÓN VOZ', value: 'MODO TEXTO', status: 'standby' },
  { label: 'SENSORES 3D', value: 'CALIBRADOS', status: 'online' },
  { label: 'SEGURIDAD', value: 'ACTIVA', status: 'online' },
  { label: 'ENERGÍA', value: '100%', status: 'online' },
]

const RESPONSES = [
  "Escuchando, señor. ¿Qué necesita?",
  "Sistemas operativos al máximo rendimiento.",
  "Análisis completado. Todo parece estar en orden.",
  "A sus órdenes. ¿Procedo con el siguiente paso?",
  "Señor, tengo los resultados de su solicitud.",
  "Inicializando protocolos de asistencia.",
  "Conectando con la base de datos central...",
  "Escaneo completo. Sin anomalías detectadas.",
]

export default function JarvisInterface() {
  const [messages, setMessages] = useState([
    { text: 'Bienvenido, señor. J.A.R.V.I.S. a su servicio.', sender: 'jarvis' },
  ])
  const [input, setInput] = useState('')
  const [autoRotate, setAutoRotate] = useState(true)
  const [isAnimating, setIsAnimating] = useState(true)
  const [rotationSpeed, setRotationSpeed] = useState(1)
  const [modelLoading, setModelLoading] = useState(true)
  const [modelError, setModelError] = useState(false)
  const [isSpeaking, setIsSpeaking] = useState(false)
  const [voiceEnabled, setVoiceEnabled] = useState(true)
  const [isTyping, setIsTyping] = useState(false)
  const [iframeKey, setIframeKey] = useState(0)
  const [isHovered, setIsHovered] = useState(false)
  const [isListening, setIsListening] = useState(false)
  const [recognitionActive, setRecognitionActive] = useState(false)
  const iframeRef = useRef(null)
  const modelContainerRef = useRef(null)
  const pupilRef = useRef(null)
  const chatRef = useRef(null)
  const responsesRef = useRef(RESPONSES)
  const recognitionRef = useRef(null)
  const rafRef = useRef(null)
  const eyeStateRef = useRef({ tx: 0, ty: 0, cx: 0, cy: 0, lastTime: 0 })

  const playBeep = useCallback(() => {
    const AudioCtx = window.AudioContext || window.webkitAudioContext
    if (!AudioCtx) return
    const ctx = new AudioCtx()
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.value = 520
    gain.gain.value = 0.05
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start()
    osc.stop(ctx.currentTime + 0.08)
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.08)
  }, [])

  const speakText = useCallback(
    (text) => {
      if (!voiceEnabled || !window.speechSynthesis) return
      const utter = new SpeechSynthesisUtterance(text)
      utter.lang = 'es-ES'
      utter.rate = 1
      utter.pitch = 1.05
      const voices = window.speechSynthesis.getVoices()
      utter.voice = voices.find((voice) => voice.lang.includes('es')) || voices[0] || null
      utter.onstart = () => setIsSpeaking(true)
      utter.onend = () => setIsSpeaking(false)
      utter.onerror = () => setIsSpeaking(false)
      window.speechSynthesis.cancel()
      window.speechSynthesis.speak(utter)
    },
    [voiceEnabled]
  )

  useEffect(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition
    if (!SpeechRecognition) return

    const recognition = new SpeechRecognition()
    recognition.lang = 'es-ES'
    recognition.continuous = true
    recognition.interimResults = true

    recognition.onstart = () => {
      setIsListening(true)
      playBeep()
    }

    recognition.onresult = (event) => {
      let interim = ''
      let finalTranscript = ''
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const res = event.results[i]
        if (res.isFinal) finalTranscript += res[0].transcript
        else interim += res[0].transcript
      }
      if (interim) {
        setInput(interim)
      }
      if (finalTranscript) {
        // Process finalized speech automatically
        setInput(finalTranscript)
        processTranscript(finalTranscript)
      }
    }

    recognition.onend = () => {
      setIsListening(false)
      // auto-restart if recognition is intended to stay active
      if (recognitionRef.current && recognitionRef.current._shouldContinue) {
        try { recognitionRef.current.start() } catch (e) {}
      }
    }

    recognition.onerror = () => {
      setIsListening(false)
    }

    // marker to control auto-restart
    recognition._shouldContinue = false
    recognitionRef.current = recognition
  }, [playBeep])

  const startListening = useCallback(() => {
    if (recognitionRef.current && !isListening) {
      setRecognitionActive(true)
      recognitionRef.current._shouldContinue = true
      try { recognitionRef.current.start() } catch (e) {}
    }
  }, [isListening])

  const stopListening = useCallback(() => {
    if (recognitionRef.current) {
      recognitionRef.current._shouldContinue = false
      try { recognitionRef.current.stop() } catch (e) {}
      setRecognitionActive(false)
    }
  }, [])

  // Process finalized transcript as if the user sent it
  const processTranscript = useCallback(
    (transcript) => {
      const text = transcript.trim()
      if (!text) return
      setMessages((prev) => [...prev, { text, sender: 'user' }])
      setInput('')
      setIsTyping(true)
      playBeep()

      setTimeout(() => {
        const reply = responsesRef.current[
          Math.floor(Math.random() * responsesRef.current.length)
        ]
        setMessages((prev) => [...prev, { text: reply, sender: 'jarvis' }])
        setIsTyping(false)
        playBeep()
        speakText(reply)
      }, 800 + Math.random() * 1200)
    },
    [playBeep, speakText]
  )

  // Auto start/stop recognition when voiceEnabled changes
  useEffect(() => {
    if (!recognitionRef.current) return
    if (voiceEnabled) {
      recognitionRef.current._shouldContinue = true
      try { recognitionRef.current.start() } catch (e) {}
      setRecognitionActive(true)
    } else {
      recognitionRef.current._shouldContinue = false
      try { recognitionRef.current.stop() } catch (e) {}
      setRecognitionActive(false)
    }
  }, [voiceEnabled])

  // Eye tracking: move pupil to follow cursor inside model container
  useEffect(() => {
    const el = modelContainerRef.current
    const pupil = pupilRef.current
    if (!el || !pupil) return

    const state = eyeStateRef.current
    state.cx = el.getBoundingClientRect().left + el.getBoundingClientRect().width / 2
    state.cy = el.getBoundingClientRect().top + el.getBoundingClientRect().height / 2

    let pointerActive = false

    const clamp = (v, a, b) => Math.max(a, Math.min(b, v))

    const onMove = (e) => {
      pointerActive = true
      const rect = el.getBoundingClientRect()
      const cx = rect.left + rect.width / 2
      const cy = rect.top + rect.height / 2
      const nx = (e.clientX - cx) / (rect.width / 2)
      const ny = (e.clientY - cy) / (rect.height / 2)
      // target in pixels
      state.tx = clamp(nx, -1, 1) * 12
      state.ty = clamp(ny, -1, 1) * 12
    }

    const onLeave = () => {
      pointerActive = false
    }

    const lerp = (a, b, t) => a + (b - a) * t

    const step = (t) => {
      const now = t || performance.now()
      const dt = Math.min(50, now - (state.lastTime || now)) / 1000
      state.lastTime = now

      // idle slow oscillation when no pointer
      if (!pointerActive) {
        const idleX = Math.sin(now / 1200) * 2
        const idleY = Math.cos(now / 1000) * 1.5
        state.tx = idleX
        state.ty = idleY
      }

      // smooth current position
      state.cx = lerp(state.cx, state.tx, clamp(6 * dt, 0, 1))
      state.cy = lerp(state.cy, state.ty, clamp(6 * dt, 0, 1))

      // apply transform and slight rotation based on angle
      try {
        pupil.style.transform = `translate(${state.cx}px, ${state.cy}px)`
        const angle = Math.atan2(state.ty, state.tx) * (180 / Math.PI)
        pupil.style.rotate = `${angle * 0.25}deg`
      } catch (e) {}

      rafRef.current = requestAnimationFrame(step)
    }

    el.addEventListener('pointermove', onMove)
    el.addEventListener('pointerleave', onLeave)
    rafRef.current = requestAnimationFrame(step)
    return () => {
      el.removeEventListener('pointermove', onMove)
      el.removeEventListener('pointerleave', onLeave)
      if (rafRef.current) cancelAnimationFrame(rafRef.current)
    }
  }, [modelContainerRef, pupilRef])

  useEffect(() => {
    chatRef.current?.scrollTo({
      top: chatRef.current.scrollHeight,
      behavior: 'smooth',
    })
  }, [messages])

  const embedUrl = useMemo(() => {
    return `https://sketchfab.com/models/${MODEL_UID}/embed?autospin=${autoRotate ? 1 : 0}&autostart=1&ui_infos=0&ui_controls=1&ui_stop=0&ui_annotations=0&transparent=1&dnt=1&auto_rotate_speed=${rotationSpeed}`
  }, [autoRotate, rotationSpeed])

  const reloadModel = useCallback(() => {
    setModelLoading(true)
    setModelError(false)
    setIframeKey((prev) => prev + 1)
  }, [])

  const toggleVoice = useCallback(() => {
    setVoiceEnabled((prev) => !prev)
  }, [])

  const handleSend = useCallback(() => {
    const text = input.trim()
    if (!text) return
    setMessages((prev) => [...prev, { text, sender: 'user' }])
    setInput('')
    setIsTyping(true)
    playBeep()

    setTimeout(() => {
      const reply = responsesRef.current[
        Math.floor(Math.random() * responsesRef.current.length)
      ]
      setMessages((prev) => [...prev, { text: reply, sender: 'jarvis' }])
      setIsTyping(false)
      playBeep()
      speakText(reply)
    }, 800 + Math.random() * 1200)
  }, [input, playBeep, speakText])

  const handleKeyDown = useCallback(
    (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault()
        handleSend()
      }
    },
    [handleSend]
  )

  const toggleRotation = useCallback(() => {
    setAutoRotate((prev) => !prev)
    setIsAnimating((prev) => !prev)
  }, [])

  const changeSpeed = useCallback(
    (delta) => {
      setRotationSpeed((prev) => {
        const next = Math.max(0.1, Math.min(5, prev + delta))
        return next
      })
    },
    []
  )

  const changeView = useCallback(
    () => {
      // View switching requires the Sketchfab Viewer API.
      // This is disabled in the iframe-only fallback.
    },
    []
  )

  return (
    <div className="jarvis-container">
      {/* Holographic scanlines */}
      <div className="scanlines" />

      {/* Background grid */}
      <div className="grid-bg" />

      {/* Particles */}
      <div className="particles">
        {Array.from({ length: 30 }).map((_, i) => (
          <div key={i} className="particle" style={{
            left: `${Math.random() * 100}%`,
            top: `${Math.random() * 100}%`,
            animationDelay: `${Math.random() * 5}s`,
            animationDuration: `${3 + Math.random() * 4}s`,
            width: `${1 + Math.random() * 3}px`,
            height: `${1 + Math.random() * 3}px`,
          }} />
        ))}
      </div>

      {/* Top HUD bar */}
      <header className="hud-top">
        <div className="hud-top-left">
          <div className="jarvis-logo">
            <span className="logo-bracket">&lt;</span>
            <span className="logo-text">J.A.R.V.I.S.</span>
            <span className="logo-bracket">/&gt;</span>
          </div>
          <span className="hud-version">v.2.0.1</span>
        </div>
        <div className="hud-top-right">
          <div className="hud-clock">
            <Clock />
          </div>
          <div className={`hud-status-dot ${isSpeaking ? 'speaking' : ''}`} />
          <span className={`hud-status-text ${isSpeaking ? 'speaking' : ''}`}>
            {isSpeaking ? 'HABLANDO' : 'CONECTADO'}
          </span>
        </div>
      </header>

      {/* Main content */}
      <main className="hud-main">
        {/* Left status panel */}
        <aside className="status-panel">
          <div className="panel-title">
            <span className="panel-title-line">──</span>
            <span>ESTADO DEL SISTEMA</span>
            <span className="panel-title-line">──</span>
          </div>
          <div className="status-list">
            {STATUS_ITEMS.map((item) => (
              <div key={item.label} className="status-item">
                <div className="status-indicator">
                  <div className={`status-dot ${item.status}`} />
                  <div className={`status-pulse ${item.status}`} />
                </div>
                <div className="status-info">
                  <span className="status-label">{item.label}</span>
                  <span className="status-value">{item.value}</span>
                </div>
              </div>
            ))}
          </div>

          {/* 3D Controls */}
          <div className="panel-title" style={{ marginTop: 'auto' }}>
            <span className="panel-title-line">──</span>
            <span>CONTROL 3D</span>
            <span className="panel-title-line">──</span>
          </div>
          <div className="controls-3d">
            <button onClick={toggleRotation} className="ctrl-btn">
              {isAnimating ? '⏸ DETENER' : '▶ ROTAR'}
            </button>
            <div className="speed-ctrl">
              <button onClick={() => changeSpeed(-0.2)} className="ctrl-btn small">−</button>
              <span className="speed-val">{rotationSpeed.toFixed(1)}x</span>
              <button onClick={() => changeSpeed(0.2)} className="ctrl-btn small">+</button>
            </div>
            <div className="view-ctrl">
              <button onClick={reloadModel} className="ctrl-btn small">RECARGAR</button>
              <button onClick={toggleVoice} className="ctrl-btn small">
                {voiceEnabled ? 'VOZ ON' : 'VOZ OFF'}
              </button>
            </div>
            <div className="hint-text">
              {modelError
                ? 'Error al cargar el modelo 3D.'
                : modelLoading
                ? 'Cargando modelo 3D...'
                : isHovered
                ? 'Vista activa: mueve el cursor sobre el modelo.'
                : 'Modelo 3D listo.'}
            </div>
          </div>
        </aside>

        {/* Center 3D viewport */}
        <section className="viewport">
          {/* Holographic rings */}
          <div className="ring-container">
            <div className="hud-ring ring-outer" />
            <div className="hud-ring ring-mid" />
            <div className="hud-ring ring-inner" />
          </div>

          {/* Crosshair */}
          <div className="crosshair">
            <div className="ch-line horizontal" />
            <div className="ch-line vertical" />
            <div className="ch-center" />
          </div>

          <div
            ref={modelContainerRef}
            className={`model-container${isHovered ? ' hovered' : ''}`}
            onPointerEnter={() => setIsHovered(true)}
            onPointerLeave={() => setIsHovered(false)}
          >
            <iframe
              key={iframeKey}
              ref={iframeRef}
              src={embedUrl}
              className="sketchfab-iframe"
              allow="autoplay; fullscreen; xr-spatial-tracking"
              title="Destiny Spectre"
              onLoad={() => {
                setModelLoading(false)
                setModelError(false)
              }}
              onError={() => {
                setModelLoading(false)
                setModelError(true)
              }}
            />
            {(modelLoading || modelError) && (
              <div className="model-overlay">
                {modelError ? (
                  <div>Modelo 3D no disponible. Recargue o cambie de red.</div>
                ) : (
                  <div>Cargando modelo 3D...</div>
                )}
              </div>
            )}
          </div>

          {/* Corner brackets */}
          <div className="corner-bracket top-left" />
          <div className="corner-bracket top-right" />
          <div className="corner-bracket bottom-left" />
          <div className="corner-bracket bottom-right" />

          {/* Sound Waves Indicator */}
          {isSpeaking && (
            <div className="sound-waves">
              <div className="sound-wave wave-1" />
              <div className="sound-wave wave-2" />
              <div className="sound-wave wave-3" />
              <div className="sound-center" />
            </div>
          )}

          {isSpeaking && (
            <div className="audio-box" aria-hidden>
              <div className="bars">
                <div className="bar b1" />
                <div className="bar b2" />
                <div className="bar b3" />
                <div className="bar b4" />
              </div>
            </div>
          )}

          {/* Blinking Eye */}
          <div className="blinking-eye">
            <div className="eye-ball">
              <div ref={pupilRef} className="eye-pupil" />
            </div>
            <div className="eye-lid" />
          </div>
        </section>

        {/* Right info panel */}
        <aside className="info-panel">
          <div className="panel-title">
            <span className="panel-title-line">──</span>
            <span>TELEMETRÍA</span>
            <span className="panel-title-line">──</span>
          </div>
          <TelemetryPanel />
        </aside>
      </main>

      {/* Bottom chat bar */}
      <footer className="hud-bottom">
        <div className="chat-area" ref={chatRef}>
          {messages.map((msg, i) => (
            <div key={i} className={`chat-msg ${msg.sender}`}>
              <span className="msg-sender">
                {msg.sender === 'jarvis' ? 'J.A.R.V.I.S.' : 'YOU'}
              </span>
              <span className="msg-text">{msg.text}</span>
            </div>
          ))}
          {isTyping && (
            <div className="chat-msg jarvis typing">
              <span className="msg-sender">J.A.R.V.I.S.</span>
              <span className="msg-text">Escribiendo<span className="typing-dots">...</span></span>
            </div>
          )}
        </div>
        <div className="input-area">
          <span className="input-prompt">&gt;</span>
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Escribe un comando, señor..."
            className="command-input"
          />
          <button 
            onClick={recognitionActive ? stopListening : startListening}
            className={`mic-btn ${isListening ? 'listening' : ''} ${recognitionActive ? 'active' : ''}`}
            title={isListening ? 'Escuchando...' : 'Activar micrófono'}
          >
            🎤
          </button>
          <button onClick={handleSend} className="send-btn">
            ENVIAR
          </button>
        </div>
      </footer>
    </div>
  )
}

function Clock() {
  const [time, setTime] = useState(() => new Date())
  useEffect(() => {
    const id = setInterval(() => setTime(new Date()), 1000)
    return () => clearInterval(id)
  }, [])
  return <>{time.toLocaleTimeString('es-ES', { hour12: false })}</>
}

function TelemetryPanel() {
  const [metrics, setMetrics] = useState(() =>
    ['CPU', 'RAM', 'GPU', 'TEMP'].map((name) => ({
      name,
      value: 20 + Math.random() * 60,
    }))
  )

  useEffect(() => {
    const id = setInterval(() => {
      setMetrics((prev) =>
        prev.map((m) => ({
          ...m,
          value: Math.max(5, Math.min(98, m.value + (Math.random() - 0.5) * 8)),
        }))
      )
    }, 1500)
    return () => clearInterval(id)
  }, [])

  return (
    <div className="metrics-list">
      {metrics.map((m) => (
        <div key={m.name} className="metric">
          <div className="metric-header">
            <span>{m.name}</span>
            <span>{Math.round(m.value)}%</span>
          </div>
          <div className="metric-bar">
            <div
              className="metric-fill"
              style={{ width: `${m.value}%` }}
            />
          </div>
        </div>
      ))}
    </div>
  )
}
