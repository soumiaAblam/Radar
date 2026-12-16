import { createContext } from 'react'

export const DisplayContext = createContext({
  compact: false,
  toggleCompact: () => {},
  openSettings: () => {},
})
