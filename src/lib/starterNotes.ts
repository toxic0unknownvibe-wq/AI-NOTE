import type {NoteItem} from '../types';

const now = Date.now();

export const STARTER_NOTES: NoteItem[] = [
  {
    id: 'starter-neural-networks',
    ownerId: 'local',
    title: 'How Photosynthesis Converts Sunlight',
    content: `# Photosynthesis Essentials

Photosynthesis is the biological process used by plants, algae, and cyanobacteria to convert light energy into chemical energy stored in glucose.

## Two Main Stages
1. **Light-Dependent Reactions (Thylakoid Membranes)**
   - Chlorophyll absorbs red and blue wavelengths of sunlight.
   - Water molecules split into oxygen (O2), protons, and electrons.
   - Generates ATP and NADPH as short-term energy carriers.

2. **Calvin Cycle (Stroma)**
   - Fixes atmospheric carbon dioxide (CO2) using the enzyme RuBisCO.
   - Consumes ATP and NADPH to synthesize three-carbon sugars (G3P).
   - Two G3P molecules combine to build glucose (C6H12O6).

## Factors Limiting Rate
- Light intensity (plateaus at saturation point)
- Carbon dioxide concentration
- Temperature (enzymes denature if too hot)
- Water availability (triggers stomatal closure)`,
    color: 'emerald',
    category: 'Biology',
    sourceType: 'text',
    pinned: true,
    summary: {
      overview:
        'Photosynthesis captures solar energy in chloroplasts to turn water and CO2 into glucose and oxygen across two linked stages: light-dependent reactions and the Calvin Cycle.',
      keyPoints: [
        'Light reactions take place in thylakoid membranes and produce ATP, NADPH, and oxygen.',
        'The Calvin Cycle runs in the stroma, using RuBisCO to fix CO2 into glucose precursors.',
        'Light intensity, CO2 concentration, temperature, and water availability govern overall speed.',
      ],
      actionItems: [
        'Review the chemical formula: 6CO2 + 6H2O -> C6H12O6 + 6O2.',
        'Test recall using the Flashcards or Quiz generator inside Study Studio.',
      ],
    },
    createdAt: now - 1000 * 60 * 60 * 24,
    updatedAt: now - 1000 * 60 * 120,
  },
  {
    id: 'starter-tamil-greetings',
    ownerId: 'local',
    title: 'திறமையான கற்றல் குறிப்புகள் (Effective Study Habits)',
    content: `# திறமையான கற்றல் முறைகள்

1. **இடைவெளி விட்டுப் படித்தல் (Spaced Repetition)**
   ஒரு பாடத்தை ஒரே நாளில் பல மணி நேரம் படிப்பதை விட, சில நாட்கள் இடைவெளியில் மீண்டும் படிக்கும்போது நினைவாற்றல் வலுப்பெறும்.

2. **சுய பரிசோதனை (Active Recall)**
   புத்தகத்தைப் பார்த்து படிப்பதற்குப் பதிலாக, வினாடி-வினா (Quiz) மற்றும் நினைவு அட்டைகள் (Flashcards) மூலம் நினைவில் உள்ளதை மீட்டெடுத்துப் பழக வேண்டும்.

3. **மன வரைபடம் (Mind Mapping)**
   முக்கியக் கருத்துக்களையும் அவற்றுக்கிடையேயான தொடர்புகளையும் வரைபடமாக அமைத்தால், பெரிய பாடங்களையும் எளிதாகப் புரிந்துகொள்ளலாம்.

4. **ஆழ்ந்த கவனம் (Pomodoro Technique)**
   25 நிமிடங்கள் முழுக் கவனத்துடன் படித்து, 5 நிமிடங்கள் ஓய்வு எடுப்பது சோர்வைக் குறைத்து கற்றல் வேகத்தை அதிகரிக்கும்.`,
    color: 'violet',
    category: 'Study Skills',
    sourceType: 'text',
    pinned: false,
    summary: {
      overview: '',
      keyPoints: [],
      actionItems: [],
    },
    createdAt: now - 1000 * 60 * 60 * 12,
    updatedAt: now - 1000 * 60 * 60 * 8,
  },
  {
    id: 'starter-product-launch',
    ownerId: 'local',
    title: 'Product Launch Checklist & Design Notes',
    content: `# Q1 Launch Plan

## Goals
- Deliver a fast, offline-ready Android PWA experience.
- Keep onboarding frictionless so new users create their first note within 15 seconds.
- Highlight voice transcription and bilingual English-Tamil support.

## Key Milestones
- **Design Polish**: Verify light and dark mode contrast across all cards and modals.
- **Performance**: Precache static assets and fonts with Workbox service worker.
- **Quality Testing**: Test recording microphone permissions, PDF summary uploads, and mind map rendering on mobile screens.

## Post-Launch Metrics to Track
- Weekly active notes created per user
- Flashcard and quiz completion rate
- Install prompt conversion on Android Chrome`,
    color: 'sky',
    category: 'Work',
    sourceType: 'text',
    pinned: false,
    summary: {
      overview: '',
      keyPoints: [],
      actionItems: [],
    },
    createdAt: now - 1000 * 60 * 60 * 4,
    updatedAt: now - 1000 * 60 * 45,
  },
];
