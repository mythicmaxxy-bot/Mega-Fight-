import { Bot, InputFile } from 'grammy';
import { resolveMega, getDecryptedDownloadStream } from './api/mega/mega_core.js';

const token = process.env.BOT_TOKEN;
const publicBaseUrl = (process.env.PUBLIC_BASE_URL || '').replace(/\/$/, '');
const maxUploadMb = Number(process.env.MAX_TELEGRAM_UPLOAD_MB || 49);
const maxUploadBytes = maxUploadMb * 1024 * 1024;

if (!token) {
  throw new Error('BOT_TOKEN is missing. Add your Telegram bot token to the environment variables.');
}

const bot = new Bot(token);
const activeChats = new Set();

function makeDownloadUrl(file) {
  const params = new URLSearchParams();
  if (file.folder_id) params.set('f', file.folder_id);
  params.set('n', file.node_id);
  params.set('k', file.download_token);
  params.set('fn', file.name);
  return `${publicBaseUrl}/api/mega/download?${params.toString()}`;
}

function isMegaUrl(value) {
  try {
    const parsed = new URL(value);
    return ['mega.nz', 'www.mega.nz', 'mega.co.nz', 'www.mega.co.nz'].includes(parsed.hostname.toLowerCase());
  } catch {
    return false;
  }
}

bot.command('start', async (ctx) => {
  await ctx.reply(
    'வணக்கம்! MEGA Downloader Bot-க்கு வரவேற்கிறோம்.\n\nMEGA.nz file அல்லது folder link-ஐ இங்கே அனுப்புங்கள்.\n\n/help - உதவி'
  );
});

bot.command('help', async (ctx) => {
  await ctx.reply(
    'MEGA link-ஐ அனுப்பினால் file விவரங்களைப் பெற்று download செய்யலாம்.\n\n' +
    `Telegram-க்கு நேரடியாக அனுப்பும் அதிகபட்ச அளவு: சுமார் ${maxUploadMb} MB (இந்த bot அமைப்பின் வரம்பு).\n` +
    'இதற்கு மேல் உள்ள files-க்கு server download link வழங்கப்படும்.'
  );
});

bot.on('message:text', async (ctx) => {
  const text = ctx.message.text.trim();
  const candidate = text.match(/https?:\/\/[^\s]+/i)?.[0];
  if (!candidate || !isMegaUrl(candidate)) {
    await ctx.reply('சரியான MEGA.nz file அல்லது folder link-ஐ அனுப்புங்கள்.');
    return;
  }

  const chatId = ctx.chat.id;
  if (activeChats.has(chatId)) {
    await ctx.reply('உங்களுடைய முந்தைய link இன்னும் process ஆகிக்கொண்டிருக்கிறது. அது முடிந்ததும் அடுத்த link அனுப்புங்கள்.');
    return;
  }

  activeChats.add(chatId);
  let status;

  try {
    status = await ctx.reply('⏳ MEGA link சரிபார்க்கப்படுகிறது...');
    const result = await resolveMega(candidate);
    if (!result.files?.length) {
      await ctx.api.editMessageText(chatId, status.message_id, 'இந்த link-ல் download செய்யக்கூடிய file கிடைக்கவில்லை.');
      return;
    }

    const totalSize = result.files.reduce((sum, file) => sum + Number(file.size || 0), 0);
    await ctx.api.editMessageText(
      chatId,
      status.message_id,
      `✅ ${result.name || 'MEGA files'}\n📁 Files: ${result.files.length}\n💾 Total size: ${(totalSize / 1024 / 1024).toFixed(2)} MB\n\nDownload தொடங்குகிறது...`
    );

    for (const file of result.files) {
      const size = Number(file.size || 0);
      const sizeLabel = `${(size / 1024 / 1024).toFixed(2)} MB`;

      if (size > maxUploadBytes) {
        if (publicBaseUrl) {
          await ctx.reply(
            `📄 ${file.name}\n💾 ${sizeLabel}\nஇந்த file Telegram upload வரம்பை விடப் பெரியது. கீழே உள்ள link மூலம் download செய்யலாம்:\n${makeDownloadUrl(file)}`,
            { link_preview_options: { is_disabled: true } }
          );
        } else {
          await ctx.reply(`📄 ${file.name}\n💾 ${sizeLabel}\nஇந்த file Telegram upload வரம்பை விடப் பெரியது. Admin PUBLIC_BASE_URL அமைக்க வேண்டும்.`);
        }
        continue;
      }

      try {
        const { stream } = await getDecryptedDownloadStream({
          folderId: file.folder_id || null,
          nodeId: file.node_id,
          token: file.download_token
        });
        await ctx.replyWithDocument(new InputFile(stream, file.name), {
          caption: `📄 ${file.name}\n💾 ${sizeLabel}`
        });
      } catch (error) {
        if (publicBaseUrl) {
          await ctx.reply(`⚠️ ${file.name} Telegram-க்கு அனுப்ப முடியவில்லை. இந்த link-ஐ முயற்சிக்கவும்:\n${makeDownloadUrl(file)}\n\nகாரணம்: ${error.message}`);
        } else {
          await ctx.reply(`❌ ${file.name} download தோல்வியடைந்தது: ${error.message}`);
        }
      }
    }

    await ctx.reply('✅ Processing முடிந்தது.');
  } catch (error) {
    console.error('MEGA processing error:', error);
    await ctx.reply(`❌ இந்த MEGA link-ஐ process செய்ய முடியவில்லை.\n${error.message || 'Unknown error'}`);
  } finally {
    activeChats.delete(chatId);
  }
});

bot.catch((error) => {
  console.error('Telegram bot error:', error);
});

export async function startBot() {
  await bot.start({ onStart: (info) => console.log(`Telegram bot @${info.username} started`) });
}

export async function stopBot() {
  await bot.stop();
}
