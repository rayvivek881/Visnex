import { useCallback, useEffect, useRef, useState } from 'react'

const LANGUAGE = import.meta.env.VITE_SPEECH_LANGUAGE ?? 'en-IN'

type SpeechConstructor = new () => any

function getConstructor(): SpeechConstructor | null {
  const api = window as unknown as {
    SpeechRecognition?: SpeechConstructor
    webkitSpeechRecognition?: SpeechConstructor
  }
  return api.SpeechRecognition ?? api.webkitSpeechRecognition ?? null
}

export function useSpeechInput(onText: (text: string) => void) {
  const [listening, setListening] = useState(false)
  const [supported, setSupported] = useState(false)
  const recognitionRef = useRef<any>(null)
  const callbackRef = useRef(onText)

  callbackRef.current = onText

  useEffect(() => {
    const Constructor = getConstructor()
    if (!Constructor) return

    setSupported(true)
    const recognition = new Constructor()
    recognition.lang = LANGUAGE
    recognition.continuous = true
    recognition.interimResults = false

    recognition.onresult = (event: any) => {
      let text = ''
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        if (event.results[i].isFinal) text += event.results[i][0].transcript
      }
      if (text.trim()) callbackRef.current(text.trim())
    }

    recognition.onend = () => setListening(false)
    recognition.onerror = () => setListening(false)

    recognitionRef.current = recognition

    return () => {
      recognition.onresult = null
      recognition.onend = null
      recognition.onerror = null
      try {
        recognition.stop()
      } catch {
        setListening(false)
      }
    }
  }, [])

  const toggle = useCallback(() => {
    const recognition = recognitionRef.current
    if (!recognition) return

    if (listening) {
      recognition.stop()
      setListening(false)
      return
    }

    try {
      recognition.start()
      setListening(true)
    } catch {
      setListening(false)
    }
  }, [listening])

  return { listening, supported, toggle }
}
