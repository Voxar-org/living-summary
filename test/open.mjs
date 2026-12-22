// Starts the browser the tests use: the one named in BROWSER, or the first of these that is installed.
import { findBrowser } from '../src/browser.mjs'
import puppeteer from 'puppeteer-core'
export const openBrowser = () => {
  return puppeteer.launch({ executablePath: findBrowser(), headless: true, args: ['--no-first-run'] })
}
// A glide is over: until then the browser's own picture of the page lies over it, and takes every press.
export const glided = async p => { await new Promise(r => setTimeout(r, 200)); await p.waitForFunction(() => !document.getAnimations().some(a => a.effect?.pseudoElement?.startsWith('::view-transition'))); await new Promise(r => setTimeout(r, 50)) }
