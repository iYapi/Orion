import pb from '../config/pb.js';
import { escapeMarkdown } from '../utils/helper.js';

export default async (ctx) => {
    if (!ctx.from || !ctx.message) return;

    const telegramId = ctx.from.id.toString();

    // Parse the ticket code and note text
    const messageText = ctx.message.text || '';
    const args = messageText.split(/\s+/);
    const ticketCode = args[1];
    
    if (!ticketCode || args.length < 3) {
        return ctx.reply('⚠️ Invalid format. Please use: `/addnote TICKET-CODE NOTE-CONTENT` or `/an TICKET-CODE NOTE-CONTENT`', { parse_mode: 'Markdown' });
    }

    let noteText = args.slice(2).join(' ').trim();
    // Clean surrounding quotes (e.g. "note content" or “note content”)
    noteText = noteText.replace(/^["'“‘](.*)["'”’]$/, '$1').trim();

    if (!noteText) {
        return ctx.reply('⚠️ Note content cannot be empty.');
    }

    try {
        // 1. Verify if the sender is an admin
        let adminRecord;
        try {
            adminRecord = await pb.collection('admins').getFirstListItem(`telegram_id="${telegramId}"`);
        } catch (e) {
            return ctx.reply('❌ This command can only be executed by registered admins.');
        }

        // 2. Fetch ticket by its code
        const ticket = await pb.collection('tickets').getFirstListItem(
            `ticket_code="${ticketCode.toUpperCase()}"`,
            { expand: 'field' }
        );

        // 3. Validate if admin is authorized for this ticket category
        let adminFieldIds = adminRecord.field || [];
        if (!Array.isArray(adminFieldIds)) {
            adminFieldIds = [adminFieldIds];
        }
        if (!ticket.field || !adminFieldIds.includes(ticket.field)) {
            return ctx.reply('❌ You do not have permission to add notes to this ticket (different category/department).');
        }

        // 4. Create the note record
        const data = {
            "ticket": ticket.id,
            "admin": adminRecord.id,
            "note": noteText
        };
        await pb.collection('ticket_notes').create(data);

        // 5. Notify reporter/client if telegram_id is available
        if (ticket.telegram_id) {
            try {
                const clientMsg = `📝 **New Note on Ticket \`${ticket.ticket_code}\`**\n\n` +
                                 `The admin has added a note to your ticket:\n` +
                                 `*"${escapeMarkdown(noteText)}"*`;
                await ctx.telegram.sendMessage(ticket.telegram_id, clientMsg, { parse_mode: 'Markdown' });
                console.log(`Successfully notified client ${ticket.telegram_id} with new note on ticket ${ticket.ticket_code}`);
            } catch (notifyErr) {
                console.error(`Failed to notify client ${ticket.telegram_id}:`, notifyErr);
            }
        }

        ctx.reply(`✅ Note added successfully to ticket *${ticketCode.toUpperCase()}* and reporter has been notified.`, { parse_mode: 'Markdown' });
    } catch (error) {
        console.error('Error adding note to ticket:', error);
        ctx.reply('❌ Ticket not found or failed to add note.');
    }
};
