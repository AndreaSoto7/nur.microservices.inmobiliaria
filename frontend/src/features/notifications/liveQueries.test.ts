import { describe, expect, it } from 'vitest'
import { queriesToRefresh } from './liveQueries'

describe('lists refreshed by a live notification', () => {
  it('a visit request refreshes the agent visit requests and leads', () => {
    expect(queriesToRefresh('VISIT_REQUESTED')).toEqual([
      ['notifications'],
      ['agent-visits'],
      ['agent-leads'],
    ])
  })

  it('a scheduled visit refreshes the client visits', () => {
    expect(queriesToRefresh('VISIT_SCHEDULED')).toEqual([['notifications'], ['my-visits']])
  })

  it('an unknown type only refreshes the notifications', () => {
    expect(queriesToRefresh('ALGO_NUEVO')).toEqual([['notifications']])
    expect(queriesToRefresh(undefined)).toEqual([['notifications']])
  })
})
