<header>

<div align="center">
<h1 align="center">Orion</h1>

<p>Modern Troubleshooting Ticketing System with Telegram Bot & PocketBase</p>

<a href="https://core.telegram.org/bots/api">
	<img src="https://img.shields.io/badge/Bot%20API-v7.1-f36caf.svg?style=flat-square" alt="Bot API Version" />
</a>
<a href="https://github.com/Muchobien/pocketbase">
	<img src="https://img.shields.io/badge/Database-PocketBase-blue.svg?style=flat-square" alt="PocketBase" />
</a>
</div>

</header>

## Description

Orion is a troubleshooting ticketing system that integrates a Telegram Bot with a PocketBase backend. The system allows users to submit issues, automatically registers new users, sends real-time and scheduled pending task updates to admins, and allows admins to track and resolve tickets.

## Requirements

- Docker & Docker Compose
- Telegram Bot Token

## Installation

1. Copy `.env.example` to `.env` and fill in your Telegram Bot Token, plus your desired PocketBase admin credentials:
   ```bash
   cp .env.example .env
   ```

2. Start the services using Docker Compose:
   ```bash
   docker compose up -d
   ```

3. Access the PocketBase Admin Dashboard at:
   ```
   http://localhost:8090/_/
   ```
   Log in with the superuser credentials defined in your `.env` file (defaults to `admin@admin.com` and `admin12345`):
   - Email: POCKETBASE_ADMIN_EMAIL
   - Password: POCKETBASE_ADMIN_PASSWORD

4. Register admins by adding records to the `admins` collection in the PocketBase dashboard. Provide their Telegram ID and link them to their managed category fields (tool, hardware, shot).

## Usage

### User Commands

- `/start`: Starts the bot and lists available commands.
- `/createticket [Category] : [Detail Issue]`: Submits a new ticket to the admins of the chosen category (Example: `/createticket tool : printer jammed`).
- `/checkticket [ticket_code]`: Checks the current status of a submitted ticket.

### Admin Commands

- `/ticketlist`: Displays all active pending tickets belonging to the categories managed by the admin.
- `/ticketdone [ticket_code]`: Marks a ticket as resolved. This will update the status in the database and automatically notify the reporting user.

## Scheduled Reports

The bot contains an automated scheduler that runs every hour from 9:00 AM to 5:00 PM, Monday to Friday (Asia/Jakarta timezone). It aggregates pending tickets and sends a task list summary to each admin based on their assigned categories.
