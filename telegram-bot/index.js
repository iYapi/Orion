import { Telegraf } from 'telegraf';
import cron from 'node-cron';
import pb from './config/pb.js';
import startCommand from './commands/start.js';
import pesantiketCommand from './commands/create_ticket.js';
import checktiketCommand from './commands/check_ticket.js';
import ticketdoneCommand from './commands/ticket_done.js';
import ticketlistCommand from './commands/ticket_list.js';
import cancelticketCommand from './commands/cancel_ticket.js';
import addnoteCommand from './commands/add_note.js';
import { sendPendingTickets } from './utils/scheduler.js';
import { cleanupOldResolvedTicketFiles } from './utils/cleanup.js';

if (!process.env.TELEGRAM_BOT_TOKEN) {
    console.error("Error: TELEGRAM_BOT_TOKEN belum diset di .env");
    process.exit(1);
}

const bot = new Telegraf(process.env.TELEGRAM_BOT_TOKEN);

// Middleware untuk registrasi otomatis user baru ke PocketBase
bot.use(async (ctx, next) => {
    if (ctx.from) {
        const telegramId = ctx.from.id.toString();
        const username = ctx.from.username || 'No_Username';
        
        try {
            // Cek apakah user sudah terdaftar di koleksi 'users'
            await pb.collection('users').getFirstListItem(`telegram_id="${telegramId}"`);
        } catch (e) {
            // Jika belum terdaftar, daftarkan user baru
            try {
                const dummyPassword = Math.random().toString(36).substring(2, 10) + "A1!";
                const userData = {
                    "telegram_id": telegramId,
                    "username": `tg_${telegramId}`,
                    "email": `${telegramId}@telegram.bot`,
                    "name": username,
                    "password": dummyPassword,
                    "passwordConfirm": dummyPassword,
                };
                await pb.collection('users').create(userData);
                console.log(`[Auth] User ${telegramId} (${username}) berhasil diregistrasi.`);
            } catch (err) {
                console.error(`[Auth] Gagal meregistrasi user ${telegramId}:`, err);
            }
        }
    }
    return next();
});

// Daftarkan Command
bot.start(startCommand);
bot.command(['createticket', 'ct'], pesantiketCommand);
bot.command(['checkticket', 'ck'], checktiketCommand);
bot.command(['ticketdone', 'td'], ticketdoneCommand);
bot.command(['ticketlist', 'tl'], ticketlistCommand);
bot.command(['cancelticket', 'cc'], cancelticketCommand);
bot.command(['addnote', 'an'], addnoteCommand);

// Tangani input foto dengan caption /ct atau /createticket
bot.on('photo', async (ctx, next) => {
    const caption = ctx.message.caption || '';
    if (caption.startsWith('/createticket') || caption.startsWith('/ct')) {
        return pesantiketCommand(ctx);
    }
    return next();
});

// Penjadwalan: Kirim laporan tiket pending ke admin
// Setiap jam 09:00 s.d. 17:00 WIB, hari Senin sampai Jumat
cron.schedule('0 9-17 * * 1-5', () => {
    sendPendingTickets(bot);
}, {
    scheduled: true,
    timezone: "Asia/Jakarta"
});

// Penjadwalan: Hapus file tiket selesai/batal yang berumur > 30 hari
// Dijalankan setiap hari jam 00:00 WIB
cron.schedule('0 0 * * *', () => {
    cleanupOldResolvedTicketFiles();
}, {
    scheduled: true,
    timezone: "Asia/Jakarta"
});

bot.catch((err, ctx) => {
    console.error(`Ooops, encountered an error for ${ctx.updateType}`, err);
});

bot.launch().then(() => console.log('🚀 Bot Telegram Ticketing (JavaScript) Siap Jalan!'));

// Enable graceful stop
process.once('SIGINT', () => bot.stop('SIGINT'));
process.once('SIGTERM', () => bot.stop('SIGTERM'));
