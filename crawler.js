import { chromium } from 'playwright';
import axios from 'axios';
import { load } from 'cheerio';
import crypto from 'crypto';

class SkoolCrawler {
  constructor(email, password, courseUrl) {
    this.email = email;
    this.password = password;
    this.courseUrl = courseUrl;
    this.browser = null;
    this.page = null;
  }

  generateId(text) {
    return crypto.createHash('md5').update(text).digest('hex');
  }

  async launch() {
    this.browser = await chromium.launch({ headless: true });
  }

  async close() {
    if (this.browser) await this.browser.close();
  }

  async login() {
    console.log('🔐 Logging into Skool...');
    const context = await this.browser.createBrowserContext();
    this.page = await context.newPage();

    try {
      await this.page.goto('https://www.skool.com/login', { waitUntil: 'networkidle' });

      await this.page.fill('input[type="email"]', this.email);
      await this.page.fill('input[type="password"]', this.password);

      const loginButton = await this.page.$('button[type="submit"]');
      if (loginButton) {
        await loginButton.click();
        await this.page.waitForNavigation({ waitUntil: 'networkidle', timeout: 10000 }).catch(() => {});
      }

      await this.page.waitForTimeout(2000);
      console.log('✅ Logged in successfully');
      return true;
    } catch (error) {
      console.error('❌ Login failed:', error.message);
      return false;
    }
  }

  async getCourse() {
    console.log('📚 Crawling course structure...');
    await this.page.goto(this.courseUrl, { waitUntil: 'networkidle' });
    await this.page.waitForTimeout(2000);

    const courseContent = await this.page.content();
    const $ = load(courseContent);

    const modules = [];
    const documents = [];
    const videos = [];

    $('a[href*="docs.google.com"]').each((i, el) => {
      const title = $(el).text().trim();
      const url = $(el).attr('href');

      if (title && url) {
        const docId = this.generateId(url);
        documents.push({
          id: docId,
          title: title,
          url: url,
          type: 'google_doc'
        });
      }
    });

    $('iframe[src*="youtube"], iframe[src*="vimeo"], a[href*="youtube"], a[href*="vimeo"]').each((i, el) => {
      const url = $(el).attr('src') || $(el).attr('href');
      const title = $(el).attr('title') || $(el).text() || `Video ${i + 1}`;

      if (url) {
        const videoId = this.generateId(url);
        videos.push({
          id: videoId,
          title: title.trim() || `Video ${i + 1}`,
          url: url,
          type: 'video'
        });
      }
    });

    console.log(`✅ Found ${documents.length} documents and ${videos.length} videos`);

    return {
      modules: modules.length > 0 ? modules : [{ id: this.generateId(this.courseUrl), title: 'Main Course', url: this.courseUrl }],
      documents,
      videos
    };
  }

  async extractGoogleDocContent(docUrl) {
    console.log(`📄 Extracting content from: ${docUrl.substring(0, 50)}...`);

    try {
      const exportUrl = docUrl.replace(/\/edit.*/, '/export?format=txt');

      const response = await axios.get(exportUrl, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
        },
        timeout: 15000
      });

      return response.data;
    } catch (error) {
      console.error(`⚠️ Failed to extract content: ${error.message}`);
      try {
        const htmlUrl = docUrl.replace(/\/edit.*/, '/export?format=html');
        const response = await axios.get(htmlUrl, { timeout: 15000 });
        const $ = load(response.data);
        return $.text();
      } catch (e) {
        return null;
      }
    }
  }

  async extractAllDocuments(documents) {
    console.log('📖 Extracting content from all documents...');
    const results = [];

    for (let i = 0; i < documents.length; i++) {
      const doc = documents[i];
      console.log(`[${i + 1}/${documents.length}] Processing: ${doc.title}`);

      const content = await this.extractGoogleDocContent(doc.url);
      if (content) {
        results.push({
          ...doc,
          rawContent: content
        });
      }

      await this.page.waitForTimeout(500);
    }

    return results;
  }
}

export default SkoolCrawler;
