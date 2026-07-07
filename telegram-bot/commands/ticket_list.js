import pb from '../config/pb.js';
import { formatLocalTime, escapeMarkdown } from '../utils/helper.js';

export default async (ctx) => {
    if (!ctx.from) return;

    const telegramId = ctx.from.id.toString();

    // Verify if the sender is an admin
    let adminRecord;
    try {
        adminRecord = await pb.collection('admins').getFirstListItem(`telegram_id="${telegramId}"`);
    } catch (e) {
        return ctx.reply('❌ This command can only be executed by registered admins.');
    }

    // Check the category fields managed by this admin
    let adminFieldIds = adminRecord.field || [];
    if (!Array.isArray(adminFieldIds)) {
        adminFieldIds = [adminFieldIds];
    }
    if (adminFieldIds.length === 0 || (adminFieldIds.length === 1 && !adminFieldIds[0])) {
        return ctx.reply('ℹ️ You are not registered to any category. Contact a superuser.');
    }

    try {
        // Build filter query to search for pending tickets matching the admin's category fields
        const fieldFilters = adminFieldIds.map(id => `field = "${id}"`).join(' || ');
        const filter = `status = "pending" && (${fieldFilters})`;

        // Fetch the matching tickets
        const tickets = await pb.collection('tickets').getFullList({
            filter: filter,
            expand: 'field'
        });

        if (tickets.length === 0) {
            return ctx.reply('ℹ️ There are no active pending tickets in your category at this time.');
        }

        // Format and send the ticket list
        let responseMsg = `📋 **PENDING ISSUES TICKET LIST**\n`;
        responseMsg += `Here is the list of active issues managed by you:\n\n`;

        for (let i = 0; i < tickets.length; i++) {
            const ticket = tickets[i];
            const category = ticket.expand && ticket.expand.field ? ticket.expand.field.name : 'General';
            responseMsg += `${i + 1}. 🎟️ **\`${ticket.ticket_code}\`** [${escapeMarkdown(category)}]\n`;
            responseMsg += `   👤 Reporter: @${escapeMarkdown(ticket.username)}\n`;
            responseMsg += `   📅 Reported Time: ${formatLocalTime(ticket.created)}\n`;
            responseMsg += `   📝 Details: ${escapeMarkdown(ticket.messages)}\n\n`;
        }

        responseMsg += `Use command \`/ticketdone [ticket_code]\` or \`/td [ticket_code]\` to resolve the ticket.`;

        ctx.reply(responseMsg, { parse_mode: 'Markdown' });
    } catch (error) {
        console.error('Error fetching ticket list for admin:', error);
        ctx.reply('❌ Failed to load the ticket list.');
    }
};
