# ReachInbox - Real-Time AI Email Onebox

A sophisticated email management platform that leverages AI for automatic categorization, real-time IMAP synchronization, and intelligent reply suggestions using RAG (Retrieval-Augmented Generation).

## 🎯 Features

### Core Features
- **Real-Time Email Sync**: IMAP IDLE implementation for instant email synchronization (no polling)
- **AI Email Categorization**: Automatic classification into 5 categories using Google Gemini API
  - Interested
  - Meeting Booked
  - Not Interested
  - Spam
  - Out of Office
- **Advanced Search**: Full-text search powered by Elasticsearch
- **Smart Webhooks**: Automatic Slack notifications and webhook triggers for "Interested" leads
- **AI Reply Suggestions**: RAG-based intelligent reply generation using vector search

### Technical Highlights
- TypeScript/Node.js backend with Express
- Supabase for metadata storage with Row Level Security
- Elasticsearch for full-text search and filtering
- Qdrant vector database for semantic search
- Google Gemini API for AI categorization and embeddings
- IMAP IDLE for real-time email monitoring

## 🏗️ Architecture

```
┌─────────────────┐
│   Email Server  │ (IMAP IDLE)
└────────┬────────┘
         │
         v
┌─────────────────┐
│  IMAP Service   │ ──> Real-time sync
└────────┬────────┘
         │
         v
┌─────────────────┐
│  AI Service     │ ──> Gemini API (Categorization)
└────────┬────────┘
         │
         ├──> Supabase (Metadata)
         ├──> Elasticsearch (Full-text search)
         └──> Qdrant (Vector embeddings)
                │
                v
         ┌──────────────┐
         │  Webhooks    │ ──> Slack + Custom
         └──────────────┘
```

## 📋 Prerequisites

- Node.js 18+ and npm
- Docker and Docker Compose
- Supabase account (provided)
- Google Gemini API key
- Email accounts with IMAP access
- (Optional) Slack webhook URL
- (Optional) Custom webhook endpoint

## 🚀 Setup Instructions

### 1. Clone and Install Dependencies

```bash
git clone <repository-url>
cd reachinbox-onebox
npm install
```

### 2. Configure Environment Variables

Create a `.env` file in the root directory:

```env
# Supabase Configuration (Already set up)
VITE_SUPABASE_URL=https://bnfodrvljcmwtaobtgbx.supabase.co
VITE_SUPABASE_ANON_KEY=your_anon_key_here

# Gemini AI API
GEMINI_API_KEY=your_gemini_api_key_here

# Elasticsearch
ELASTICSEARCH_URL=http://localhost:9200

# Qdrant Vector Database
QDRANT_URL=http://localhost:6333

# Webhook Configuration (Optional)
SLACK_WEBHOOK_URL=https://hooks.slack.com/services/YOUR/WEBHOOK/URL
WEBHOOK_URL=https://webhook.site/your-unique-url

# Server Configuration
PORT=3000
LOG_LEVEL=info
```

### 3. Start Docker Services

Start Elasticsearch and Qdrant using Docker Compose:

```bash
docker-compose up -d
```

Verify services are running:

```bash
# Check Elasticsearch
curl http://localhost:9200

# Check Qdrant
curl http://localhost:6333/collections
```

### 4. Configure Email Accounts

Add email accounts to the Supabase database. Connect to your Supabase project and run:

```sql
INSERT INTO email_accounts (email, imap_host, imap_port, imap_username, imap_password, is_active)
VALUES
  ('your-email@gmail.com', 'imap.gmail.com', 993, 'your-email@gmail.com', 'your-app-password', true),
  ('another-email@outlook.com', 'outlook.office365.com', 993, 'another-email@outlook.com', 'password', true);
```

**Note for Gmail**:
- Enable 2-factor authentication
- Generate an App Password at https://myaccount.google.com/apppasswords
- Use the App Password instead of your regular password

### 5. Build and Start the Application

```bash
# Build TypeScript
npm run build

# Start the server
npm start
```

For development with auto-reload:

```bash
npm run dev
```

### 6. Access the Application

- **Frontend UI**: http://localhost:3000
- **API Endpoints**: http://localhost:3000/api
- **Health Check**: http://localhost:3000/api/health

## 📡 API Endpoints

### Email Management

#### Get All Emails
```bash
GET /api/emails?accountId={id}&folder={folder}&category={category}&limit=20&offset=0
```

#### Search Emails
```bash
GET /api/emails/search?q={query}&accountId={id}&folder={folder}&category={category}&page=1&pageSize=20
```

#### Get Single Email
```bash
GET /api/emails/:id
```

#### Generate Suggested Reply
```bash
POST /api/emails/:id/suggest-reply
```

### Account Management

#### List Accounts
```bash
GET /api/accounts
```

#### Get Account Details
```bash
GET /api/accounts/:id
```

### System Health

#### Health Check
```bash
GET /api/health
```

## 🧪 Testing the System

### 1. Verify IMAP Sync

Send a test email to one of your configured accounts. The system should:
- Detect the new email within seconds (IMAP IDLE)
- Store metadata in Supabase
- Index the email in Elasticsearch
- Categorize it using AI
- Trigger webhooks if categorized as "Interested"

Check logs:
```bash
tail -f combined.log
```

### 2. Test Search Functionality

Use the frontend UI at http://localhost:3000 or API:

```bash
curl "http://localhost:3000/api/emails/search?q=meeting&category=Interested"
```

### 3. Test AI Reply Generation

1. Select an email in the UI
2. Click to generate a suggested reply
3. The system will:
   - Generate an embedding of the email
   - Search the vector database for relevant context
   - Use Gemini to generate a contextual reply

### 4. Test Webhook Integration

Send an email that sounds interested (e.g., "I'd love to learn more about your product"). Check:
- Slack channel for notification
- Webhook.site for the generic webhook payload

## 🔧 Configuration Options

### AI Categorization

Customize categories in `src/services/ai.ts`:

```typescript
const systemInstruction = "You are an expert email classifier...";
```

### Product Knowledge (RAG)

Add more product information in `src/services/vector.ts`:

```typescript
const sampleKnowledge = [
  {
    title: 'Your Product Feature',
    content: 'Description of your product feature...',
    category: 'product',
  },
  // Add more entries
];
```

### IMAP Sync Settings

Adjust sync parameters in `src/services/imap.ts`:

```typescript
// Initial sync window
const thirtyDaysAgo = new Date();
thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

// IDLE refresh interval (29 minutes)
setTimeout(() => { ... }, 29 * 60 * 1000);
```

## 📊 Database Schema

### email_accounts
- Stores IMAP credentials and configuration
- Tracks last sync time

### emails
- Stores email metadata
- AI categorization results
- Preview text for UI display

### product_knowledge
- Product information for RAG
- Category organization
- Vector ID references

### webhook_logs
- Audit trail for webhook deliveries
- Status codes and responses

## 🐛 Troubleshooting

### IMAP Connection Issues

1. **Gmail**: Ensure you're using an App Password, not your regular password
2. **Outlook**: Enable IMAP in account settings
3. Check firewall rules for port 993
4. Verify credentials in Supabase

### Elasticsearch Not Starting

```bash
# Check Docker logs
docker logs es-onebox

# Increase memory (if needed)
docker-compose down
# Edit docker-compose.yml: ES_JAVA_OPTS=-Xms1g -Xmx1g
docker-compose up -d
```

### Gemini API Errors

- Verify API key is correct
- Check quota limits at https://makersuite.google.com
- Review rate limiting settings

### Vector Search Issues

```bash
# Check Qdrant status
curl http://localhost:6333/collections/product_knowledge

# Recreate collection if needed
curl -X DELETE http://localhost:6333/collections/product_knowledge
# Restart application to recreate
```

## 🔐 Security Considerations

- Email passwords are stored in Supabase (use encryption in production)
- RLS policies protect data access
- API rate limiting enabled (100 requests per 15 minutes)
- CORS configured for security
- Credentials should use environment variables only

## 📈 Performance Optimization

- Emails are processed in batches during initial sync
- IDLE connections maintained with keepalive
- Elasticsearch index refreshed after bulk operations
- Vector search limited to top 3 results
- Connection pooling for database queries

## 🎨 Frontend Features

The included UI provides:
- Real-time email list with auto-refresh (30s)
- Advanced filtering by account, folder, and category
- Full-text search interface
- Visual category badges
- AI reply generation modal
- Responsive design

## 📝 Development

### Project Structure

```
src/
├── config/          # Configuration management
├── services/        # Core business logic
│   ├── ai.ts       # Gemini AI integration
│   ├── elasticsearch.ts  # Search service
│   ├── imap.ts     # Email synchronization
│   ├── supabase.ts # Database operations
│   ├── vector.ts   # RAG and embeddings
│   └── webhook.ts  # Notification service
├── routes/          # API endpoints
├── types/           # TypeScript interfaces
├── utils/           # Logging and utilities
├── app.ts           # Express application
└── index.ts         # Entry point
```

### Adding New Features

1. **New AI Category**: Update the AICategory type and Gemini schema
2. **Additional Webhooks**: Extend WebhookService class
3. **Custom Filters**: Add new Elasticsearch query clauses
4. **More Product Data**: Add entries to vector database seed

## 🤝 Contributing

This is an assignment project. For production use, consider:
- Adding authentication and user management
- Implementing email sending capabilities
- Adding attachment handling
- Creating email templates
- Building admin dashboard
- Adding analytics and reporting

## 📄 License

This project is created as an assignment for ReachInbox.

## 🙏 Acknowledgments

- Google Gemini for AI capabilities
- Supabase for backend infrastructure
- Elasticsearch for search functionality
- Qdrant for vector database

---

For questions or issues, please check the logs at `combined.log` and `error.log`.
