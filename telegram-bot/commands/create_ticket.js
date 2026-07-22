import pb from '../config/pb.js';
import { generateTicketCode, formatLocalTime, escapeMarkdown } from '../utils/helper.js';

export default async (ctx) => {
    if (!ctx.from || !ctx.message) return;

    const telegramId = ctx.from.id.toString();
    const username = ctx.from.username || 'No_Username';
    const ticketCode = generateTicketCode();

    const messageText = ctx.message.text || ctx.message.caption || '';
    const commandBody = messageText.replace(/^\/(createticket|ct)\s*/, '').trim();

    // Fetch available categories from database
    let availableFields = [];
    try {
        availableFields = await pb.collection('field').getFullList();
    } catch (err) {
        console.error('Error fetching categories from database:', err);
    }
    const availableCategoriesStr = availableFields.map(f => f.name).join(', ') || 'tool, hardware, shot';

    // Validate format /createticket category : issue details
    if (!commandBody.includes(':')) {
        return ctx.reply(`⚠️ Invalid format. Please use the following format:\n\`/ct Category : Detail Issue\`\n\nExample:\n\`/ct ${availableFields[0]?.name || 'tool'} : printer jammed\`\n\nAvailable categories: *${escapeMarkdown(availableCategoriesStr)}*`, { parse_mode: 'Markdown' });
    }

    const parts = commandBody.split(':');
    const fieldName = parts[0].trim();
    const ticketMessage = parts.slice(1).join(':').trim();

    if (!fieldName || !ticketMessage) {
        return ctx.reply(`⚠️ Invalid format. Category and Detail Issue cannot be empty.\n\nPlease use the following format:\n\`/ct Category : Detail Issue\`\n\nExample:\n\`/ct ${availableFields[0]?.name || 'tool'} : printer jammed\`\n\nAvailable categories: *${escapeMarkdown(availableCategoriesStr)}*`, { parse_mode: 'Markdown' });
    }

    // Find category in database (case-insensitive)
    let fieldRecord;
    try {
        const fieldNameNormalized = fieldName.toLowerCase();
        fieldRecord = await pb.collection('field').getFirstListItem(`name="${fieldNameNormalized}"`);
    } catch (e) {
        return ctx.reply(`❌ Category *"${escapeMarkdown(fieldName)}"* not found.\n\nAvailable categories: *${escapeMarkdown(availableCategoriesStr)}*`, { parse_mode: 'Markdown' });
    }

    try {
        const data = {
            "ticket_code": ticketCode,
            "telegram_id": telegramId,
            "username": username,
            "status": "pending",
            "messages": ticketMessage,
            "field": fieldRecord.id
        };
        
        // Save ticket to database
        const ticketRecord = await pb.collection('tickets').create(data);
        const formattedTime = formatLocalTime(ticketRecord.created);

        // Handle photo upload if present
        const hasPhoto = ctx.message.photo && ctx.message.photo.length > 0;
        if (hasPhoto) {
            try {
                const photo = ctx.message.photo[ctx.message.photo.length - 1]; // largest size
                const fileUrl = await ctx.telegram.getFileLink(photo.file_id);
                const fileRes = await fetch(fileUrl.href);
                const arrayBuffer = await fileRes.arrayBuffer();
                const fileBlob = new Blob([arrayBuffer], { type: 'image/jpeg' });
                
                await pb.collection('ticket_images').create({
                    ticket: ticketRecord.id,
                    file: fileBlob,
                    telegram_file_id: photo.file_id
                });
                console.log(`Successfully uploaded photo for ticket ${ticketCode}`);
            } catch (imgErr) {
                console.error('Error downloading/saving ticket image:', imgErr);
            }
        }

        // Find admins linked to this category
        let admins = [];
        try {
            const allAdmins = await pb.collection('admins').getFullList();
            admins = allAdmins.filter(admin => {
                let adminFieldIds = admin.field || [];
                if (!Array.isArray(adminFieldIds)) {
                    adminFieldIds = [adminFieldIds];
                }
                return adminFieldIds.includes(fieldRecord.id);
            });
        } catch (e) {
            console.error('Error fetching admins for notification:', e);
        }

        // Send notifications to each admin
        const adminMsg = `🚨 **New Issue Ticket!**\n\n` +
                         `🎟️ **Ticket Code**: \`${ticketCode}\`\n` +
                         `📁 **Category**: ${escapeMarkdown(fieldRecord.name)}\n` +
                         `👤 **Reporter**: @${escapeMarkdown(username)} (ID: \`${telegramId}\`)\n` +
                         `📅 **Reported Time**: ${formattedTime}\n` +
                         `📝 **Issue Details**: ${escapeMarkdown(ticketMessage)}\n\n` +
                         `Use \`/checkticket ${ticketCode}\` or \`/ck ${ticketCode}\` to check the details of this ticket.`;

        for (const admin of admins) {
            if (admin.telegram_id) {
                try {
                    if (hasPhoto) {
                        const photo = ctx.message.photo[ctx.message.photo.length - 1];
                        await ctx.telegram.sendPhoto(admin.telegram_id, photo.file_id, {
                            caption: adminMsg,
                            parse_mode: 'Markdown'
                        });
                    } else {
                        await ctx.telegram.sendMessage(admin.telegram_id, adminMsg, { parse_mode: 'Markdown' });
                    }
                    console.log(`Successfully notified admin ${admin.telegram_id} for ticket ${ticketCode}`);
                } catch (sendErr) {
                    console.error(`Failed to send notification to admin ${admin.telegram_id}:`, sendErr);
                }
            }
        }

        // Send confirmation to reporter
        let responseMsg = `✅ **Troubleshooting Ticket Created Successfully!**\n\n`;
        responseMsg += `🎟️ **Ticket Code**: \`${ticketCode}\`\n`;
        responseMsg += `📁 **Category**: ${escapeMarkdown(fieldRecord.name)}\n`;
        responseMsg += `📋 **Status**: PENDING\n`;
        responseMsg += `👤 **Reporter**: @${escapeMarkdown(username)}\n`;
        responseMsg += `📅 **Reported Time**: ${formattedTime}\n`;
        responseMsg += `📝 **Issue Details**: ${escapeMarkdown(ticketMessage)}\n\n`;
        responseMsg += `Your ticket has been reported to the **${escapeMarkdown(fieldRecord.name)}** admin. Use command \`/checkticket ${ticketCode}\` or \`/ck ${ticketCode}\` to monitor the status of your issue.`;

        ctx.reply(responseMsg, { parse_mode: 'Markdown' });
    } catch (error) {
        console.error('Error pesantiket:', error);
        ctx.reply('❌ Sorry, failed to process your troubleshooting ticket.');
    }
};
