type AppImageProps = {
  src: string
  alt?: string
  className?: string
  /** Prefer for above-the-fold heroes on the active screen. */
  priority?: boolean
  onError?: () => void
  'aria-hidden'?: boolean
}

export function AppImage({
  src,
  alt = '',
  className,
  priority = false,
  onError,
  'aria-hidden': ariaHidden,
}: AppImageProps) {
  return (
    <img
      className={className}
      src={src}
      alt={alt}
      decoding="async"
      loading={priority ? 'eager' : 'lazy'}
      fetchPriority={priority ? 'high' : 'auto'}
      aria-hidden={ariaHidden}
      onError={onError}
    />
  )
}