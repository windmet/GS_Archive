import { computed, ref } from 'vue'

const DEV_MODE_STORAGE_KEY = 'sidem:developer-mode'
const DEV_UNLOCK_STORAGE_KEY = 'sidem:developer-unlocked'
const URL_TRIGGER_KEYS = ['dev', 'maintainer', 'runtimeDebug']

function readStorageFlag(key) {
  try {
    return globalThis.localStorage?.getItem(key) === '1'
  } catch {
    return false
  }
}

function writeStorageFlag(key, enabled) {
  try {
    if (!globalThis.localStorage) return
    if (enabled) globalThis.localStorage.setItem(key, '1')
    else globalThis.localStorage.removeItem(key)
  } catch {
    // storage may be unavailable
  }
}

export function hasDeveloperUrlTrigger(search = globalThis.location?.search || '') {
  if (!search) return false
  const params = new URLSearchParams(search)
  return URL_TRIGGER_KEYS.some((key) => params.get(key) === '1')
}

function stripDeveloperUrlTriggers() {
  if (typeof window === 'undefined' || typeof window.history?.replaceState !== 'function') return
  try {
    const url = new URL(window.location.href)
    let changed = false
    for (const key of URL_TRIGGER_KEYS) {
      if (url.searchParams.has(key)) {
        url.searchParams.delete(key)
        changed = true
      }
    }
    if (changed) {
      window.history.replaceState(window.history.state, '', url.toString())
    }
  } catch {
    // ignore invalid URLs in non-browser environments
  }
}

const devModeEnabled = ref(false)
const devModeUnlocked = ref(false)

if (typeof window !== 'undefined') {
  try {
    globalThis.localStorage?.removeItem('sidem-maintainer')
  } catch {
    // storage may be unavailable
  }
  const triggered = hasDeveloperUrlTrigger(window.location?.search || '')
  const storedEnabled = readStorageFlag(DEV_MODE_STORAGE_KEY)
  const storedUnlocked = readStorageFlag(DEV_UNLOCK_STORAGE_KEY)
  devModeEnabled.value = Boolean(triggered || storedEnabled)
  devModeUnlocked.value = Boolean(triggered || storedEnabled || storedUnlocked)
  if (triggered) {
    writeStorageFlag(DEV_MODE_STORAGE_KEY, true)
    writeStorageFlag(DEV_UNLOCK_STORAGE_KEY, true)
    stripDeveloperUrlTriggers()
  }
}

export function isLocalDevHost(hostname = globalThis.location?.hostname || '') {
  if (import.meta?.env?.DEV) return true
  return hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '[::1]'
}

export function isMaintainerMode(search) {
  if (search !== undefined) {
    return hasDeveloperUrlTrigger(search)
  }
  return devModeEnabled.value || hasDeveloperUrlTrigger(globalThis.location?.search || '')
}

export function isDeveloperModeUnlocked(search) {
  if (search !== undefined) {
    return isLocalDevHost() || hasDeveloperUrlTrigger(search) || devModeUnlocked.value || devModeEnabled.value
  }
  return (
    isLocalDevHost() ||
    devModeUnlocked.value ||
    devModeEnabled.value ||
    hasDeveloperUrlTrigger(globalThis.location?.search || '')
  )
}

export function setDeveloperMode(enabled) {
  const next = Boolean(enabled)
  devModeEnabled.value = next
  writeStorageFlag(DEV_MODE_STORAGE_KEY, next)
  if (next) {
    devModeUnlocked.value = true
    writeStorageFlag(DEV_UNLOCK_STORAGE_KEY, true)
  }
  stripDeveloperUrlTriggers()
  return next
}

export function unlockDeveloperMode() {
  devModeUnlocked.value = true
  writeStorageFlag(DEV_UNLOCK_STORAGE_KEY, true)
  return true
}

export function useDeveloperMode() {
  return computed(() => isMaintainerMode())
}

export function useDeveloperSettingVisible() {
  return computed(() => isDeveloperModeUnlocked())
}
