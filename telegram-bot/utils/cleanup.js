import pb from '../config/pb.js';

/**
 * Searches for resolved/cancelled tickets older than 30 days and deletes their files/images.
 */
export async function cleanupOldResolvedTicketFiles() {
    console.log('[Cleanup] Starting cleanup of old resolved/cancelled ticket images...');
    try {
        const thirtyDaysAgo = new Date();
        thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
        
        // PocketBase uses ISO format: YYYY-MM-DD HH:MM:SS.SSSZ
        const formattedDate = thirtyDaysAgo.toISOString().replace('T', ' ').substring(0, 19);

        // Fetch tickets with status 'done' or 'cancelled' updated more than 30 days ago
        const oldTickets = await pb.collection('tickets').getFullList({
            filter: `(status = "done" || status = "cancelled") && updated < "${formattedDate}"`
        });

        console.log(`[Cleanup] Found ${oldTickets.length} old resolved/cancelled tickets updated before ${formattedDate}.`);

        let deletedCount = 0;
        for (const ticket of oldTickets) {
            // Find images for this ticket
            const images = await pb.collection('ticket_images').getFullList({
                filter: `ticket = "${ticket.id}"`
            });

            for (const img of images) {
                try {
                    await pb.collection('ticket_images').delete(img.id);
                    deletedCount++;
                    console.log(`[Cleanup] Deleted image record ${img.id} for ticket ${ticket.ticket_code}`);
                } catch (delErr) {
                    console.error(`[Cleanup] Failed to delete image record ${img.id}:`, delErr);
                }
            }
        }
        console.log(`[Cleanup] Completed. Successfully deleted ${deletedCount} image(s) from storage.`);
    } catch (error) {
        console.error('[Cleanup] Error during cleanup task:', error);
    }
}
