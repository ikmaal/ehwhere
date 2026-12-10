import { useEffect } from 'react'

/** Hints the browser to fetch an asset early (e.g. next screen hero). */
export function usePrefetchAsset(href: string | undefined) {
  useEffect(() => {
    if (!href) return

    const existing = document.head.querySelector(`link[data-prefetch="${href}"]`)
    if (existing) return

    const link = document.createElement('link')
    link.rel = 'prefetch'
    link.as = 'image'
    link.href = href
    link.dataset.prefetch = href
    document.head.appendChild(link)

    return () => {
      link.remove()
    }
  }, [href])
}