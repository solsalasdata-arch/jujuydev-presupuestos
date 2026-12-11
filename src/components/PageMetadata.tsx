import { useEffect } from 'react'

export function PageMetadata({ title, description = null, indexable = false }: {
  title: string
  description?: string | null
  indexable?: boolean
}) {
  useEffect(() => {
    const previousTitle = document.title
    document.title = title
    return () => { document.title = previousTitle }
  }, [title])

  useEffect(() => {
    if (description === null) return
    const meta = document.querySelector<HTMLMetaElement>('meta[name="description"]')
    if (!meta) return
    const previous = meta.content
    meta.content = description
    return () => { meta.content = previous }
  }, [description])

  return indexable ? null : <meta name="robots" content="noindex" />
}
