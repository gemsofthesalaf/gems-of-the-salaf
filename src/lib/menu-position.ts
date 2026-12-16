/**
 * Should a dropdown open upward? True when there is not enough room below the button
 * (allowing for the phone tab bar) and more room above it.
 */
export function opensUpward(button: HTMLElement, needed = 230): boolean {
  const rect = button.getBoundingClientRect()
  const tabBar = document.querySelector('.tab-bar')
  const reserved = tabBar && getComputedStyle(tabBar).display !== 'none' ? tabBar.getBoundingClientRect().height : 0
  const below = window.innerHeight - reserved - rect.bottom
  return below < needed && rect.top > below
}
