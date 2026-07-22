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
- `/createticket [Category] : [Detail Issue]` (alias `/ct`): Submits a new ticket to the admins of the chosen category.
  - *Note*: Users can optionally attach a photo/screenshot when sending this command as the caption of the photo.
- `/checkticket [ticket_code]` (alias `/ck`): Checks the current status of a submitted ticket and lists any notes or screenshots attached to it.
- `/cancelticket [ticket_code]` (alias `/cc`): Cancels a pending ticket. Users can cancel their own pending tickets.

### Admin Commands

- `/ticketlist` (alias `/tl`): Displays all active pending tickets belonging to the categories managed by the admin.
- `/ticketdone [ticket_code]` (alias `/td`): Marks a ticket as resolved. This updates the status in the database and automatically notifies the reporting user.
- `/cancelticket [ticket_code]` (alias `/cc`): Cancels a ticket belonging to the categories managed by the admin. The client will be automatically notified.
- `/addnote [ticket_code] [note_text]` (alias `/an`): Adds an administrative note to a ticket and automatically notifies the reporting client.

## S3 Storage Integration

PocketBase natively supports S3-compatible file storage. To store ticket screenshots directly in S3:
1. Log in to the PocketBase Admin Dashboard (`http://localhost:8090/_/`).
2. Go to **Settings** -> **Files storage**.
3. Enable **Use S3 storage**.
4. Input your bucket credentials (Bucket name, Region, Endpoint URL, Access Key, and Secret Key) and click **Save changes**.

All ticket screenshots uploaded through the bot will now automatically and transparently upload to S3 instead of local storage.

## Automated Tasks & Schedulers

1. **Admin Pending Task Alerts**: Runs every hour from 9:00 AM to 5:00 PM, Monday to Friday (Asia/Jakarta timezone). It aggregates pending tickets and sends a task list summary to each admin based on their assigned categories.
2. **Old File Auto-Cleanup**: Runs every day at 00:00 WIB (Asia/Jakarta timezone). It automatically scans the database for resolved (`done`) or `cancelled` tickets updated more than 30 days ago, and deletes their associated image attachment records, which triggers PocketBase to automatically remove the physical files from the storage engine (S3 / Local).
