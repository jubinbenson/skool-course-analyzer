import { Anthropic } from '@anthropic-ai/sdk';

class ContentSummarizer {
  constructor(apiKey) {
    this.client = new Anthropic({ apiKey });
    this.model = 'claude-opus-4-1';
    this.conversationHistory = [];
  }

  chunkText(text, chunkSize = 3000) {
    const chunks = [];
    for (let i = 0; i < text.length; i += chunkSize) {
      chunks.push(text.substring(i, i + chunkSize));
    }
    return chunks;
  }

  async summarizeDocument(title, content) {
    console.log(`📝 Summarizing: ${title}`);

    if (!content || content.trim().length === 0) {
      return 'No content available to summarize.';
    }

    const chunks = this.chunkText(content);
    let summary = '';

    for (let i = 0; i < chunks.length; i++) {
      const prompt = i === 0
        ? `Summarize this document titled "${title}" in clear, concise bullet points. Focus on key concepts, actionable insights, and main takeaways:\n\n${chunks[i]}`
        : `Continue summarizing the next section. Identify any new key points or concepts:\n\n${chunks[i]}`;

      try {
        const response = await this.client.messages.create({
          model: this.model,
          max_tokens: 1000,
          messages: [{ role: 'user', content: prompt }]
        });

        const text = response.content[0].type === 'text' ? response.content[0].text : '';
        summary += (i > 0 ? '\n\n' : '') + text;
      } catch (error) {
        console.error(`⚠️ Error summarizing: ${error.message}`);
        return 'Failed to generate summary.';
      }
    }

    return summary;
  }

  async answerQuestion(question, context) {
    console.log(`🤔 Processing question: ${question}`);

    this.conversationHistory.push({
      role: 'user',
      content: question
    });

    const systemPrompt = `You are an intelligent course assistant. Use the following course material to answer questions accurately and comprehensively. If the answer isn't in the provided material, say so clearly.

Course Material:
${context}

Provide clear, well-structured answers with examples where relevant.`;

    try {
      const response = await this.client.messages.create({
        model: this.model,
        max_tokens: 2000,
        system: systemPrompt,
        messages: this.conversationHistory
      });

      const answer = response.content[0].type === 'text' ? response.content[0].text : '';

      this.conversationHistory.push({
        role: 'assistant',
        content: answer
      });

      return answer;
    } catch (error) {
      console.error(`⚠️ Error answering question: ${error.message}`);
      throw error;
    }
  }

  resetConversation() {
    this.conversationHistory = [];
  }
}

export default ContentSummarizer;
