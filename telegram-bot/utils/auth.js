import pb from '../config/pb.js';

/**
 * Fungsi untuk memeriksa apakah sebuah Telegram ID terdaftar sebagai admin di PocketBase
 */
export async function isAdmin(telegramId) {
    try {
        const record = await pb.collection('admins').getFirstListItem(`telegram_id="${telegramId}"`);
        return !!record;
    } catch (error) {
        return false;
    }
}
