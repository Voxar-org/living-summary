import { esc, by } from '../html.mjs'
export default {
  title: 'Words, exactly as they were',
  when: ['The words themselves matter: what was asked, an error, what a customer wrote'],
  example: { type: 'quote', who: 'What was asked', text: 'I can never see what you did. Show me, so that I get it at once.\n\nMy memory is always full, so never make me look for anything.' },
  html: d => { if (!d.who || !d.text) throw new Error('A quote needs "who": who said it or where it stood, and "text": the words, unchanged')
    return `<figure class="draw quote"${by(d)}><figcaption>${esc(d.who)}</figcaption><blockquote class="card">${d.text.trim().split(/\n\s*\n/).map(p => `<p>${esc(p)}</p>`).join('')}</blockquote></figure>` },
  css: `
.quote figcaption{font-size:14px;font-weight:600;color:var(--mute);margin-bottom:8px}.quote blockquote{margin:0;padding:20px 24px;font-size:18px;line-height:1.5;white-space:pre-line}.quote p{width:fit-content;max-width:62ch}.quote p+p{margin-top:12px}`,
}
