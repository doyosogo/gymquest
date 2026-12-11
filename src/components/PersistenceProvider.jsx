import { useEffect, useSyncExternalStore } from 'react'
import { PersistenceContext } from '../persistence/appContext.js'

export default function PersistenceProvider({ store, storage, children }) {
  const view = useSyncExternalStore(store.subscribe, store.getSnapshot)

  useEffect(() => {
    window.addEventListener('storage', handleStorage)
    void store.start()
    function handleStorage(event) {
      if (event.storageArea && event.storageArea !== storage) return
      store.onStorage(event.key)
    }
    return () => window.removeEventListener('storage', handleStorage)
  }, [store, storage])

  return <PersistenceContext.Provider value={{ view, store }}>{children}</PersistenceContext.Provider>
}
