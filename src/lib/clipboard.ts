/** Clipboard write with a selection-based fallback for browsers that deny the async API. */
export async function writeClipboard(value: string): Promise<void> {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(value)
      return
    } catch {
      // Some browsers expose the Clipboard API but deny writes in this context.
    }
  }
  const textarea = document.createElement('textarea')
  textarea.value = value
  textarea.setAttribute('readonly', '')
  textarea.style.position = 'fixed'
  textarea.style.opacity = '0'
  document.body.appendChild(textarea)
  try {
    textarea.select()
    if (typeof document.execCommand !== 'function' || !document.execCommand('copy')) throw new Error('Copy failed')
  } finally {
    textarea.remove()
  }
}
