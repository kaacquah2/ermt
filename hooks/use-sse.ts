"use client"

import { useEffect, useRef, useState, useCallback } from "react"

interface UseSSEOptions {
  url: string
  onMessage?: (data: any) => void
  onError?: (error: Event) => void
  onOpen?: () => void
  onClose?: () => void
  enabled?: boolean
}

export function useSSE({
  url,
  onMessage,
  onError,
  onOpen,
  onClose,
  enabled = true,
}: UseSSEOptions) {
  const [isConnected, setIsConnected] = useState(false)
  const eventSourceRef = useRef<EventSource | null>(null)
  const optionsRef = useRef({ onMessage, onError, onOpen, onClose })

  // Update options ref when they change
  useEffect(() => {
    optionsRef.current = { onMessage, onError, onOpen, onClose }
  }, [onMessage, onError, onOpen, onClose])

  useEffect(() => {
    if (!enabled) {
      return
    }

    try {
      const eventSource = new EventSource(url, {
        withCredentials: true,
      })

      eventSource.onopen = () => {
        setIsConnected(true)
        optionsRef.current.onOpen?.()
      }

      eventSource.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data)
          optionsRef.current.onMessage?.(data)
        } catch (error) {
          console.error("Error parsing SSE message:", error)
        }
      }

      eventSource.onerror = (error) => {
        setIsConnected(false)
        optionsRef.current.onError?.(error)
      }

      eventSourceRef.current = eventSource

      return () => {
        eventSource.close()
        setIsConnected(false)
        optionsRef.current.onClose?.()
      }
    } catch (error) {
      console.error("Error creating EventSource:", error)
    }
  }, [url, enabled])

  const disconnect = useCallback(() => {
    if (eventSourceRef.current) {
      eventSourceRef.current.close()
      setIsConnected(false)
    }
  }, [])

  return {
    isConnected,
    disconnect,
  }
}
