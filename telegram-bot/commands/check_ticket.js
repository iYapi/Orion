import pb from '../config/pb.js';
import { formatLocalTime, escapeMarkdown } from '../utils/helper.js';

export default async (ctx) => {
    const message = ctx.message;
    if (!message || !message.text) return;

    const messageText = message.text.split(' ');
    const ticketCode = messageText[1];

    if (!ticketCode) {
        return ctx.reply('⚠️ Invalid format. Please use: /checkticket TICKET-CODE or /ck TICKET-CODE');
    }

    try {
        const record = await pb.collection('tickets').getFirstListItem(
            `ticket_code="${ticketCode.toUpperCase()}"`,
            { expand: 'field' }
        );

        const expandedField = record.expand && record.expand.field ? record.expand.field : null;
        const fieldName = Array.isArray(expandedField)
            ? expandedField.map((field) => field.name).filter(Boolean).join(', ')
            : expandedField && expandedField.name
                ? expandedField.name
                : 'General / Unspecified';

        let responseMsg = `📊 **Ticket Details: ${ticketCode.toUpperCase()}**\n\n`;
        responseMsg += `👤 **Reporter**: @${escapeMarkdown(record.username)}\n`;
        responseMsg += `📁 **Category**: ${escapeMarkdown(fieldName)}\n`;
        responseMsg += `📋 **Status**: ${record.status.toUpperCase()}\n`;
        responseMsg += `📅 **Reported Time**: ${formatLocalTime(record.created)}\n`;
        responseMsg += `📝 **Issue**: ${escapeMarkdown(record.messages || 'No description')}\n`;

        // Fetch notes associated with this ticket
        try {
            const notes = await pb.collection('ticket_notes').getFullList({
                filter: `ticket="${record.id}"`,
                sort: 'created'
            });

            if (notes.length > 0) {
                responseMsg += `\n💬 **Notes**:\n`;
                for (const note of notes) {
                    responseMsg += `- _${formatLocalTime(note.created)}_: ${escapeMarkdown(note.note)}\n`;
                }
            }
        } catch (noteErr) {
            console.error('Error fetching ticket notes:', noteErr);
        }

        ctx.reply(responseMsg, { parse_mode: 'Markdown' });

        // Fetch and send images associated with this ticket
        try {
            const images = await pb.collection('ticket_images').getFullList({
                filter: `ticket="${record.id}"`
            });

            for (const img of images) {
                if (img.telegram_file_id) {
                    try {
                        await ctx.replyWithPhoto(img.telegram_file_id);
                    } catch (photoErr) {
                        console.error('Failed to send photo by telegram_file_id:', photoErr);
                    }
                }
            }
        } catch (imgErr) {
            console.error('Error fetching ticket images:', imgErr);
        }
    } catch (error) {
        ctx.reply('❌ Ticket not found. Please double-check your ticket code.');
    }
};
