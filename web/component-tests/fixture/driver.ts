import { nextTick } from 'vue'

export interface ComponentDriver {
  update(props: Record<string, unknown>): Promise<void>
  settle(index: number, outcome: 'resolve' | 'reject', value: unknown): Promise<void>
  unmount(): Promise<void>
}

declare global {
  interface Window {
    qaComponent: ComponentDriver
  }
}

// Only callback promises are controlled; Vue, DOM, Reka, focus and events are real.
export const requests: {
  resolve(value: unknown): void
  reject(error: unknown): void
}[] = []

export function pendingAction() {
  return new Promise<unknown>((resolve, reject) => requests.push({ resolve, reject }))
}

export async function settle(index: number, outcome: 'resolve' | 'reject', value: unknown) {
  const request = requests[index]
  if (!request) throw new Error(`No pending fixture callback at index ${index}`)
  request[outcome](outcome === 'reject' ? new Error(String(value)) : value)
  await nextTick()
}
