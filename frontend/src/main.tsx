import { language, loadMessages } from './i18n'

/** Loads the messages, then imports and starts the app. */
async function start() {
  document.documentElement.lang = language
  try {
    await loadMessages()
  } catch (error) {
    console.error('The messages did not load', error)
  }
  const { bootstrap } = await import('./bootstrap')
  await bootstrap()
}

void start()
