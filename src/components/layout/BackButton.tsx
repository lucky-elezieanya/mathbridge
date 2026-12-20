'use client'

import { useRouter } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'

export default function BackButton() {
  const router = useRouter()

  return (
    <button
      type="button"
      onClick={() => router.back()}
      className="mb-3 inline-flex items-center gap-2 text-sm text-slate-500 hover:text-blue-600"
    >
      <ArrowLeft size={16} />
      Go Back
    </button>
  )
}