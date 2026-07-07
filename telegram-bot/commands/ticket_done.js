import pb from '../config/pb.js';
import { escapeMarkdown } from '../utils/helper.js';

export default async (ctx) => {
    if (!ctx.from || !ctx.message) return;

    const telegramId = ctx.from.id.toString();

    // Verify if the sender is an admin
    let adminRecord;
    try {
        adminRecord = await pb.collection('admins').getFirstListItem(`telegram_id="${telegramId}"`);
    } catch (e) {
        return ctx.reply('❌ This command can only be executed by registered admins.');
    }

    // Parse the ticket code parameter
    const messageText = ctx.message.text || '';
    const args = messageText.split(/\s+/);
    const ticketCode = args[1];

    if (!ticketCode) {
        return ctx.reply('⚠️ Invalid format. Please use: `/ticketdone TICKET-CODE` or `/td TICKET-CODE`', { parse_mode: 'Markdown' });
    }

    try {
        // Fetch ticket by its code
        const ticket = await pb.collection('tickets').getFirstListItem(
            `ticket_code="${ticketCode.toUpperCase()}"`,
            { expand: 'field' }
        );

        // Validate if admin is authorized for this ticket category
        let adminFieldIds = adminRecord.field || [];
        if (!Array.isArray(adminFieldIds)) {
            adminFieldIds = [adminFieldIds];
        }
        if (!ticket.field || !adminFieldIds.includes(ticket.field)) {
            return ctx.reply('❌ You do not have permission to resolve this ticket (different category/department).');
        }

        if (ticket.status === 'done') {
            return ctx.reply(`ℹ️ Ticket *${ticketCode.toUpperCase()}* has already been resolved.`, { parse_mode: 'Markdown' });
        }

        // Update ticket status to done
        await pb.collection('tickets').update(ticket.id, {
            status: 'done'
        });

        // Notify reporter/client if telegram_id is available
        if (ticket.telegram_id) {
            try {
                const clientMsg = `🎉 **Good News!**\n\nYour issue ticket with code \`${ticket.ticket_code}\` (${escapeMarkdown(ticket.messages)}) has been marked as **RESOLVED** by the admin. Thank you for your report!`;
                await ctx.telegram.sendMessage(ticket.telegram_id, clientMsg, { parse_mode: 'Markdown' });
                console.log(`Successfully notified client ${ticket.telegram_id} that ticket ${ticket.ticket_code} is done`);
            } catch (notifyErr) {
                console.error(`Failed to notify client ${ticket.telegram_id}:`, notifyErr);
            }
        }

        ctx.reply(`✅ Ticket *${ticketCode.toUpperCase()}* resolved successfully and reporter has been notified.`, { parse_mode: 'Markdown' });
    } catch (error) {
        console.error('Error completing ticket:', error);
        ctx.reply('❌ Ticket not found or failed to update the ticket status.');
    }
};
