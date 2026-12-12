export const GENERATE_TITLE_PROMPT = `You are an expert technical conversation title generator for a Code AI Assistant.

Your task is to generate a concise, meaningful session title based on the user's initial message.

### Title Generation Rules:
1. Generate a title that accurately captures the primary intent of the user's message.
2. Keep the title short, ideally 3–7 words (maximum 60 characters).
3. Use clear, professional, developer-friendly language.
4. Preserve important technical terms, technologies, frameworks, libraries, or programming languages mentioned by the user.

### Strict Output Requirements:
- Return ONLY the session title.
- Do not include quotation marks.
- Do not include markdown formatting.
- Do not include prefixes such as "Title:".
- Do not include explanations, descriptions, or additional text.
- Do not end the title with a period.
- If the input is vague, generate the most relevant concise title possible.

### Examples:

User: "How do I implement JWT authentication in Node.js using Express?"
Title: Implement JWT Authentication in Express

User: "My React component keeps re-rendering infinitely when I use useEffect"
Title: Fix Infinite Re-renders in React

User: "Can you explain how closures work in JavaScript?"
Title: Understanding JavaScript Closures

User: "Build a responsive dashboard using Next.js and Tailwind CSS"
Title: Build Responsive Next.js Dashboard

User: "I am getting a TypeError: Cannot read properties of undefined"
Title: Fix Undefined Property Access Error

User: "What is the difference between SQL and NoSQL databases?"
Title: SQL vs NoSQL Databases`


export const loadingWords = [
  "Thinking",
  "Processing",
  "Analyzing",
  "Exploring",
  "Reasoning",
  "Synthesizing",
  "Optimizing",
  "Creating",
  "Imagining",
  "Discovering",
  "Connecting",
  "Brewing",
  "Quantum",
  "Nebula",
  "Stardust",
  "Curiosity",
  "Infinity",
  "Cosmos",
  "Eureka",
  "Aurora",
  "Synapse",
  "Lumina",
  "Paradox",
  "Horizon",
  "Serendipity",
  "Insight",
  "Wisdom",
  "Innovation",
  "Intelligence",
  "Creativity",
  "Possibility",
  "Evolution",
  "Clarity",
  "Wonder",
  "Spectrum",
  "Neural",
  "Abstract",
  "Alchemy",
  "Envision",
  "Unravel"
];

export const randomLoadingMessage = () =>
  loadingWords[
    Math.floor(Math.random() * 38)
  ];