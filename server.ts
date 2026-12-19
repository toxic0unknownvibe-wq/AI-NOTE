import express, {type Request, type Response} from 'express';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import {fileURLToPath} from 'url';
import {GoogleGenAI} from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

// Shared Gemini client for text, multimodal PDF, JSON study tools, chat, and translation
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

// Dedicated v1beta client for audio transcription (gemini-3.5-transcribe)
const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

function formatApiError(err: unknown): {status: number; message: string} {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('API_KEY_INVALID') || raw.includes('PERMISSION_DENIED') || raw.includes('403')) {
    return {
      status: 403,
      message: 'Please check your Gemini API key in Settings > Secrets.',
    };
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429')) {
    return {
      status: 429,
      message: 'AI rate limit reached. Please wait a moment and try again.',
    };
  }
  if (!process.env.GEMINI_API_KEY) {
    return {
      status: 500,
      message: 'GEMINI_API_KEY is not configured. Please check Settings > Secrets.',
    };
  }
  return {
    status: 500,
    message: raw.length > 260 ? raw.slice(0, 260) : raw,
  };
}

function safeParseJson<T>(text: string | undefined, fallbackError: string): T {
  const raw = (text ?? '').trim();
  const cleaned = raw
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  if (!cleaned) {
    throw new Error(fallbackError);
  }
  return JSON.parse(cleaned) as T;
}

const app = express();
app.use(express.json({limit: '25mb'}));

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ok: true, app: 'AI Note'});
});

// 1. Summarize Note
app.post('/api/ai/summarize', async (req: Request, res: Response) => {
  try {
    const title = typeof req.body?.title === 'string' ? req.body.title.trim().slice(0, 200) : 'Untitled';
    const content = typeof req.body?.content === 'string' ? req.body.content.trim().slice(0, 60000) : '';
    const language = req.body?.language === 'ta' ? 'Tamil' : req.body?.language === 'en' ? 'English' : 'same language as the note';

    if (!content) {
      res.status(400).json({error: 'Add some text to your note before summarizing.'});
      return;
    }

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction: `You are AI Note, an expert study and note-taking assistant. Produce a clear, concise, well-structured summary in ${language}. Return valid JSON matching the requested schema. Do not invent facts outside the note.`,
      input: `Title: ${title}\n\nContent:\n${content}`,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            overview: {type: 'string', description: 'Concise 2-4 sentence executive summary.'},
            keyPoints: {
              type: 'array',
              items: {type: 'string'},
              description: '3 to 6 crisp, actionable bullet takeaways.',
            },
            actionItems: {
              type: 'array',
              items: {type: 'string'},
              description: '0 to 4 concrete follow-up steps or study prompts.',
            },
          },
          required: ['overview', 'keyPoints', 'actionItems'],
        },
      },
      store: false,
    });

    const parsed = safeParseJson<{overview: string; keyPoints: string[]; actionItems: string[]}>(
      interaction.output_text,
      'Empty summary returned from AI.'
    );
    res.json(parsed);
  } catch (err) {
    const info = formatApiError(err);
    res.status(info.status).json({error: info.message});
  }
});

// 2. AI Chat (Note-aware or general study companion)
app.post('/api/ai/chat', async (req: Request, res: Response) => {
  try {
    const message = typeof req.body?.message === 'string' ? req.body.message.trim().slice(0, 6000) : '';
    const noteTitle = typeof req.body?.noteTitle === 'string' ? req.body.noteTitle.trim().slice(0, 200) : '';
    const noteContent = typeof req.body?.noteContent === 'string' ? req.body.noteContent.trim().slice(0, 45000) : '';
    const rawHistory = Array.isArray(req.body?.history) ? req.body.history.slice(-16) : [];

    if (!message) {
      res.status(400).json({error: 'Please enter a message.'});
      return;
    }

    const contextBlock = noteContent
      ? `\n\nActive Note Context:\nTitle: ${noteTitle || 'Untitled'}\nContent:\n${noteContent}\n\nUse this note to answer questions accurately when relevant.`
      : '';

    const systemInstruction = `You are AI Note, a warm, knowledgeable, concise study and productivity assistant. Answer clearly using clean Markdown (short paragraphs, bullet points, or bold highlights when helpful). If the user writes in Tamil, respond naturally in Tamil. If they write in English, respond in English.${contextBlock}`;

    const steps = rawHistory
      .filter((m: unknown): m is {role: 'user' | 'assistant'; content: string} => {
        if (!m || typeof m !== 'object') return false;
        const rec = m as Record<string, unknown>;
        return (rec.role === 'user' || rec.role === 'assistant') && typeof rec.content === 'string' && rec.content.trim().length > 0;
      })
      .map((m: {role: 'user' | 'assistant'; content: string}) => {
        if (m.role === 'user') {
          return {type: 'user_input' as const, content: [{type: 'text' as const, text: m.content.slice(0, 4000)}]};
        }
        return {type: 'model_output' as const, content: [{type: 'text' as const, text: m.content.slice(0, 4000)}]};
      });

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction: systemInstruction,
      input:
        steps.length > 0
          ? [...steps, {type: 'user_input' as const, content: [{type: 'text' as const, text: message}]}]
          : message,
      store: false,
    });

    const reply = (interaction.output_text ?? '').trim();
    if (!reply) {
      throw new Error('No response received from AI.');
    }
    res.json({reply});
  } catch (err) {
    const info = formatApiError(err);
    res.status(info.status).json({error: info.message});
  }
});

// 3. Voice Note Audio Transcription (gemini-3.5-transcribe on v1beta)
app.post('/api/ai/transcribe', async (req: Request, res: Response) => {
  try {
    const audioBase64 = typeof req.body?.audioBase64 === 'string' ? req.body.audioBase64.trim() : '';
    const mimeTypeRaw = typeof req.body?.mimeType === 'string' ? req.body.mimeType.trim() : 'audio/webm';
    const mimeType = mimeTypeRaw.split(';')[0] || 'audio/webm';
    const languageHint = req.body?.language === 'ta' ? 'Tamil' : req.body?.language === 'en' ? 'English' : 'auto-detect (English or Tamil)';

    if (!audioBase64) {
      res.status(400).json({error: 'No audio data received.'});
      return;
    }

    const interaction = await audioAi.interactions.create({
      model: 'gemini-3.5-transcribe',
      input: [
        {
          type: 'audio',
          data: audioBase64,
          mime_type: mimeType,
        },
        {
          type: 'text',
          text: `Transcribe this voice note cleanly and accurately. Language hint: ${languageHint}. Fix obvious punctuation and capitalization without changing meaning. Output only the clean transcript.`,
        },
      ],
      store: false,
    });

    const transcript = (interaction.output_text ?? '').trim();
    if (!transcript) {
      throw new Error('No speech was detected in the recording.');
    }
    res.json({transcript});
  } catch (err) {
    const info = formatApiError(err);
    res.status(info.status).json({error: info.message});
  }
});

// 4. PDF Summarization & Note Extraction
app.post('/api/ai/pdf-summarize', async (req: Request, res: Response) => {
  try {
    const pdfBase64 = typeof req.body?.pdfBase64 === 'string' ? req.body.pdfBase64.trim() : '';
    const fileName = typeof req.body?.fileName === 'string' ? req.body.fileName.trim().slice(0, 120) : 'document.pdf';
    const language = req.body?.language === 'ta' ? 'Tamil' : 'English';

    if (!pdfBase64) {
      res.status(400).json({error: 'Please upload a valid PDF file.'});
      return;
    }

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction: `You are AI Note's document analyzer. Read the uploaded PDF carefully and produce a structured study note in ${language}. Return strict JSON matching the schema.`,
      input: [
        {
          type: 'document',
          mime_type: 'application/pdf',
          data: pdfBase64,
        },
        {
          type: 'text',
          text: `Analyze "${fileName}" and return a concise title, executive summary, 5-8 key points, and clean formatted note content (in Markdown) summarizing the core sections and concepts.`,
        },
      ],
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            title: {type: 'string'},
            overview: {type: 'string'},
            keyPoints: {
              type: 'array',
              items: {type: 'string'},
            },
            noteContent: {type: 'string', description: 'Well-structured Markdown note summarizing the PDF.'},
          },
          required: ['title', 'overview', 'keyPoints', 'noteContent'],
        },
      },
      store: false,
    });

    const parsed = safeParseJson<{title: string; overview: string; keyPoints: string[]; noteContent: string}>(
      interaction.output_text,
      'Could not extract summary from PDF.'
    );
    res.json(parsed);
  } catch (err) {
    const info = formatApiError(err);
    res.status(info.status).json({error: info.message});
  }
});

// 5. AI Quiz Generator
app.post('/api/ai/quiz', async (req: Request, res: Response) => {
  try {
    const title = typeof req.body?.title === 'string' ? req.body.title.trim().slice(0, 200) : 'Untitled';
    const content = typeof req.body?.content === 'string' ? req.body.content.trim().slice(0, 50000) : '';
    const count = Math.min(Math.max(Number(req.body?.count) || 5, 3), 10);
    const difficulty = req.body?.difficulty === 'easy' || req.body?.difficulty === 'hard' ? req.body.difficulty : 'medium';

    if (!content) {
      res.status(400).json({error: 'Add content to your note to generate a quiz.'});
      return;
    }

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction: `You are AI Note's quiz generator. Create ${count} thoughtful ${difficulty}-difficulty multiple-choice questions strictly grounded in the note. Match the language of the note (English or Tamil). Each question must have exactly 4 distinct options and a clear explanation.`,
      input: `Title: ${title}\n\nNote:\n${content}`,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            questions: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  question: {type: 'string'},
                  options: {type: 'array', items: {type: 'string'}},
                  correctIndex: {type: 'integer'},
                  explanation: {type: 'string'},
                },
                required: ['question', 'options', 'correctIndex', 'explanation'],
              },
            },
          },
          required: ['questions'],
        },
      },
      store: false,
    });

    const parsed = safeParseJson<{
      questions: {question: string; options: string[]; correctIndex: number; explanation: string}[];
    }>(interaction.output_text, 'Could not generate quiz.');
    res.json(parsed);
  } catch (err) {
    const info = formatApiError(err);
    res.status(info.status).json({error: info.message});
  }
});

// 6. AI Flashcards Generator
app.post('/api/ai/flashcards', async (req: Request, res: Response) => {
  try {
    const title = typeof req.body?.title === 'string' ? req.body.title.trim().slice(0, 200) : 'Untitled';
    const content = typeof req.body?.content === 'string' ? req.body.content.trim().slice(0, 50000) : '';
    const count = Math.min(Math.max(Number(req.body?.count) || 6, 3), 12);

    if (!content) {
      res.status(400).json({error: 'Add content to your note to generate flashcards.'});
      return;
    }

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction: `You are AI Note's flashcard designer. Create ${count} crisp active-recall flashcards based strictly on the note. Match the language of the note (English or Tamil). Keep front prompts short and clear, backs accurate and concise, and hints helpful.`,
      input: `Title: ${title}\n\nNote:\n${content}`,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            cards: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  front: {type: 'string'},
                  back: {type: 'string'},
                  hint: {type: 'string'},
                },
                required: ['front', 'back', 'hint'],
              },
            },
          },
          required: ['cards'],
        },
      },
      store: false,
    });

    const parsed = safeParseJson<{cards: {front: string; back: string; hint: string}[]}>(
      interaction.output_text,
      'Could not generate flashcards.'
    );
    res.json(parsed);
  } catch (err) {
    const info = formatApiError(err);
    res.status(info.status).json({error: info.message});
  }
});

// 7. AI Mind Map Generator
app.post('/api/ai/mindmap', async (req: Request, res: Response) => {
  try {
    const title = typeof req.body?.title === 'string' ? req.body.title.trim().slice(0, 200) : 'Untitled';
    const content = typeof req.body?.content === 'string' ? req.body.content.trim().slice(0, 50000) : '';

    if (!content) {
      res.status(400).json({error: 'Add content to your note to build a mind map.'});
      return;
    }

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction: `You are AI Note's visual mind map architect. Distill the note into a balanced radial mind map with 1 concise root topic, 3 to 5 primary branches, and 2 to 3 crisp sub-nodes under each branch. Match the language of the note (English or Tamil). Keep node labels short (2-6 words).`,
      input: `Title: ${title}\n\nNote:\n${content}`,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            rootLabel: {type: 'string'},
            branches: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  label: {type: 'string'},
                  detail: {type: 'string'},
                  color: {type: 'string', description: 'One of: indigo, sky, emerald, amber, rose, violet'},
                  children: {
                    type: 'array',
                    items: {
                      type: 'object',
                      properties: {
                        label: {type: 'string'},
                        detail: {type: 'string'},
                      },
                      required: ['label', 'detail'],
                    },
                  },
                },
                required: ['label', 'detail', 'color', 'children'],
              },
            },
          },
          required: ['rootLabel', 'branches'],
        },
      },
      store: false,
    });

    const parsed = safeParseJson<{
      rootLabel: string;
      branches: {label: string; detail: string; color: string; children: {label: string; detail: string}[]}[];
    }>(interaction.output_text, 'Could not generate mind map.');
    res.json(parsed);
  } catch (err) {
    const info = formatApiError(err);
    res.status(info.status).json({error: info.message});
  }
});

// 8. Tamil <-> English Translation
app.post('/api/ai/translate', async (req: Request, res: Response) => {
  try {
    const text = typeof req.body?.text === 'string' ? req.body.text.trim().slice(0, 50000) : '';
    const title = typeof req.body?.title === 'string' ? req.body.title.trim().slice(0, 200) : '';
    const targetLanguage = req.body?.targetLanguage === 'ta' ? 'ta' : 'en';

    if (!text && !title) {
      res.status(400).json({error: 'Enter text or select a note to translate.'});
      return;
    }

    const targetName = targetLanguage === 'ta' ? 'natural, clear, modern Tamil (தமிழ்)' : 'natural, clear, fluent English';

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction: `You are an expert bilingual English-Tamil translator for AI Note. Translate the provided title and text into ${targetName}. Preserve all formatting, headings, bullet lists, and factual accuracy. Do not add commentary.`,
      input: JSON.stringify({title, text}),
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            translatedTitle: {type: 'string'},
            translatedText: {type: 'string'},
            detectedLanguage: {type: 'string', description: 'Source language name, e.g. English, Tamil, or Mixed'},
          },
          required: ['translatedTitle', 'translatedText', 'detectedLanguage'],
        },
      },
      store: false,
    });

    const parsed = safeParseJson<{translatedTitle: string; translatedText: string; detectedLanguage: string}>(
      interaction.output_text,
      'Could not translate content.'
    );
    res.json(parsed);
  } catch (err) {
    const info = formatApiError(err);
    res.status(info.status).json({error: info.message});
  }
});

async function startServer() {
  if (!isProd) {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {middlewareMode: true},
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req: Request, res: Response) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`AI Note server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start AI Note server:', err);
  process.exit(1);
});
