// The GfilmX slate and the two MCP tools that read it. The data comes from the project list on
// https://gfilmx.com (checked 13 December 2026). Each project keeps the logline the site shows, word for word.

const SITE = 'https://gfilmx.com';

export const PROJECTS = [
  { title: 'A Night with Johnny Law', format: 'feature', genres: ['Crime', 'Drama'],
    logline: 'Queens, 1986. A witness keeps a killing quiet for forty years.', slug: 'a-night-with-johnny-law' },
  { title: 'La Corrida', format: 'feature', genres: ['Crime', 'Drama'],
    logline: 'A Bronx teenager runs from an enforcer to the bullrings of Andalusia.', slug: 'la-corrida' },
  { title: 'Sugarloaf', format: 'feature', genres: ['Action', 'Thriller'],
    logline: 'An ex-NYPD cop follows his wife\'s trail from Rio to a trafficking auction.', slug: 'sugarloaf' },
  { title: 'Berlin PM', format: 'feature', genres: ['Dark Comedy', 'Thriller'],
    logline: 'A rule-following coder has until nine a.m.', slug: 'berlin-pm' },
  { title: 'Out of the Rough', format: 'feature', genres: ['Crime', 'Thriller'],
    logline: 'A golf prodigy, a ritual hidden beneath the Great Falls.', slug: 'out-of-the-rough' },
  { title: 'BLACKPUDDING', format: 'feature', genres: ['Neo-Noir', 'Crime Thriller'],
    logline: 'She chose the cop months before they met.', slug: 'blackpudding' },
  { title: 'AtmosFear', format: 'feature', genres: ['Horror', 'Psychological'],
    logline: 'Berlin\'s longest blackout. A nutcracker. Seven walnuts.', slug: 'atmosfear' },
  { title: 'The Apex Protocol', format: 'feature', genres: ['Thriller', 'Supernatural'],
    logline: 'The savior of the new money is the Antichrist.', slug: 'the-apex-protocol' },
  { title: 'Deep Circuit', format: 'feature', genres: ['Political', 'Thriller'],
    logline: 'Every clue about the leak leads back to her own office.', slug: 'deep-circuit' },
  { title: 'A House Divided', format: 'feature', genres: ['Period', 'True Crime'],
    logline: 'Wisconsin, 1914. On the servant\'s last day, Taliesin burns.', slug: 'a-house-divided' },
  { title: 'Pure Teatro', format: 'limited series', genres: ['Drama'],
    logline: 'Inspired by La Lupe. Crowned by New York, discarded by the machine.', slug: 'pure-teatro' },
  { title: 'Cleanskin', format: 'series', genres: ['Thriller'],
    logline: 'The spies who could stop the bomb maker decide to let him run.', slug: 'cleanskin' },
  { title: 'NEULAND', format: 'limited series', genres: ['Period War Drama'],
    logline: 'Puerto Rico, 1942. Their own son serves on the U-boat hunting them.', slug: 'neuland' },
  { title: 'KINSKY', format: 'pilot', genres: ['Adult Animated Comedy'],
    logline: 'One night, fifty guests and an embassy card that dies at midnight.', slug: 'kinsky' },
  { title: 'Beast in the Bosque', format: 'limited series', genres: ['Psychological Thriller'],
    logline: 'The one meat no one in Germany may sell.', slug: 'beast-in-the-bosque' },
  { title: 'Gate of Tears', format: 'limited series', genres: ['Military Thriller'],
    logline: 'A retired SEAL hunts the engineer behind the missile.', slug: 'gate-of-tears' },
].map((project) => ({ ...project, page: `${SITE}/${project.slug}` }));

// A feature is a film. A series, a limited series and a pilot are all television.
export const FORMATS = ['feature', 'series'];
const SERIES_FORMATS = new Set(['series', 'limited series', 'pilot']);

// The longest text a tool argument may hold. A longer value is an error, not a search.
const MAX_TEXT = 100;

export const SEARCH_SLATE = 'search_slate';
export const GET_PROJECT = 'get_project';

export const SLATE_TOOLS = [
  {
    name: SEARCH_SLATE,
    description: 'Find projects on the GfilmX slate by format, genre word or any word of the title or logline. '
      + 'Leave every argument out to list the whole slate.',
    inputSchema: {
      type: 'object',
      properties: {
        format: { type: 'string', enum: FORMATS, description: 'feature for films, series for television.' },
        genre: { type: 'string', maxLength: MAX_TEXT, description: 'A genre word, such as thriller or crime.' },
        query: { type: 'string', maxLength: MAX_TEXT, description: 'Any word of the title or the logline.' },
      },
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true },
  },
  {
    name: GET_PROJECT,
    description: 'Get one project of the GfilmX slate by its title, with its page on gfilmx.com.',
    inputSchema: {
      type: 'object',
      properties: { title: { type: 'string', maxLength: MAX_TEXT, description: 'The project title.' } },
      required: ['title'],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true },
  },
];

// A text argument, trimmed and in lower case, or an error the model reads and corrects.
function textArgument(args, name, required = false) {
  const value = args[name];
  if (value === undefined || value === null || value === '') {
    return required ? { error: `${name} is required.` } : { value: null };
  }
  if (typeof value !== 'string' || value.length > MAX_TEXT) {
    return { error: `${name} must be a text of ${MAX_TEXT} characters at most.` };
  }
  return { value: value.trim().toLowerCase() || null };
}

function matchesFormat(project, format) {
  return !format || (format === 'series' ? SERIES_FORMATS.has(project.format) : project.format === format);
}

export function searchSlate(args) {
  const format = textArgument(args, 'format');
  const genre = textArgument(args, 'genre');
  const query = textArgument(args, 'query');
  const failed = [format, genre, query].find((argument) => 'error' in argument);
  if (failed) {
    return failed;
  }
  if (format.value && !FORMATS.includes(format.value)) {
    return { error: `format must be one of ${FORMATS.join(', ')}.` };
  }
  const projects = PROJECTS.filter((project) => matchesFormat(project, format.value)
    && (!genre.value || project.genres.some((name) => name.toLowerCase().includes(genre.value)))
    && (!query.value || `${project.title} ${project.logline}`.toLowerCase().includes(query.value)));
  return { projects };
}

export function getProject(args) {
  const title = textArgument(args, 'title', true);
  if ('error' in title) {
    return title;
  }
  const project = PROJECTS.find((candidate) => candidate.title.toLowerCase() === title.value);
  return project ? { project } : { error: `No project is titled "${args.title}". Call search_slate to list them.` };
}
