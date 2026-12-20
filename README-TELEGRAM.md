# MEGA Telegram Downloader Bot

This is a Telegram bot integration for the existing MEGA link resolver. It supports MEGA file and folder links, displays file details, uploads files up to the configured Telegram upload threshold, and sends server download links for larger files.

## Requirements
- Node.js 20 or newer
- A Telegram bot token from `@BotFather`
- A public host that can run a persistent Node.js process (VPS recommended)

## Environment variables
- `BOT_TOKEN` (required): Telegram bot token
- `PUBLIC_BASE_URL` (required for large-file links): public HTTPS URL of this service, without a trailing slash
- `MAX_TELEGRAM_UPLOAD_MB` (optional, default `49`): direct-to-Telegram upload threshold

## Run locally

```bash
npm install
cp .env.example .env
# Edit .env and set BOT_TOKEN and PUBLIC_BASE_URL
npm start
```

The service starts the Telegram bot and HTTP server together. The HTTP server listens on `PORT` (default 3000).

## Deploy on a VPS
1. Install Node.js 20+.
2. Upload/extract this project on the VPS.
3. Run `npm install`.
4. Set `BOT_TOKEN`, `PUBLIC_BASE_URL`, and optionally `MAX_TELEGRAM_UPLOAD_MB` in the hosting environment.
5. Run `npm start` with a process manager such as systemd or PM2.
6. Make the HTTP server available over HTTPS and set `PUBLIC_BASE_URL` to that public address.

## Important limitations
- Telegram's hosted Bot API has file-size limits. This bot uploads only files at or below `MAX_TELEGRAM_UPLOAD_MB`; larger files are provided as links through this server.
- The server must remain online for large-file links to work.
- This project does not currently create ZIP archives for folders; folder contents are processed one file at a time.
- Use this only for MEGA files you own or are authorized to download.
