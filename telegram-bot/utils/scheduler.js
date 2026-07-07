import pb from '../config/pb.js';
import { formatLocalTime, escapeMarkdown } from './helper.js';

export async function sendPendingTickets(bot) {
    console.log('[Scheduler] Starting checking pending tickets for admin notification...');
    try {
        // Fetch all admins expanding their category fields
        const admins = await pb.collection('admins').getFullList({ expand: 'field' });
        if (admins.length === 0) {
            console.log('[Scheduler] No registered admins found.');
            return;
        }

        // Fetch all tickets with status 'pending' expanding category
        const pendingTickets = await pb.collection('tickets').getFullList({
            filter: 'status = "pending"',
            expand: 'field'
        });

        if (pendingTickets.length === 0) {
            console.log('[Scheduler] No pending tickets at this time.');
            return;
        }

        // Group tickets by category ID (field ID)
        const ticketsByField = {};
        for (const ticket of pendingTickets) {
            if (ticket.field) {
                if (!ticketsByField[ticket.field]) {
                    ticketsByField[ticket.field] = [];
                }
                ticketsByField[ticket.field].push(ticket);
            }
        }

        // Send notifications to each admin based on the category they manage
        for (const admin of admins) {
            if (!admin.telegram_id) continue;

            let adminFieldIds = admin.field || [];
            if (!Array.isArray(adminFieldIds)) {
                adminFieldIds = [adminFieldIds];
            }
            
            // Gather all pending tickets for categories managed by this admin
            const adminTickets = [];
            for (const fieldId of adminFieldIds) {
                if (ticketsByField[fieldId]) {
                    adminTickets.push(...ticketsByField[fieldId]);
                }
            }

            // If there are pending tickets for this admin, send the task list
            if (adminTickets.length > 0) {
                let message = `📋 **PENDING TICKETS TASK LIST**\n`;
                message += `Hello, @${escapeMarkdown(admin.username || 'Admin')}. Here is the list of active issues that haven't been resolved yet:\n\n`;

                for (let i = 0; i < adminTickets.length; i++) {
                    const ticket = adminTickets[i];
                    const category = ticket.expand && ticket.expand.field ? ticket.expand.field.name : 'General';
                    message += `${i + 1}. 🎟️ **\`${ticket.ticket_code}\`** [${escapeMarkdown(category)}]\n`;
                    message += `   👤 Reporter: @${escapeMarkdown(ticket.username)}\n`;
                    message += `   📅 Reported Time: ${formatLocalTime(ticket.created)}\n`;
                    message += `   📝 Details: ${escapeMarkdown(ticket.messages)}\n\n`;
                }

                message += `Use command \`/ticketdone [code]\` or \`/td [code]\` to resolve a ticket.`;

                try {
                    await bot.telegram.sendMessage(admin.telegram_id, message, { parse_mode: 'Markdown' });
                    console.log(`[Scheduler] Successfully sent task list to admin ${admin.telegram_id}`);
                } catch (sendErr) {
                    console.error(`[Scheduler] Failed to send message to admin ${admin.telegram_id}:`, sendErr);
                }
            }
        }
    } catch (error) {
        console.error('[Scheduler] Error on scheduled task list processing:', error);
    }
}
