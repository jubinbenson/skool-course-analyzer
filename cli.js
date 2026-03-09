#!/usr/bin/env node

import dotenv from 'dotenv';
import SkoolCrawler from './crawler.js';
import ContentSummarizer from './summarizer.js';
import CourseDatabase from './database.js';
import promptSync from 'prompt-sync';
import crypto from 'crypto';

dotenv.config();

const prompt = promptSync();
const db = new CourseDatabase(process.env.DATABASE_PATH || './database.db');
const summarizer = new ContentSummarizer(process.env.CLAUDE_API_KEY);

function generateId(text) {
  return crypto.createHash('md5').update(text).digest('hex');
}

async function syncCourse() {
  console.log('\n🔄 Starting course synchronization...\n');

  const crawler = new SkoolCrawler(
    process.env.SKOOL_EMAIL,
    process.env.SKOOL_PASSWORD,
    process.env.SKOOL_COURSE_URL
  );

  try {
    await crawler.launch();
    const loginSuccess = await crawler.login();

    if (!loginSuccess) {
      console.error('❌ Failed to login to Skool');
      await crawler.close();
      return;
    }

    const { modules, documents, videos } = await crawler.getCourse();

    for (const module of modules) {
      db.addModule(module.id, module.title, module.url, process.env.SKOOL_COURSE_URL);
    }

    console.log('\n📄 Processing documents...\n');
    const docsWithContent = await crawler.extractAllDocuments(documents);

    for (const doc of docsWithContent) {
      const summary = await summarizer.summarizeDocument(doc.title, doc.rawContent);
      const moduleId = modules.length > 0 ? modules[0].id : 'main';

      db.addDocument(
        doc.id,
        moduleId,
        doc.title,
        doc.url,
        'google_doc',
        doc.rawContent,
        summary
      );

      console.log(`✅ Stored: ${doc.title}`);
    }

    for (const video of videos) {
      const moduleId = modules.length > 0 ? modules[0].id : 'main';
      db.addVideo(
        video.id,
        moduleId,
        video.title,
        video.url,
        '',
        `Video: ${video.title}`
      );
    }

    db.setMetadata('last_sync', new Date().toISOString());
    console.log('\n✅ Synchronization complete!');
    console.log(`📊 Stored ${docsWithContent.length} documents and ${videos.length} videos`);

    await crawler.close();
  } catch (error) {
    console.error('❌ Sync error:', error.message);
    await crawler.close();
  }
}

function displayMainMenu() {
  console.log('\n📚 Skool Course Analyzer');
  console.log('========================\n');
  console.log('1. 🔄 Sync course (fetch new content)');
  console.log('2. 🔍 Search documents');
  console.log('3. 💬 Ask a question');
  console.log('4. 📋 List all documents');
  console.log('5. 📊 View statistics');
  console.log('6. ❌ Exit\n');
}

function searchDocuments() {
  console.log('\n🔍 Search Documents');
  console.log('==================\n');
  const query = prompt('Enter search term: ');

  if (!query.trim()) {
    console.log('No search term provided.');
    return;
  }

  const results = db.searchDocuments(query);

  if (results.length === 0) {
    console.log('❌ No documents found matching your search.');
  } else {
    console.log(`\n✅ Found ${results.length} matching documents:\n`);
    results.forEach((doc, i) => {
      console.log(`${i + 1}. ${doc.title}`);
      console.log(`   Summary: ${doc.summary.substring(0, 100)}...`);
      console.log(`   URL: ${doc.url}\n`);
    });
  }
}

function listDocuments() {
  console.log('\n📋 All Documents');
  console.log('===============\n');
  const docs = db.getDocuments();

  if (docs.length === 0) {
    console.log('No documents found. Run sync first (option 1).');
    return;
  }

  docs.forEach((doc, i) => {
    console.log(`${i + 1}. ${doc.title}`);
    console.log(`   Type: ${doc.type}`);
    console.log(`   URL: ${doc.url}`);
    console.log(`   Added: ${doc.createdAt}\n`);
  });
}

async function askQuestion() {
  console.log('\n💬 Ask a Question');
  console.log('================\n');

  const docs = db.getDocuments();
  if (docs.length === 0) {
    console.log('❌ No documents in database. Run sync first (option 1).');
    return;
  }

  const context = docs
    .map(doc => `Document: ${doc.title}\n${doc.summary || doc.rawContent}`)
    .join('\n\n---\n\n');

  console.log('(Type "exit" to return to menu)\n');

  const question = prompt('Your question: ');

  if (question.toLowerCase() === 'exit') {
    return;
  }

  if (!question.trim()) {
    console.log('No question provided.');
    return;
  }

  try {
    const answer = await summarizer.answerQuestion(question, context);
    console.log('\n🤖 Answer:');
    console.log('----------');
    console.log(answer);
    console.log('\n');

    db.addConversation(
      generateId(question),
      question,
      answer,
      docs.map(d => ({ title: d.title, id: d.id }))
    );
  } catch (error) {
    console.error('❌ Error:', error.message);
  }
}

function viewStatistics() {
  console.log('\n📊 Course Statistics');
  console.log('===================\n');

  const { modules, documents, videos } = db.getAllContent();
  const lastSync = db.getMetadata('last_sync');

  console.log(`📦 Modules: ${modules.length}`);
  console.log(`📄 Documents: ${documents.length}`);
  console.log(`🎥 Videos: ${videos.length}`);
  console.log(`📅 Last Sync: ${lastSync || 'Never'}\n`);

  if (documents.length > 0) {
    console.log('Recent Documents:');
    documents.slice(0, 5).forEach((doc, i) => {
      console.log(`  ${i + 1}. ${doc.title}`);
    });
  }
}

async function main() {
  console.clear();

  const args = process.argv.slice(2);

  if (args.includes('--sync')) {
    await syncCourse();
    process.exit(0);
  }

  if (args.includes('--search')) {
    searchDocuments();
    process.exit(0);
  }

  if (args.length > 0 && !args[0].startsWith('--')) {
    const question = args.join(' ');
    const docs = db.getDocuments();

    if (docs.length === 0) {
      console.log('❌ No documents in database. Run sync first:\nnpm run sync');
      process.exit(1);
    }

    const context = docs
      .map(doc => `Document: ${doc.title}\n${doc.summary || doc.rawContent}`)
      .join('\n\n---\n\n');

    try {
      const answer = await summarizer.answerQuestion(question, context);
      console.log(answer);
      process.exit(0);
    } catch (error) {
      console.error('Error:', error.message);
      process.exit(1);
    }
  }

  let running = true;

  while (running) {
    displayMainMenu();
    const choice = prompt('Enter your choice (1-6): ');

    switch (choice) {
      case '1':
        await syncCourse();
        break;
      case '2':
        searchDocuments();
        break;
      case '3':
        await askQuestion();
        break;
      case '4':
        listDocuments();
        break;
      case '5':
        viewStatistics();
        break;
      case '6':
        console.log('\n👋 Goodbye!\n');
        running = false;
        break;
      default:
        console.log('❌ Invalid choice. Please try again.');
    }
  }

  db.close();
  process.exit(0);
}

main().catch(error => {
  console.error('Fatal error:', error);
  db.close();
  process.exit(1);
});
