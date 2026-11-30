import { useMemo } from 'react'
import { useApp } from '../../app/AppProvider'
import { getEntries } from '../../lib/api/entries'

export function useCatalog() {
  const {data} = useApp()
  return useMemo(()=>[...data.catalog,...getEntries(data,'exercise').map(e=>e.value)].filter(e=>!e.archived),[data.catalog,data.entries])
}
