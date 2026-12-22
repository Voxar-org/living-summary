// Starts the browser the tests use: the one named in BROWSER, or the first of these that is installed.
import fs from 'node:fs'
import puppeteer from 'puppeteer-core'
const known = ['/Applications/Brave Browser.app/Contents/MacOS/Brave Browser', '/Applications/Chromium.app/Contents/MacOS/Chromium', '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge', '/usr/bin/chromium', '/usr/bin/brave-browser']
export const openBrowser = () => {
  const executablePath = process.env.BROWSER || known.find(f => fs.existsSync(f))
  if (!executablePath) throw new Error('No browser found. Set BROWSER to the path of one made from Chromium.')
  return puppeteer.launch({ executablePath, headless: true, args: ['--no-first-run'] })
}
