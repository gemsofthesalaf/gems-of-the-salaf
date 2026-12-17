'use client'

import { AlertTriangle, RotateCcw } from 'lucide-react'

export default function ErrorPage({ retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return (
    <div className="page-shell status-page" role="alert">
      <AlertTriangle aria-hidden="true" />
      <h1>This page did not load.</h1>
      <p>Please try again. If it keeps happening, come back in a few minutes.</p>
      <button type="button" className="btn btn-primary" onClick={retry} data-tip="Load the page again"><RotateCcw aria-hidden="true" /> Try again</button>
    </div>
  )
}
