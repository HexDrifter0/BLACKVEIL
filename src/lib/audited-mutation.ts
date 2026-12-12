export type AuditPhase = 'requested' | 'completed' | 'failed'

export type AuditWriteResult = { error: unknown | null }

export type AuditedMutationResult<T> = {
  value: T
  completionAudited: boolean
}

/**
 * Requires a durable request event before mutating cloud state.
 * A completion-event failure is reported without hiding a successful mutation;
 * the earlier request event remains as evidence of the attempted operation.
 */
export async function runAuditedMutation<T>(options: {
  writeAudit: (phase: AuditPhase) => Promise<AuditWriteResult>
  mutate: () => Promise<T>
}): Promise<AuditedMutationResult<T>> {
  const tryWrite = async (phase: AuditPhase): Promise<boolean> => {
    try {
      const result = await options.writeAudit(phase)
      return result !== null
        && typeof result === 'object'
        && 'error' in result
        && result.error === null
    } catch {
      return false
    }
  }

  if (!await tryWrite('requested')) {
    throw new Error('audit_start_failed')
  }

  let value: T
  try {
    value = await options.mutate()
  } catch (error) {
    await tryWrite('failed')
    throw error
  }

  return {
    value,
    completionAudited: await tryWrite('completed'),
  }
}
