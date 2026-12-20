// Starts the HTTP download server and Telegram long-polling bot in one service.
import './server.js';
import { startBot, stopBot } from './bot.js';

let shuttingDown = false;

async function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`Received ${signal}; shutting down...`);
  try {
    await stopBot();
  } catch (error) {
    console.error('Error while stopping Telegram bot:', error);
  }
  process.exit(0);
}

// Register signal handlers BEFORE awaiting bot.start(), because grammY's
// long-polling promise only resolves after the bot has been stopped.
process.once('SIGINT', () => void shutdown('SIGINT'));
process.once('SIGTERM', () => void shutdown('SIGTERM'));

try {
  await startBot();
} catch (error) {
  console.error('Failed to start Telegram bot:', error);
  process.exitCode = 1;
}
