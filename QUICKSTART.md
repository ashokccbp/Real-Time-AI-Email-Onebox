# Quick Start Guide

## 1. Prerequisites Check

Ensure you have:
- [x] Node.js 18+ installed
- [x] Docker Desktop running
- [x] Google Gemini API key ([Get one here](https://makersuite.google.com/app/apikey))
- [x] Email account(s) with IMAP access

## 2. Installation (3 minutes)

```bash
# Install dependencies
npm install

# Start Docker services
docker-compose up -d

# Wait 30 seconds for services to start
sleep 30

# Verify services
curl http://localhost:9200  # Elasticsearch
curl http://localhost:6333  # Qdrant
```

## 3. Configuration (2 minutes)

Edit `.env` file and add your Gemini API key:

```env
GEMINI_API_KEY=your_actual_api_key_here
```

Optional: Add webhook URLs for notifications:
```env
SLACK_WEBHOOK_URL=https://hooks.slack.com/services/YOUR/WEBHOOK
WEBHOOK_URL=https://webhook.site/your-unique-url
```

## 4. Add Email Accounts (2 minutes)

Connect to Supabase and run this SQL:

```sql
INSERT INTO email_accounts (email, imap_host, imap_port, imap_username, imap_password, is_active)
VALUES
  ('your-email@gmail.com', 'imap.gmail.com', 993, 'your-email@gmail.com', 'your-app-password', true);
```

**Gmail Setup:**
1. Go to https://myaccount.google.com/apppasswords
2. Generate an App Password
3. Use that password (not your regular password)

**Common IMAP Servers:**
- Gmail: `imap.gmail.com:993`
- Outlook: `outlook.office365.com:993`
- Yahoo: `imap.mail.yahoo.com:993`

## 5. Build and Start (1 minute)

```bash
# Build the application
npm run build

# Start the server
npm start
```

You should see:
```
info: Initializing services...
info: Elasticsearch initialized
info: Qdrant initialized
info: Product knowledge seeded
info: IMAP sync started
info: Server running on port 3000
```

## 6. Access the Application

Open your browser to: **http://localhost:3000**

You should see the email dashboard with:
- Search bar for full-text search
- Filters for account, folder, and category
- Real-time email list with AI categories
- Click any email to generate AI-suggested replies

## 7. Test the System

### Test Real-Time Sync:
1. Send an email to your configured account
2. Check the logs: `tail -f combined.log`
3. Within seconds, it should appear in the dashboard

### Test AI Categorization:
Send emails with different tones:
- "I'm interested in your product" → Should categorize as "Interested"
- "Let's schedule a meeting Tuesday at 2pm" → "Meeting Booked"
- "Please remove me from your list" → "Not Interested"

### Test Webhook Integration:
1. Send an email that sounds interested
2. Check your Slack channel (if configured)
3. Check webhook.site (if configured)

### Test AI Reply Generation:
1. Click on any email in the dashboard
2. Confirm to generate a reply
3. See the AI-generated contextual response

## 8. API Testing

```bash
# Get all emails
curl http://localhost:3000/api/emails

# Search emails
curl "http://localhost:3000/api/emails/search?q=meeting"

# Get email accounts
curl http://localhost:3000/api/accounts

# Health check
curl http://localhost:3000/api/health
```

## Troubleshooting

### "Connection refused" when starting
```bash
# Check if Docker services are running
docker ps

# Restart Docker services
docker-compose restart
```

### "IMAP authentication failed"
- Double-check your email credentials in Supabase
- For Gmail, ensure you're using an App Password
- Enable IMAP in your email account settings

### "Gemini API error"
- Verify your API key is correct in `.env`
- Check your quota at https://makersuite.google.com

### Emails not syncing
```bash
# Check logs for IMAP errors
tail -f combined.log | grep IMAP

# Verify account is active in database
psql -h YOUR_SUPABASE_URL -c "SELECT * FROM email_accounts WHERE is_active = true;"
```

## Development Mode

For development with auto-reload:

```bash
npm run dev
```

## Next Steps

- Add more email accounts to `email_accounts` table
- Customize AI categories in `src/services/ai.ts`
- Add more product knowledge in `src/services/vector.ts`
- Configure webhooks for your automation needs
- Explore the REST API documentation in README.md

## Support

Check logs:
- Application logs: `combined.log`
- Error logs: `error.log`
- Docker logs: `docker-compose logs -f`

For detailed documentation, see [README.md](README.md)
