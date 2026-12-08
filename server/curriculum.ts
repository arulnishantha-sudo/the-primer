export type Topic = { id: string; name: string; description: string; level: string };
export type Subject = {
  id: string;
  name: string;
  subtitle: string;
  color: string;
  icon: string;
  topics: Topic[];
};

export const subjects: Subject[] = [
  {
    id: 'mathematics', name: 'Mathematics', subtitle: 'Patterns that shape everything', color: '#b59aff', icon: '∑',
    topics: [
      { id: 'fractions', name: 'Fractions', description: 'See how parts become a whole.', level: 'Foundations' },
      { id: 'algebra', name: 'Algebra', description: 'Find the unknown in a world of patterns.', level: 'Growing' },
      { id: 'geometry', name: 'Geometry', description: 'Explore the language of shapes and space.', level: 'Growing' },
      { id: 'probability', name: 'Probability', description: 'Make sense of chance and possibility.', level: 'Explorer' }
    ]
  },
  {
    id: 'science', name: 'Science', subtitle: 'Understand the universe, one why at a time', color: '#73d9cf', icon: '✳',
    topics: [
      { id: 'solar-system', name: 'Solar system', description: 'Meet our planetary neighborhood.', level: 'Foundations' },
      { id: 'forces', name: 'Forces & motion', description: 'Discover what makes things move.', level: 'Growing' },
      { id: 'ecosystems', name: 'Ecosystems', description: 'Follow the connections that sustain life.', level: 'Growing' },
      { id: 'electricity', name: 'Electricity', description: 'Trace the flow of energy.', level: 'Explorer' }
    ]
  },
  {
    id: 'english', name: 'English', subtitle: 'Find the words for every idea', color: '#ffc987', icon: 'Aa',
    topics: [
      { id: 'storytelling', name: 'Storytelling', description: 'Build worlds with words.', level: 'Foundations' },
      { id: 'grammar', name: 'Grammar', description: 'Understand the structure beneath a sentence.', level: 'Growing' },
      { id: 'poetry', name: 'Poetry', description: 'Notice the music and meaning in language.', level: 'Growing' },
      { id: 'persuasive-writing', name: 'Persuasive writing', description: 'Make a thoughtful case for your ideas.', level: 'Explorer' }
    ]
  },
  {
    id: 'computing', name: 'Computing', subtitle: 'Think like a builder of tomorrow', color: '#76b9ff', icon: '⌘',
    topics: [
      { id: 'algorithms', name: 'Algorithms', description: 'Turn a big problem into clear steps.', level: 'Foundations' },
      { id: 'web-basics', name: 'How the web works', description: 'Follow a page from your idea to a screen.', level: 'Growing' },
      { id: 'data', name: 'Data & patterns', description: 'Find the story hiding in information.', level: 'Growing' },
      { id: 'ai-basics', name: 'Artificial intelligence', description: 'Explore how machines learn from examples.', level: 'Explorer' }
    ]
  },
  {
    id: 'history', name: 'History', subtitle: 'The stories that brought us here', color: '#f497aa', icon: '◷',
    topics: [
      { id: 'ancient-civilizations', name: 'Ancient civilizations', description: 'Explore the first great cities and cultures.', level: 'Foundations' },
      { id: 'exploration', name: 'Age of exploration', description: 'Follow the journeys that connected continents.', level: 'Growing' },
      { id: 'industrial-revolution', name: 'Industrial revolution', description: 'See how invention changed everyday life.', level: 'Growing' },
      { id: 'civic-ideas', name: 'Ideas that shaped society', description: 'Trace the origins of shared rights and laws.', level: 'Explorer' }
    ]
  }
];

export const discoveries = [
  { title: 'The Moon is moving away', text: 'Every year, the Moon drifts about 3.8 centimetres farther from Earth — roughly the speed your fingernails grow.', subject: 'Space science' },
  { title: 'Octopuses have three hearts', text: 'Two hearts pump blood to the gills, while a third sends it to the rest of the body. The body-heart pauses when an octopus swims.', subject: 'Biology' },
  { title: 'A day on Venus is longer than its year', text: 'Venus takes about 243 Earth days to spin once, but only 225 Earth days to travel around the Sun.', subject: 'Astronomy' },
  { title: 'Your brain is always predicting', text: 'Your brain uses past experience to anticipate what comes next — an efficient shortcut that helps you make sense of the world.', subject: 'Neuroscience' },
  { title: 'Some trees share resources', text: 'Fungi connected to tree roots can carry nutrients between plants, creating a network beneath the forest floor.', subject: 'Ecology' },
  { title: 'The first computer bug was an actual moth', text: 'In 1947, engineers found a moth trapped in a relay of the Harvard Mark II computer and taped it into their logbook.', subject: 'Computing' },
  { title: 'Honey never spoils when stored well', text: 'Sealed honey has low water content and acidity that make it difficult for many microbes to grow.', subject: 'Chemistry' }
];

export function getTopic(subjectId: string, topicId: string) {
  return subjects.find((subject) => subject.id === subjectId)?.topics.find((topic) => topic.id === topicId);
}
