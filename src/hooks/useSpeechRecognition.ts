import { useCallback, useEffect, useRef, useState } from 'react'

type SpeechRecognitionLike = {
  continuous: boolean
  interimResults: boolean
  lang: string
  start: () => void
  stop: () => void
  abort: () => void
  onresult: ((event: SpeechRecognitionEventLike) => void) | null
  onerror: ((event: { error: string }) => void) | null
  onend: (() => void) | null
}

type SpeechRecognitionEventLike = {
  resultIndex: number
  results: {
    length: number
    [index: number]: {
      isFinal: boolean
      0: { transcript: string }
    }
  }
}

function getRecognitionCtor(): (new () => SpeechRecognitionLike) | null {
  const w = window as Window & {
    SpeechRecognition?: new () => SpeechRecognitionLike
    webkitSpeechRecognition?: new () => SpeechRecognitionLike
  }
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null
}

export function speechSupported(): boolean {
  return typeof window !== 'undefined' && getRecognitionCtor() !== null
}

export interface SpeechState {
  supported: boolean
  listening: boolean
  interim: string
  finalBuffer: string
  /** Rolling window of recent finals + interim for matching */
  recent: string
  error: string | null
  start: () => void
  stop: () => void
  reset: () => void
}

const RECENT_CHARS = 480

export function useSpeechRecognition(): SpeechState {
  const [supported] = useState(() => speechSupported())
  const [listening, setListening] = useState(false)
  const [interim, setInterim] = useState('')
  const [finalBuffer, setFinalBuffer] = useState('')
  const [error, setError] = useState<string | null>(null)
  const recRef = useRef<SpeechRecognitionLike | null>(null)
  const wantListen = useRef(false)
  const finalsRef = useRef('')

  const pushFinal = useCallback((chunk: string) => {
    finalsRef.current = `${finalsRef.current} ${chunk}`.trim().slice(-2000)
    setFinalBuffer(finalsRef.current)
  }, [])

  const stop = useCallback(() => {
    wantListen.current = false
    try {
      recRef.current?.stop()
    } catch {
      /* ignore */
    }
    setListening(false)
  }, [])

  const start = useCallback(() => {
    setError(null)
    const Ctor = getRecognitionCtor()
    if (!Ctor) {
      setError('Speech recognition needs Chrome or Edge on this device.')
      return
    }
    wantListen.current = true
    try {
      recRef.current?.abort()
    } catch {
      /* ignore */
    }
    const rec = new Ctor()
    rec.continuous = true
    rec.interimResults = true
    rec.lang = 'en-US'
    rec.onresult = (event) => {
      let interimText = ''
      let finalChunk = ''
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i]
        const text = result[0]?.transcript ?? ''
        if (result.isFinal) finalChunk += `${text} `
        else interimText += text
      }
      if (finalChunk.trim()) pushFinal(finalChunk.trim())
      setInterim(interimText)
    }
    rec.onerror = (event) => {
      if (event.error === 'aborted' || event.error === 'no-speech') return
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        setError('Microphone permission blocked. Allow mic access and try again.')
        wantListen.current = false
        setListening(false)
        return
      }
      if (event.error === 'audio-capture') {
        setError('No microphone available. Use Mark covered, or plug in a mic.')
        wantListen.current = false
        setListening(false)
        return
      }
      setError(`Speech error: ${event.error}`)
    }
    rec.onend = () => {
      if (wantListen.current) {
        // Chrome ends sessions periodically — restart
        try {
          rec.start()
          setListening(true)
        } catch {
          setListening(false)
        }
      } else {
        setListening(false)
      }
    }
    recRef.current = rec
    try {
      rec.start()
      setListening(true)
    } catch {
      setError('Could not start the microphone listener.')
      setListening(false)
      wantListen.current = false
    }
  }, [pushFinal])

  const reset = useCallback(() => {
    finalsRef.current = ''
    setFinalBuffer('')
    setInterim('')
    setError(null)
  }, [])

  useEffect(() => {
    return () => {
      wantListen.current = false
      try {
        recRef.current?.abort()
      } catch {
        /* ignore */
      }
    }
  }, [])

  const recent = `${finalBuffer} ${interim}`.trim().slice(-RECENT_CHARS)

  return {
    supported,
    listening,
    interim,
    finalBuffer,
    recent,
    error,
    start,
    stop,
    reset,
  }
}
