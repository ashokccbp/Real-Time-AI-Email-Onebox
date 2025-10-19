# Pre-Launch Checklist

Use this checklist to ensure your ReachInbox Email Onebox is properly configured and ready to run.

## ✅ Prerequisites

- [ ] Node.js 18+ installed (`node --version`)
- [ ] Docker Desktop installed and running (`docker --version`)
- [ ] Docker Compose available (`docker-compose --version`)
- [ ] npm installed (`npm --version`)

## ✅ Installation

- [ ] Project cloned/downloaded
- [ ] Dependencies installed (`npm install`)
- [ ] TypeScript compiled successfully (`npm run build`)
- [ ] `dist/` folder created with compiled JavaScript

## ✅ Docker Services

- [ ] Docker Compose file exists (`docker-compose.yml`)
- [ ] Elasticsearch started (`docker-compose up -d`)
- [ ] Qdrant started (included in docker-compose)
- [ ] Elasticsearch accessible (`curl http://localhost:9200`)
- [ ] Qdrant accessible (`curl http://localhost:6333`)

## ✅ Configuration

- [ ] `.env` file exists
- [ ] `VITE_SUPABASE_URL` configured
- [ ] `VITE_SUPABASE_ANON_KEY` configured
- [ ] `GEMINI_API_KEY` added (get from https://makersuite.google.com)
- [ ] `ELASTICSEARCH_URL` set to `http://localhost:9200`
- [ ] `QDRANT_URL` set to `http://localhost:6333`
- [ ] (Optional) `SLACK_WEBHOOK_URL` configured
- [ ] (Optional) `WEBHOOK_URL` configured

## ✅ Database Setup

- [ ] Supabase database created
- [ ] Migration applied (tables: `email_accounts`, `emails`, `product_knowledge`, `webhook_logs`)
- [ ] RLS policies enabled on all tables
- [ ] At least one email account added to `email_accounts` table
- [ ] Email credentials are correct (test IMAP login manually if needed)

### Email Account Configuration

For Gmail:
- [ ] 2-factor authentication enabled
- [ ] App Password generated
- [ ] Using App Password (not regular password)

For Other Providers:
- [ ] IMAP enabled in email settings
- [ ] Correct IMAP server hostname
- [ ] Correct IMAP port (usually 993)

## ✅ Application Build

- [ ] TypeScript compilation successful (`npm run build`)
- [ ] No TypeScript errors
- [ ] `dist/` folder contains compiled files
- [ ] All services compiled (check `dist/services/`)

## ✅ Testing Before First Run

### Docker Services Test
```bash
# Elasticsearch
curl http://localhost:9200
# Expected: JSON response with cluster info

# Qdrant
curl http://localhost:6333/collections
# Expected: JSON response with collections (empty initially)
```

### Environment Variables Test
```bash
# Check if .env is loaded
cat .env | grep GEMINI_API_KEY
# Expected: GEMINI_API_KEY=your_key_here
```

## ✅ First Run

- [ ] Server starts without errors (`npm start`)
- [ ] Logs show "Elasticsearch initialized"
- [ ] Logs show "Qdrant initialized"
- [ ] Logs show "Product knowledge seeded"
- [ ] Logs show "IMAP sync started"
- [ ] Server running on port 3000
- [ ] No error messages in console

## ✅ Frontend Access

- [ ] Navigate to `http://localhost:3000`
- [ ] Page loads without errors
- [ ] UI displays email dashboard
- [ ] Search bar visible
- [ ] Filter dropdowns visible
- [ ] Account filter populated with configured accounts

## ✅ API Endpoints Test

```bash
# Health check
curl http://localhost:3000/api/health
# Expected: {"status":"healthy",...}

# Get accounts
curl http://localhost:3000/api/accounts
# Expected: JSON array with configured accounts

# Get emails (may be empty initially)
curl http://localhost:3000/api/emails
# Expected: JSON array (empty or with emails)
```

## ✅ Real-Time Sync Test

- [ ] Send test email to configured account
- [ ] Check logs for "New mail notification"
- [ ] Email appears in dashboard within 5 seconds
- [ ] Email has correct metadata
- [ ] Email has AI category assigned
- [ ] Email searchable in Elasticsearch

## ✅ Search Functionality Test

- [ ] Full-text search works
- [ ] Filter by account works
- [ ] Filter by folder works
- [ ] Filter by category works
- [ ] Pagination works (if enough emails)

## ✅ AI Features Test

### Categorization
- [ ] Send email with "interested" content → Category: "Interested"
- [ ] Send email with "meeting" content → Category: "Meeting Booked"
- [ ] Send out-of-office reply → Category: "Out of Office"
- [ ] Categories display correctly in UI

### Reply Generation
- [ ] Click on an email
- [ ] Confirm to generate reply
- [ ] AI reply modal appears
- [ ] Reply is contextual and relevant
- [ ] Reply uses product knowledge

## ✅ Webhook Test (Optional)

If configured:
- [ ] Send "interested" email
- [ ] Slack notification received (if Slack configured)
- [ ] Webhook.site shows POST request (if webhook configured)
- [ ] Webhook log created in database

## ✅ Error Handling Test

- [ ] Disconnect internet → Auto-reconnect works
- [ ] Invalid search query → Graceful error message
- [ ] Gemini API quota exceeded → Falls back to "Uncategorized"

## ✅ Performance Check

- [ ] Initial sync completes within reasonable time
- [ ] Search queries return < 1 second
- [ ] UI responsive and smooth
- [ ] No memory leaks over time
- [ ] Logs not excessively verbose

## ✅ Logs Verification

Check log files:
- [ ] `combined.log` exists and has entries
- [ ] `error.log` exists (may be empty if no errors)
- [ ] Logs are structured and readable
- [ ] Sensitive data not logged (passwords, keys)

## ✅ Documentation Review

- [ ] README.md read and understood
- [ ] QUICKSTART.md provides clear instructions
- [ ] ARCHITECTURE.md explains system design
- [ ] PROJECT_SUMMARY.md lists all features

## 🚀 Production Readiness (Optional)

If deploying to production:
- [ ] Use service role key instead of anon key
- [ ] HTTPS/SSL certificates configured
- [ ] Environment variables in secure store
- [ ] Database backups enabled
- [ ] Monitoring and alerting set up
- [ ] Rate limiting per user configured
- [ ] Log aggregation configured
- [ ] Health check endpoint monitored

## 📊 Monitoring Checklist

During Operation:
- [ ] Check health endpoint regularly
- [ ] Monitor Elasticsearch disk usage
- [ ] Monitor Qdrant memory usage
- [ ] Check IMAP connection status
- [ ] Review error logs daily
- [ ] Monitor API response times
- [ ] Track email processing rate

## 🐛 Common Issues

### Issue: Elasticsearch fails to start
**Solution**: Increase Docker memory limit or check `docker logs es-onebox`

### Issue: IMAP authentication fails
**Solution**:
1. Verify credentials in database
2. For Gmail, use App Password
3. Enable IMAP in email settings
4. Check firewall rules for port 993

### Issue: Gemini API errors
**Solution**:
1. Verify API key is correct
2. Check quota at https://makersuite.google.com
3. Review rate limiting

### Issue: Emails not appearing
**Solution**:
1. Check IMAP logs: `tail -f combined.log | grep IMAP`
2. Verify account is active: `is_active = true`
3. Check email account has recent emails
4. Verify folder name is correct (INBOX vs Inbox)

### Issue: Search not working
**Solution**:
1. Check Elasticsearch is running: `curl localhost:9200`
2. Verify index exists: `curl localhost:9200/emails`
3. Check logs for indexing errors
4. Rebuild index if needed

### Issue: AI replies not contextual
**Solution**:
1. Verify Qdrant is running
2. Check product knowledge is seeded
3. Add more relevant product knowledge
4. Test embedding generation

## ✅ Final Verification

Before considering the system operational:
- [ ] All checklist items above are checked
- [ ] No errors in logs for 5 minutes
- [ ] Successfully sent and received test email
- [ ] Successfully searched for test email
- [ ] Successfully generated AI reply
- [ ] All API endpoints responding correctly
- [ ] UI fully functional

## 🎉 Ready to Launch!

If all items are checked, your ReachInbox Email Onebox is ready!

### Next Steps:
1. Send the repository to stakeholders
2. Record the demo video (see PROJECT_SUMMARY.md for script)
3. Monitor logs during initial operation
4. Gather feedback from users
5. Plan enhancements based on usage

---

**Need Help?**
- Review documentation in README.md
- Check logs: `tail -f combined.log`
- Verify Docker services: `docker-compose ps`
- Test API endpoints with curl
- Review error logs: `cat error.log`
