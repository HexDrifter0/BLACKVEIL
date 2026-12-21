import { useEffect, useState } from 'react'
import { checkCloudSync, type WorkspaceHealth } from './workspace-health'

export function useWorkspaceHealth(url?: string, key?: string): WorkspaceHealth {
  const [health, setHealth] = useState<WorkspaceHealth>('checking')

  useEffect(() => {
    let active = true
    setHealth('checking')
    void checkCloudSync(url, key).then((result) => {
      if (active) setHealth(result)
    })
    return () => {
      active = false
    }
  }, [url, key])

  return health
}
