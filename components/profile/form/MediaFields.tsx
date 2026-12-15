'use client'

import { useState } from 'react'
import { X } from 'lucide-react'
import Field from '@/components/ui/Field'
import { createClient } from '@/lib/supabase/client'

// Matches PublicProfileView's gallery grid (grid-cols-2 md:grid-cols-3): 6 fills two
// full rows on desktop and three on mobile.
export const MAX_GALLERY_IMAGES = 6

interface MediaFieldsProps {
  userId: string
  avatarUrl: string
  onAvatar: (url: string) => void
  gallery: string[]
  onGallery: (update: (current: string[]) => string[]) => void
  onError: (message: string | null) => void
  galleryError?: string
  register: (key: string) => (el: HTMLDivElement | null) => void
}

async function upload(userId: string, prefix: string, file: File): Promise<string> {
  const supabase = createClient()
  const extension = file.name.split('.').pop()
  const path = `${userId}/${prefix}-${Date.now()}-${crypto.randomUUID()}.${extension}`
  const { error } = await supabase.storage.from('avatars').upload(path, file, { upsert: true })
  if (error) throw error
  return supabase.storage.from('avatars').getPublicUrl(path).data.publicUrl
}

/** Avatar and gallery uploads. Nothing is written to the profile until it is saved. */
export default function MediaFields({
  userId,
  avatarUrl,
  onAvatar,
  gallery,
  onGallery,
  onError,
  galleryError,
  register,
}: MediaFieldsProps) {
  const [uploading, setUploading] = useState(false)
  const [uploadingGallery, setUploadingGallery] = useState(false)

  async function handleAvatar(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setUploading(true)
    onError(null)
    try {
      onAvatar(await upload(userId, 'avatar', file))
    } catch (err: unknown) {
      onError(err instanceof Error ? err.message : 'Error uploading avatar')
    } finally {
      setUploading(false)
    }
  }

  async function handleGallery(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files || [])
    e.target.value = ''
    if (files.length === 0) return

    const slots = MAX_GALLERY_IMAGES - gallery.length
    if (slots <= 0) {
      onError(`Gallery is limited to ${MAX_GALLERY_IMAGES} photos. Remove one to add another.`)
      return
    }

    setUploadingGallery(true)
    onError(null)
    try {
      const urls: string[] = []
      for (const file of files.slice(0, slots)) urls.push(await upload(userId, 'gallery', file))
      onGallery((current) => [...current, ...urls].slice(0, MAX_GALLERY_IMAGES))
    } catch (err: unknown) {
      onError(err instanceof Error ? err.message : 'Error uploading gallery photo')
    } finally {
      setUploadingGallery(false)
    }
  }

  return (
    <>
      <div className="flex items-center gap-4 py-2 border-b border-line">
        {avatarUrl ? (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img
            src={avatarUrl}
            alt="Avatar"
            className="w-16 h-16 rounded-[var(--radius)] object-cover bg-surface border border-line"
          />
        ) : (
          <div className="w-16 h-16 rounded-[var(--radius)] bg-surface border border-line flex items-center justify-center t-meta">
            NO IMAGE
          </div>
        )}
        <div className="flex flex-col gap-1">
          <label className="t-meta text-fg cursor-pointer hover:underline">
            {uploading ? 'Uploading...' : 'Upload avatar'}
            <input type="file" accept="image/*" onChange={handleAvatar} disabled={uploading} className="hidden" />
          </label>
          <span className="t-meta">JPG or PNG (max 2MB)</span>
        </div>
      </div>

      <div ref={register('gallery')}>
        <Field label="Gallery" error={galleryError} helpText={`Up to ${MAX_GALLERY_IMAGES} photos.`}>
          <div className="flex flex-col gap-3">
            {gallery.length > 0 && (
              <div className="grid grid-cols-3 gap-2">
                {gallery.map((src) => (
                  <div key={src} className="relative aspect-square">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={src}
                      alt="Gallery photo"
                      className="w-full h-full object-cover rounded-[var(--radius)] bg-surface border border-line"
                    />
                    <button
                      type="button"
                      onClick={() => onGallery((current) => current.filter((g) => g !== src))}
                      aria-label="Remove gallery photo"
                      className="absolute top-1 right-1 w-6 h-6 flex items-center justify-center rounded-[var(--radius)] bg-bg border border-line text-fg hover:border-fg"
                    >
                      <X size={14} strokeWidth={2} />
                    </button>
                  </div>
                ))}
              </div>
            )}
            {gallery.length < MAX_GALLERY_IMAGES && (
              <label className="t-meta text-fg cursor-pointer hover:underline w-fit">
                {uploadingGallery ? 'Uploading...' : 'Add gallery photos'}
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={handleGallery}
                  disabled={uploadingGallery}
                  className="hidden"
                />
              </label>
            )}
          </div>
        </Field>
      </div>
    </>
  )
}
