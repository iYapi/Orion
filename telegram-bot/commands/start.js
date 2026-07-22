export default (ctx) => {
    ctx.reply('Welcome to the Troubleshooting Ticketing Bot!\n\nCommand Menu:\n/createticket (or /ct) Category : Detail Issue - Report a new issue (example: /ct tool : printer jammed)\n/checkticket (or /ck) [code] - Check the status of a reported issue\n/cancelticket (or /cc) [code] - Cancel a ticket\n/addnote (or /an) [code] [note] - Add a note to a ticket (Admins only)\n/ticketdone (or /td) [code] - Resolve a ticket (Admins only)\n/ticketlist (or /tl) - List active pending tickets (Admins only)');
};
