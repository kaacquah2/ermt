/**
 * Reusable API hook with retry logic, error handling, and optimistic updates
 */

import { useState, useEffect, useCallback, useRef } from 'react'
import { useToast } from '@/hooks/use-toast'

interface UseApiOptions<T> {
  url: string
  enabled?: boolean
  refetchInterval?: number // Polling interval in ms
  retryCount?: number
  retryDelay?: number
  onSuccess?: (data: T) => void
  onError?: (error: Error) => void
}

interface UseApiResult<T> {
  data: T | null
  loading: boolean
  error: Error | null
  refetch: () => Promise<void>
  mutate: (updater: (prev: T | null) => T | null) => void
}

export function useApi<T>(options: UseApiOptions<T>): UseApiResult<T> {
  const {
    url,
    enabled = true,
    refetchInterval,
    retryCount = 3,
    retryDelay = 1000,
    onSuccess,
    onError,
  } = options

  const [data, setData] = useState<T | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<Error | null>(null)
  const { toast } = useToast()
  const intervalRef = useRef<NodeJS.Timeout | null>(null)
  const abortControllerRef = useRef<AbortController | null>(null)

  const fetchData = useCallback(async (isRetry = false): Promise<void> => {
    // Cancel previous request if still pending
    if (abortControllerRef.current) {
      abortControllerRef.current.abort()
    }

    const abortController = new AbortController()
    abortControllerRef.current = abortController

    let attempt = 0
    let lastError: Error | null = null

    while (attempt < retryCount) {
      try {
        if (abortController.signal.aborted) {
          return
        }

        const response = await fetch(url, {
          signal: abortController.signal,
        })

        if (!response.ok) {
          throw new Error(`HTTP error! status: ${response.status}`)
        }

        const result = await response.json()
        setData(result)
        setError(null)
        setLoading(false)
        onSuccess?.(result)
        return
      } catch (err) {
        lastError = err instanceof Error ? err : new Error('Unknown error')
        
        // Don't retry if aborted
        if (abortController.signal.aborted) {
          return
        }

        // Don't retry on 4xx errors (client errors)
        if (lastError.message.includes('status: 4')) {
          break
        }

        attempt++
        if (attempt < retryCount) {
          // Exponential backoff
          const delay = retryDelay * Math.pow(2, attempt - 1)
          await new Promise((resolve) => setTimeout(resolve, delay))
        }
      }
    }

    // All retries failed
    setError(lastError)
    setLoading(false)
    onError?.(lastError!)
    
    if (!isRetry) {
      toast({
        title: 'Error',
        description: `Failed to load data: ${lastError?.message || 'Unknown error'}`,
        variant: 'destructive',
      })
    }
  }, [url, retryCount, retryDelay, onSuccess, onError, toast])

  const refetch = useCallback(async () => {
    setLoading(true)
    setError(null)
    await fetchData(true)
  }, [fetchData])

  // Optimistic update helper
  const mutate = useCallback((updater: (prev: T | null) => T | null) => {
    setData((prev) => updater(prev))
  }, [])

  useEffect(() => {
    if (!enabled) {
      setLoading(false)
      return
    }

    fetchData()

    // Set up polling if refetchInterval is provided
    if (refetchInterval && refetchInterval > 0) {
      intervalRef.current = setInterval(() => {
        fetchData(true)
      }, refetchInterval)
    }

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current)
      }
      if (abortControllerRef.current) {
        abortControllerRef.current.abort()
      }
    }
  }, [url, enabled, refetchInterval, fetchData])

  return { data, loading, error, refetch, mutate }
}

/**
 * Hook for API mutations (POST, PUT, DELETE, PATCH) with optimistic updates
 */
interface UseMutationOptions<TData, TVariables> {
  onSuccess?: (data: TData) => void
  onError?: (error: Error) => void
  optimisticUpdate?: (variables: TVariables) => void
  rollbackOnError?: boolean
}

interface UseMutationResult<TData, TVariables> {
  mutate: (variables: TVariables, options?: { method?: string; url?: string }) => Promise<TData | null>
  loading: boolean
  error: Error | null
}

export function useMutation<TData = unknown, TVariables = unknown>(
  defaultUrl: string,
  options: UseMutationOptions<TData, TVariables> = {}
): UseMutationResult<TData, TVariables> {
  const { onSuccess, onError, optimisticUpdate, rollbackOnError = true } = options
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<Error | null>(null)
  const { toast } = useToast()
  const previousDataRef = useRef<TData | null>(null)

  const mutate = useCallback(
    async (variables: TVariables, mutationOptions?: { method?: string; url?: string }): Promise<TData | null> => {
      const url = mutationOptions?.url || defaultUrl
      const method = mutationOptions?.method || 'POST'

      setLoading(true)
      setError(null)

      // Optimistic update
      if (optimisticUpdate) {
        optimisticUpdate(variables)
      }

      try {
        const response = await fetch(url, {
          method,
          headers: {
            'Content-Type': 'application/json',
          },
          body: method !== 'GET' && method !== 'DELETE' ? JSON.stringify(variables) : undefined,
        })

        if (!response.ok) {
          throw new Error(`HTTP error! status: ${response.status}`)
        }

        const data = await response.json()
        previousDataRef.current = data
        setLoading(false)
        onSuccess?.(data)
        return data
      } catch (err) {
        const error = err instanceof Error ? err : new Error('Unknown error')
        setError(error)
        setLoading(false)

        // Rollback optimistic update if enabled
        if (rollbackOnError && optimisticUpdate) {
          // Note: In a real implementation, you'd need to store the previous state
          // This is a simplified version
        }

        onError?.(error)
        toast({
          title: 'Error',
          description: error.message || 'Operation failed',
          variant: 'destructive',
        })
        return null
      }
    },
    [defaultUrl, onSuccess, onError, optimisticUpdate, rollbackOnError, toast]
  )

  return { mutate, loading, error }
}
