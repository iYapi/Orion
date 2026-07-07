export function generateTicketCode() {
    return 'TKT-' + Math.random().toString(36).substring(2, 8).toUpperCase();
}

/**
 * Formats a UTC date string from PocketBase into local English format (WIB / GMT+7)
 * Example: "June 30, 2026, 02:30 PM WIB"
 */
export function formatLocalTime(dateStr) {
    if (!dateStr) return 'Unknown';
    
    const normalizedStr = dateStr.replace(' ', 'T');
    const date = new Date(normalizedStr);
    
    try {
        return new Intl.DateTimeFormat('en-US', {
            day: 'numeric',
            month: 'long',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
            timeZone: 'Asia/Jakarta'
        }).format(date) + ' WIB';
    } catch (e) {
        return date.toLocaleString('en-US', { timeZone: 'Asia/Jakarta' }) + ' WIB';
    }
}

/**
 * Escapes characters that have special meaning in Telegram's Markdown parse mode.
 * The characters are: _, *, `, [
 * @param {string} text
 * @returns {string}
 */
export function escapeMarkdown(text) {
    if (typeof text !== 'string') return '';
    return text.replace(/[_*`\[]/g, '\\$&');
}

