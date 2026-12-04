import { useEffect, useState } from 'react'
import { BookOpen } from 'lucide-react'
import { useT } from '@/lib/i18n'

interface BookCoverProps {
  cover?: Blob
  title: string
  className?: string
}

export function BookCover({ cover, title, className = '' }: BookCoverProps) {
  const t = useT()
  const [url, setUrl] = useState<string>()

  useEffect(() => {
    if (!cover) return
    const nextUrl = URL.createObjectURL(cover)
    // Synchronizing a generated object URL with React state is the purpose of this effect.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setUrl(nextUrl)
    return () => URL.revokeObjectURL(nextUrl)
  }, [cover])

  const currentUrl = cover ? url : undefined

  return (
    <div className={`book-cover ${className}`} aria-label={t('coverLabel', { title })}>
      {currentUrl ? <img src={currentUrl} alt="" /> : <BookOpen aria-hidden="true" />}
    </div>
  )
}
