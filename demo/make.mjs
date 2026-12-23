// Makes a summary about the made-up bike app, with the command as an agent does, to show the tool with and to try it on: node demo/make.mjs <home>
import { demo } from './kit.mjs'

await demo('make.mjs', 'bikes-without-a-station', ({ run, example, file, shot, live }) => {
  run(['start', 'Bikes without a station', '--turn', 'End anywhere', '--asked', 'Let riders end a ride anywhere in the city.', '--at', '2026-01-12T09:00:00Z'])
  run(['add'], [
    { id: 'end', kind: 'new', title: 'A ride ends anywhere in the city', text: 'The rider takes a photo of the bike instead of finding a station.', attachments: [{ type: 'flow', steps: [{ cap: 'End the ride', img: shot('now', 'ride'), tap: [50, 93] }, { cap: 'Take a photo', img: shot('now', 'end'), tap: [50, 93], change: 'new' }, { cap: 'See the bill', img: shot('now', 'bill'), tap: [50, 93] }, { cap: 'Done', img: shot('now', 'thanks') }] }, { ...live('ride'), what: 'Station replaced by a photo', page: 'in the whole app' }] },
    { id: 'bill', kind: 'changed', title: 'The bill shows the photo, not a station', attachments: [{ type: 'pair', what: 'Station replaced by the photo', page: 'on the bill', before: shot('before', 'bill'), now: shot('now', 'bill') }] },
    { id: 'rule', kind: 'changed', title: 'Outside the city a ride ends for a fee', attachments: [example('decision')] },
    { id: 'tested', kind: 'tested', title: 'Where it was tried', attachments: [example('table')] }])
  run(['no-issues'])
  run(['turn', 'Photo is sent', '--at', '2026-01-12T11:30:00Z'])
  run(['add'], [
    { id: 'calls', kind: 'changed', title: 'The server gets the photo and the place', attachments: [example('lanes')] },
    { id: 'data', kind: 'changed', title: 'A ride has a place instead of a station', attachments: [example('relations')] },
    { id: 'cost', kind: 'changed', title: 'One call less, and photos to keep', attachments: [example('cost')] }])
  run(['issue', 'The price is cut off when it is long', '--text', 'Rides over 1,000 kr. The last letter is outside the row.', '--attach', file('price.json', example('picture'))])
  run(['turn', 'Slow network', '--at', '2026-01-13T08:15:00Z'])
  run(['add'], [{ id: 'wait', kind: 'now', title: 'The lock closes before the photo is sent', attachments: [example('timeline')] }])
  run(['question', 'How long do we keep the photos?', '--text', 'They show where a bike was left, if somebody complains. After a month few do. I would remove them after 90 days: that is 54 GB at most, and it grows for ever if they stay.', '--attach', file('storage.json', { type: 'cost', items: [{ what: 'Photos kept after a year', unit: 'GB', before: 216, now: 54, how: 'estimated', from: '18 GB each month' }] })])
  run(['no-issues'])
})
