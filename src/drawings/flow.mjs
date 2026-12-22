import { esc, by, src } from '../html.mjs'
import { screen } from '../screen.mjs'
const lock = { cap: 'Lock the bike', img: screen({ title: 'Lock the bike', button: 'Locked', lines: [['Bike', '4417'], ['Lock', 'Open']] }), tap: [69, 92.5] }
// One screen for each step, also when a step goes back. tap: where it is pressed, [x, y] in % of the screen.
export default {
  title: 'The way through the screens',
  when: ['Steps were added, removed or moved', 'What a press leads to has changed', 'Someone needs to know where in the app a change is'],
  example: { type: 'flow', size: [720, 1280], steps: [
    { cap: 'End the ride', img: screen({ title: 'Your ride', map: 1, button: 'End ride' }), tap: [69, 92.5] }, lock,
    { cap: 'Wrong photo, so back', img: screen({ title: 'Photo', lines: [['Photo', 'Blurry']], back: 1, button: 'Next' }), tap: [22, 92.5], change: 'new' },
    { ...lock, cap: 'Back at the lock' }, { cap: 'Done', img: screen({ title: 'Ride ended', lines: [['Price', '24 kr']], button: 'Close' }) }] },
  html: d => `<div class="draw flow"${by(d)}><ol class="steps" style="--n:${Math.min(d.steps.length, 5)}">${d.steps.map(s => `<li${s.change ? ' class="hot"' : ''}${by(s)}><button type="button" class="shot" data-cap="${esc(s.cap)}" aria-label="${esc(s.cap)}. Open the picture"><img src="${src(s.img)}" alt="" width="${d.size[0]}" height="${d.size[1]}" loading="lazy">${s.tap ? `<i class="tap" style="left:${s.tap[0]}%;top:${s.tap[1]}%"></i>` : ''}</button><p>${esc(s.cap)}${s.change ? `<br><em class="tag ${s.change === 'new' ? 'new' : 'mod'}">${s.change === 'new' ? 'New' : 'Changed'}</em>` : ''}</p></li>`).join('')}</ol></div>`,
  css: `
.steps{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(var(--n),1fr);gap:18px 22px;max-width:calc(var(--n)*190px)}
.steps li{position:relative}.steps li:not(:nth-child(5n),:last-child)::after{content:"";position:absolute;right:-14px;top:38%;width:9px;height:9px;border:solid var(--mute);border-width:3px 3px 0 0;rotate:45deg}
.steps p{margin:8px 0 0;font-size:14px;line-height:1.3;}.steps .tag{margin-left:0;margin-right:6px}.hot .shot{box-shadow:0 0 0 3px var(--new)}.hot p{font-weight:600;color:var(--new)}
.tap{position:absolute;width:34px;height:34px;margin:-17px 0 0 -17px;border-radius:50%;background:#ff1f6b26;border:3px solid #ff1f6b;box-shadow:0 0 0 2px #fff;pointer-events:none}
.tap::after{content:"";position:absolute;inset:-3px;border-radius:50%;border:3px solid #ff1f6b}
@media(prefers-reduced-motion:no-preference){.tap::after{animation:tap 2s ease-out infinite}}@keyframes tap{to{scale:1.9;opacity:0}}
@media(max-width:640px){.steps{display:flex;overflow-x:auto;scroll-snap-type:x proximity;max-width:none;margin:0 -14px;padding:4px 14px 10px}.steps li{flex:0 0 38%;scroll-snap-align:center}.steps li:not(:last-child)::after{display:block}}`,
}
