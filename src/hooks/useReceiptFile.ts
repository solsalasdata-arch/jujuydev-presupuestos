import { useEffect, useState } from 'react'
import { api } from '../lib/api'
import { isPdf } from '../lib/image'

type Result = { path: string; url: string | null; pdf: boolean }

export function useReceiptFile(path: string | null) {
  const [result, setResult] = useState<Result | null>(null)

  useEffect(() => {
    if (!path) return
    let active = true
    let url: string | null = null
    void api.downloadReceipt(path).then(
      (blob) => {
        if (!active) return
        url = URL.createObjectURL(blob)
        setResult({ path, url, pdf: blob.type === 'application/pdf' || isPdf(path) })
      },
      () => {
        if (active) setResult({ path, url: null, pdf: false })
      },
    )
    return () => {
      active = false
      if (url) URL.revokeObjectURL(url)
    }
  }, [path])

  return path && result?.path === path ? result : null
}
