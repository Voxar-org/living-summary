// Starts the browser the tests use: the one named in BROWSER, or the first of these that is installed.
import { findBrowser } from '../src/browser.mjs'
import puppeteer from 'puppeteer-core'
export const openBrowser = () => {
  return puppeteer.launch({ executablePath: findBrowser(), headless: true, args: ['--no-first-run'] })
}
