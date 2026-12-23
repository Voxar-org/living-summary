// A comment and its answer on a picture, before the page took comments.
export const was = 'cfd6479', size = [760, 700], height = 530
export default async ({ p, show, wait }) => { await show('shows the photo, not'); const pin = await p.$('.pin'); if (pin) { await pin.hover(); await wait(1000) } }
