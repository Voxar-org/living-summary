// A small made-up task that uses every drawing's own example.
import { attachments } from '../skills/living-summary/src/attachments/index.mjs'
export const task = {
  id: 'bikes', title: 'Riders can return a bike without a station',
  details: { Asked: 'Let riders end a ride anywhere.', 'Not checked': 'Real locks.' },
  turns: [{ id: 'return', name: 'Return' }, { id: 'photo', name: 'Photo' }, { id: 'phone', name: 'On a phone' }],
  seen: 'photo',
  parts: [
    { kind: 'new', title: 'A ride ends anywhere', text: 'With a photo.', turns: ['return'], attachments: [attachments.flow.example] },
    { kind: 'changed', title: 'The bill', turns: ['return', 'phone'], attachments: [attachments.pair.example] },
    { kind: 'changed', title: 'Calls', turns: ['photo'], attachments: [attachments.lanes.example] },
    { kind: 'now', title: 'What works where', turns: ['return', 'phone'], attachments: [
      { type: 'table', cols: ['Web', 'Phone'], rows: [{ name: 'Return', cells: ['yes', { v: 'yes', turns: ['phone'] }] }, { name: 'Pay', cells: ['no', '-'] }] }] },
    { kind: 'changed', title: 'Data', turns: ['photo'], attachments: [attachments.relations.example] },
  ],
  issues: [
    { id: 'old-locks', title: 'Two old locks never answer', text: 'Their riders still need a station.', turns: ['photo'] },
    { id: 'large-photo', title: 'A large photo takes a minute', turns: ['photo'] },
    { id: 'billed-twice', title: 'A ride could be billed twice', turns: ['return'], fixed: 'photo' },
  ],
}
