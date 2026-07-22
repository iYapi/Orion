import pb from '../config/pb.js';
import { escapeMarkdown } from '../utils/helper.js';

export default async (ctx) => {
    if (!ctx.from || !ctx.message) return;

    const telegramId = ctx.from.id.toString();
    const username = ctx.from.username || 'No_Username';

    // Parse the ticket code parameter
    const messageText = ctx.message.text || '';
    const args = messageText.split(/\s+/);
    const ticketCode = args[1];

    if (!ticketCode) {
        return ctx.reply('⚠️ Invalid format. Please use: `/cancelticket TICKET-CODE` or `/cc TICKET-CODE`', { parse_mode: 'Markdown' });
    }

    try {
        // Fetch ticket by its code
        const ticket = await pb.collection('tickets').getFirstListItem(
            `ticket_code="${ticketCode.toUpperCase()}"`,
            { expand: 'field' }
        );

        if (ticket.status === 'cancelled') {
            return ctx.reply(`ℹ️ Ticket *${ticketCode.toUpperCase()}* has already been cancelled.`, { parse_mode: 'Markdown' });
        }

        if (ticket.status === 'done') {
            return ctx.reply(`❌ Resolved tickets cannot be cancelled.`, { parse_mode: 'Markdown' });
        }

        // Determine authorization
        const isReporter = (ticket.telegram_id === telegramId);
        let isAdmin = false;
        let adminRecord;

        try {
            adminRecord = await pb.collection('admins').getFirstListItem(`telegram_id="${telegramId}"`);
            let adminFieldIds = adminRecord.field || [];
            if (!Array.isArray(adminFieldIds)) {
                adminFieldIds = [adminFieldIds];
            }
            if (ticket.field && adminFieldIds.includes(ticket.field)) {
                isAdmin = true;
            }
        } catch (e) {
            // Not an admin or query failed (non-admin user)
        }

        if (!isReporter && !isAdmin) {
            return ctx.reply('❌ You do not have permission to cancel this ticket.');
        }

        // Update ticket status to cancelled
        await pb.collection('tickets').update(ticket.id, {
            status: 'cancelled'
        });

        // Notifications
        if (isAdmin && !isReporter) {
            // Cancelled by Admin: notify the reporter if telegram_id is available
            if (ticket.telegram_id) {
                try {
                    const clientMsg = `⚠️ **Ticket Cancelled**\n\nYour issue ticket with code \`${ticket.ticket_code}\` (${escapeMarkdown(ticket.messages)}) has been **CANCELLED** by the admin.`;
                    await ctx.telegram.sendMessage(ticket.telegram_id, clientMsg, { parse_mode: 'Markdown' });
                    console.log(`Successfully notified client ${ticket.telegram_id} that ticket ${ticket.ticket_code} is cancelled by admin`);
                } catch (notifyErr) {
                    console.error(`Failed to notify client ${ticket.telegram_id}:`, notifyErr);
                }
            }
        } else if (isReporter) {
            // Cancelled by Reporter: notify admins of that category
            let admins = [];
            try {
                const allAdmins = await pb.collection('admins').getFullList();
                admins = allAdmins.filter(admin => {
                    let adminFieldIds = admin.field || [];
                    if (!Array.isArray(adminFieldIds)) {
                        adminFieldIds = [adminFieldIds];
                    }
                    return adminFieldIds.includes(ticket.field);
                });
            } catch (e) {
                console.error('Error fetching admins for cancel notification:', e);
            }

            const adminMsg = `⚠️ **Ticket Cancelled by Reporter**\n\n` +
                             `🎟️ **Ticket Code**: \`${ticket.ticket_code}\`\n` +
                             `👤 **Reporter**: @${escapeMarkdown(username)} (ID: \`${telegramId}\`)\n` +
                             `📝 **Issue**: ${escapeMarkdown(ticket.messages)}`;

            for (const admin of admins) {
                if (admin.telegram_id) {
                    try {
                        await ctx.telegram.sendMessage(admin.telegram_id, adminMsg, { parse_mode: 'Markdown' });
                        console.log(`Successfully notified admin ${admin.telegram_id} that ticket ${ticket.ticket_code} was cancelled by reporter`);
                    } catch (sendErr) {
                        console.error(`Failed to send cancel notification to admin ${admin.telegram_id}:`, sendErr);
                    }
                }
            }
        }

        ctx.reply(`✅ Ticket *${ticketCode.toUpperCase()}* cancelled successfully.`, { parse_mode: 'Markdown' });
    } catch (error) {
        console.error('Error cancelling ticket:', error);
        ctx.reply('❌ Ticket not found or failed to update the ticket status.');
    }
};
