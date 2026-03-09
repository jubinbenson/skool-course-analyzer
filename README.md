# 📚 Skool Course Analyzer

An intelligent course content analyzer that automatically crawls your Skool course, extracts Google Docs, summarizes content with Claude AI, and provides a conversational interface to query what you've learned.

**No need to watch videos or manually read all the docs—ask questions and get instant answers!**

## ✨ Features

- 🔐 Automated Skool login and course crawling
- 📄 Extracts and processes Google Docs automatically
- 🤖 Intelligent summarization using Claude API
- 💬 Natural language Q&A interface
- 🔍 Full-text search across all content
- 📊 Statistics and metadata tracking
- 💾 Local SQLite database storage
- 🌐 API server for remote access
- 🎯 Interactive CLI for easy interaction

## 🚀 Installation

### Prerequisites
- Node.js 16+ (download from https://nodejs.org/)
- npm (comes with Node.js)
- Claude API key (get from https://console.anthropic.com/account/keys)

### Setup Steps

1. **Clone the repository**
```bash
   git clone https://github.com/jubinbenson/skool-course-analyzer.git
   cd skool-course-analyzer
```

2. **Install dependencies**
```bash
   npm install
```

3. **Configure environment**
   Create or edit `.env` with your credentials:
```
   CLAUDE_API_KEY=your_api_key
   SKOOL_EMAIL=your_email
   SKOOL_PASSWORD=your_password
   SKOOL_COURSE_URL=your_course_url
```

4. **Test the setup**
```bash
   npm run cli
```

## 📖 Usage

### Interactive CLI
```bash
npm run cli
```

### Sync course
```bash
npm run sync
```

### Ask direct question
```bash
node cli.js "Your question here"
```

### Start API server
```bash
npm start
```

## 🔧 Configuration

Edit `.env` to customize:
```env
CLAUDE_API_KEY=your_api_key
SKOOL_EMAIL=your_email
SKOOL_PASSWORD=your_password
SKOOL_COURSE_URL=course_url
DATABASE_PATH=./database.db
API_PORT=3000
```

## 📄 License

MIT
