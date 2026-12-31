import { loadMessages } from "./messages";

/** Loads the messages before each test file, as main.tsx does before the app. */
await loadMessages();
