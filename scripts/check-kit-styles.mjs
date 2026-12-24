import { readdir, readFile } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { themeFindings } from './styles/theme-guards.mjs';
import { utilityFindings } from './styles/utility-guards.mjs';

const ROOT = new URL('..', import.meta.url).pathname;

const SOURCES = [
  { dir: 'packages', consumer: false },
  { dir: 'apps/playground/src', consumer: true },
  { dir: 'apps/docs/.vitepress/theme', consumer: true },
  { dir: 'apps/docs/examples', consumer: true },
];

const SKIPPED = new Set(['node_modules', 'dist', 'test', 'bench', '.output', '.nuxt', 'cache']);

const SHARED = new Map([['nui-content', new Set(['editor-vue'])]]);

const THEME_ROOTS = [
  'packages',
  'apps/docs/.vitepress',
  'apps/docs/examples',
  'apps/docs/test',
  'apps/playground',
  'tests/e2e',
];

const THEME_SKIPPED = new Set(['node_modules', 'dist', '.output', '.nuxt', 'cache']);

const STYLES = { accepts: (name) => /\.(?:css|vue)$/u.test(name), skipped: SKIPPED };

const THEMED = {
  accepts: (name) => /\.(?:css|vue|ts|mjs|js|html)$/u.test(name),
  skipped: THEME_SKIPPED,
};

const pathsOf = (dir, entry, filter) => {
  const path = join(dir, entry.name);

  if (!entry.isDirectory()) {
    return filter.accepts(entry.name) ? [path] : [];
  }
  return filter.skipped.has(entry.name) ? [] : walk(path, filter);
};

const walk = async (dir, filter = STYLES) => {
  const entries = await readdir(dir, { withFileTypes: true }).catch(() => []);
  const nested = await Promise.all(entries.map((entry) => pathsOf(dir, entry, filter)));

  return nested.flat();
};

const kebab = (name) =>
  name
    .replace(/^Nui/u, '')
    .replace(/([a-z0-9])([A-Z])/gu, '$1-$2')
    .toLowerCase();

const packageOf = (path) => {
  const parts = relative(ROOT, path).split('/');

  return parts[0] === 'packages' ? parts[1] : `apps/${parts[1]}`;
};

const lineOf = (source, index) => source.slice(0, index).split('\n').length;

const blockOf = (name) => name.split(/__|--/u)[0];

const ownerOf = (blocks, name) => {
  const segments = blockOf(name).split('-');

  for (let size = segments.length; size > 1; size -= 1) {
    const owner = blocks.get(segments.slice(0, size).join('-'));

    if (owner !== undefined) {
      return { block: segments.slice(0, size).join('-'), owner };
    }
  }
  return undefined;
};

const owns = (blocks, name, pack) => {
  const found = ownerOf(blocks, name);

  return found === undefined || found.owner === pack || SHARED.get(found.block)?.has(pack) === true;
};

const depthStep = (char) => (char === '(' ? 1 : char === ')' ? -1 : 0);

const closingOf = (text, open) => {
  let depth = 0;
  let end = open;

  do {
    depth += depthStep(text[end]);
    end += 1;
  } while (depth > 0 && end < text.length);

  return end;
};

const withoutGroups = (selector, names) => {
  const pattern = new RegExp(`:(?:${names.join('|')})\\(`, 'u');
  let rest = selector;
  let match = pattern.exec(rest);

  while (match !== null) {
    const end = closingOf(rest, match.index + match[0].length - 1);

    rest = `${rest.slice(0, match.index)}${rest.slice(end)}`;
    match = pattern.exec(rest);
  }
  return rest;
};

const splitTop = (text, separators) => {
  const parts = [];
  let depth = 0;
  let current = '';

  for (const char of text) {
    depth += depthStep(char);

    if (depth === 0 && separators.includes(char)) {
      parts.push(current);
      current = '';
    } else {
      current += char;
    }
  }
  parts.push(current);
  return parts.map((part) => part.trim()).filter((part) => part !== '');
};

const subjectClasses = (selector) => {
  const compounds = splitTop(withoutGroups(selector, ['not', 'has']), [' ', '>', '+', '~']);

  return [...(compounds.at(-1) ?? '').matchAll(/\.([\w-]+)/gu)].map((match) => match[1]);
};

const stylesOf = (path, source) => {
  if (path.endsWith('.css')) {
    return [{ text: source, offset: 0 }];
  }
  return [...source.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gu)].map((match) => ({
    text: match[1],
    offset: (match.index ?? 0) + match[0].indexOf(match[1]),
  }));
};

const rulesOf = (path, source) =>
  stylesOf(path, source).flatMap((style) =>
    [
      ...style.text
        .replace(/\/\*[\s\S]*?\*\//gu, (comment) => ' '.repeat(comment.length))
        .matchAll(/([^{};]+)\{/gu),
    ].flatMap((match) =>
      /^\s*(@|from\b|to\b|\d)/u.test(match[1])
        ? []
        : splitTop(match[1], [',']).map((selector) => ({
            selector,
            line: lineOf(source, style.offset + (match.index ?? 0)),
          })),
    ),
  );

const TAG = /<(Nui[A-Z][A-Za-z]*)\b((?:[^>"']|"[^"]*"|'[^']*')*)>/gu;

const classesOfTag = (attributes) => [
  ...[...attributes.matchAll(/(?:^|\s)class="([^"]*)"/gu)].flatMap((match) =>
    match[1].split(/\s+/u),
  ),
  ...[...attributes.matchAll(/:class="([^"]*)"/gu)].flatMap((match) =>
    [...match[1].matchAll(/'([\w-]+)'/gu)].map((literal) => literal[1]),
  ),
];

const CLASS_ATTRIBUTE = /(?:^|\s):?class="([^"]*)"/gu;
const BLOCK_TOKEN = /(?<![\w-])nui-[a-z0-9]+(?:-[a-z0-9]+)*(?:__[a-z0-9]+(?:-[a-z0-9]+)*)?/gu;

const templateOf = (path, source) => (path.endsWith('.vue') ? source.split('<script')[0] : '');

const classTokensOf = (template) =>
  [...template.matchAll(CLASS_ATTRIBUTE)].flatMap((attribute) =>
    [...attribute[1].matchAll(BLOCK_TOKEN)].map((token) => ({
      name: token[0],
      index: (attribute.index ?? 0) + attribute[0].indexOf(attribute[1]) + (token.index ?? 0),
    })),
  );

const files = (
  await Promise.all(
    SOURCES.map(async (source) =>
      (await walk(join(ROOT, source.dir))).map((path) => ({ path, consumer: source.consumer })),
    ),
  )
).flat();

const components = new Map(
  files.reduce((entries, file) => {
    const name = file.path.split('/').at(-1) ?? '';

    if (!file.consumer && /^Nui[A-Z]\w*\.vue$/u.test(name)) {
      entries.push([name.replace(/\.vue$/u, ''), packageOf(file.path)]);
    }
    return entries;
  }, []),
);

const blocks = new Map([...components].map(([name, pack]) => [`nui-${kebab(name)}`, pack]));

const sources = await Promise.all(
  files.map(async (file) => ({ ...file, source: await readFile(file.path, 'utf8') })),
);

const styled = new Set(
  sources.flatMap((file) =>
    rulesOf(file.path, file.source).flatMap((rule) => subjectClasses(rule.selector)),
  ),
);

const findings = sources.flatMap((file) => {
  const pack = packageOf(file.path);
  const where = relative(ROOT, file.path);

  const selectors = rulesOf(file.path, file.source).flatMap((rule) => {
    const classes = subjectClasses(rule.selector);
    const marked = classes.some((name) => !name.startsWith('nui-') || owns(blocks, name, pack));

    const foreign = classes.filter(
      (name) =>
        name.startsWith('nui-') &&
        !owns(blocks, name, pack) &&
        (!file.consumer || name !== blockOf(name)),
    );

    return foreign.length === 0 || (marked && !file.consumer)
      ? []
      : [`${where}:${rule.line}: ${rule.selector} styles ${foreign.join(', ')} from outside`];
  });

  const tags =
    file.consumer || !file.path.endsWith('.vue')
      ? []
      : [...file.source.split('<script')[0].matchAll(TAG)].flatMap((tag) => {
          return !components.has(tag[1]) || owns(blocks, `nui-${kebab(tag[1])}`, pack)
            ? []
            : classesOfTag(tag[2]).flatMap((name) =>
                styled.has(name)
                  ? [
                      `${where}:${lineOf(file.source, tag.index ?? 0)}: <${tag[1]}> carries the styled class .${name}`,
                    ]
                  : [],
              );
        });

  const borrowed = file.consumer
    ? []
    : classTokensOf(templateOf(file.path, file.source)).flatMap((token) =>
        owns(blocks, token.name, pack)
          ? []
          : [
              `${where}:${lineOf(file.source, token.index)}: the template borrows .${token.name} of @numior/${ownerOf(blocks, token.name)?.owner}`,
            ],
      );

  return [...selectors, ...tags, ...borrowed];
});

const PAUSABLE = /animation-play-state:\s*var\(--nui-animation-play-state\b/u;

const ENDLESS =
  /animation:[^;{}]*\binfinite\b[^;{}]*;|\banimate-\[[^\]\s]*[[_]infinite(?:_[^\]\s]*)?\]/gu;

const endless = sources.flatMap((file) =>
  stylesOf(file.path, file.source).flatMap((style) =>
    [...style.text.matchAll(ENDLESS)].flatMap((match) => {
      const index = match.index ?? 0;

      const rule = style.text.slice(
        style.text.lastIndexOf('{', index),
        style.text.indexOf('}', index),
      );

      return PAUSABLE.test(rule)
        ? []
        : [`${relative(ROOT, file.path)}:${lineOf(file.source, style.offset + index)}`];
    }),
  ),
);

const POLAR_RELATIVE = /\b(?:oklch|lch|hsl|hwb)\(\s*from\b/gu;

const polar = sources.flatMap((file) =>
  stylesOf(file.path, file.source).flatMap((style) =>
    [...style.text.matchAll(POLAR_RELATIVE)].map(
      (match) =>
        `${relative(ROOT, file.path)}:${lineOf(file.source, style.offset + (match.index ?? 0))}`,
    ),
  ),
);

const LIGHTNESS_STEP = /\bfrom\b[^;{}]*\bcalc\(\s*l\s*[-+]/gu;

const SCALE_STYLES = ['scale.css', 'accent-scale.css'].map((name) =>
  join(ROOT, 'packages/tokens/src/generated', name),
);

const steps = sources.flatMap((file) =>
  SCALE_STYLES.includes(file.path)
    ? []
    : stylesOf(file.path, file.source).flatMap((style) =>
        [...style.text.matchAll(LIGHTNESS_STEP)].map(
          (match) =>
            `${relative(ROOT, file.path)}:${lineOf(file.source, style.offset + (match.index ?? 0))}`,
        ),
      ),
);

const INLINE_ICON = /url\(\s*["']?data:image\/svg/gu;

const inlineIcons = sources.flatMap((file) =>
  file.consumer
    ? []
    : stylesOf(file.path, file.source).flatMap((style) =>
        [...style.text.matchAll(INLINE_ICON)].map(
          (match) =>
            `${relative(ROOT, file.path)}:${lineOf(file.source, style.offset + (match.index ?? 0))}`,
        ),
      ),
);

const FULL_ROUND =
  /(?:^|\s)rounded-(?:full|\[(?:50%|9999px)\])(?=[\s;]|$)|\bborder-radius\s*:\s*(?:50%|9999px|calc\(\s*infinity)/u;

const BORDER_WIDTH =
  /(?:^|\s)border(?:-(?:[xysetblr]|bs|be))?(?:-(?:[1-9]\d*|\[\d[^\]]*\]|\(length:[^)]*\)))?(?=[\s;]|$)|\bborder(?:-(?:block|inline|top|right|bottom|left)(?:-(?:start|end))?)?(?:-width)?\s*:\s*(?!(?:0|none)\s*(?:;|$))/mu;

const roundBorders = sources.flatMap((file) =>
  file.consumer
    ? []
    : stylesOf(file.path, file.source).flatMap((style) =>
        [
          ...style.text
            .replace(/\/\*[\s\S]*?\*\//gu, (comment) => ' '.repeat(comment.length))
            .matchAll(/([^{};]+)\{([^{}]*)\}/gu),
        ].flatMap((rule) =>
          FULL_ROUND.test(rule[2]) && BORDER_WIDTH.test(rule[2])
            ? [
                `${relative(ROOT, file.path)}:${lineOf(file.source, style.offset + (rule.index ?? 0) + rule[1].search(/\S/u))} ${rule[1].trim()}`,
              ]
            : [],
        ),
      ),
);

const UTILITY_SKIPPED = /\/packages\/(?:tokens|tailwind)\//u;

const declared = utilityFindings(
  sources.reduce((sheets, file) => {
    if (file.consumer || !file.path.endsWith('.css') || UTILITY_SKIPPED.test(file.path)) {
      return sheets;
    }

    sheets.push({ path: relative(ROOT, file.path), source: file.source });

    return sheets;
  }, []),
);

const COMPOSITED = new Set(['transform', 'translate', 'rotate', 'scale', 'opacity']);
const STEPPED = /\bstep-(?:start|end)\b|\bsteps\(/u;

const BRACES = new Map([
  ['{', 1],
  ['}', -1],
]);

const blockEnd = (text, open) => {
  let depth = 0;
  let end = open;

  do {
    depth += BRACES.get(text[end]) ?? 0;
    end += 1;
  } while (depth > 0 && end < text.length);

  return end;
};

const keyframesOf = (text) =>
  [...text.matchAll(/@keyframes\s+([\w-]+)\s*\{/gu)].map((match) => {
    const open = (match.index ?? 0) + match[0].length - 1;
    const body = text.slice(open, blockEnd(text, open));

    return [match[1], new Set([...body.matchAll(/([\w-]+)\s*:/gu)].map((found) => found[1]))];
  });

const keyframes = new Map(
  sources.flatMap((file) =>
    stylesOf(file.path, file.source).flatMap((style) => keyframesOf(style.text)),
  ),
);

const paintedOf = (name) =>
  [...(keyframes.get(name) ?? [])].filter((property) => !COMPOSITED.has(property));

const offCompositor = sources.flatMap((file) =>
  stylesOf(file.path, file.source).flatMap((style) =>
    [...style.text.matchAll(ENDLESS)].flatMap((match) => {
      const name = match[0].split(/[\s:;_[\]]+/u).find((word) => keyframes.has(word));
      const painted = paintedOf(name);
      const composited = painted.length === 0 || STEPPED.test(match[0]);

      return composited
        ? []
        : [
            `${relative(ROOT, file.path)}:${lineOf(file.source, style.offset + (match.index ?? 0))}: ${name} animates ${painted.join(', ')}`,
          ];
    }),
  ),
);

const themeSources = await Promise.all(
  (await Promise.all(THEME_ROOTS.map((dir) => walk(join(ROOT, dir), THEMED))))
    .flat()
    .map(async (path) => ({ path: relative(ROOT, path), source: await readFile(path, 'utf8') })),
);

const themed = themeFindings(
  themeSources,
  await readFile(join(ROOT, 'packages/tokens/src/theme.css'), 'utf8'),
);

if (findings.length > 0) {
  console.error(
    `Kit components are styled from outside their package (use props, own wrappers or a kit API):\n${findings.join('\n')}`,
  );

  process.exitCode = 1;
} else {
  console.log('kit styles: no outside overrides');
}

if (endless.length > 0) {
  console.error(
    `Infinite animations must pause through animation-play-state: var(--nui-animation-play-state, running):\n${endless.join('\n')}`,
  );

  process.exitCode = 1;
} else {
  console.log('kit styles: every infinite animation can be paused');
}

if (polar.length > 0) {
  console.error(
    `Relative colours change lightness through oklab(from … l a b): Chrome 157 drops the hue of oklch(from color-mix(…)):\n${polar.join('\n')}`,
  );

  process.exitCode = 1;
} else {
  console.log('kit styles: relative colours keep their hue');
}

if (steps.length > 0) {
  console.error(
    `Hover and pressed fills come from the theme: a solid tone takes bg-<tone>-hover and bg-<tone>-pressed, any other fill mixes with its label colour, color-mix(in oklab, fill, label var(--state-hover)). A lightness step written by hand leaves sRGB on saturated tones and shifts the hue:\n${steps.join('\n')}`,
  );

  process.exitCode = 1;
} else {
  console.log('kit styles: states come from the theme keys or mix the fill with its label');
}

if (inlineIcons.length > 0) {
  console.error(
    `Kit icons come from the icon registry (NuiIcon with an alias): an SVG inlined into CSS ignores the icons an app provides:\n${inlineIcons.join('\n')}`,
  );

  process.exitCode = 1;
} else {
  console.log('kit styles: icons come from the registry');
}

if (roundBorders.length > 0) {
  console.error(
    `A border on a fully rounded box snaps to whole device pixels and breaks into steps at 125 and 150 %; draw the ring as an inset shadow (@apply inset-ring inset-ring-<colour>):\n${roundBorders.join('\n')}`,
  );

  process.exitCode = 1;
} else {
  console.log('kit styles: round rings are drawn as inset shadows');
}

if (declared.length > 0) {
  console.error(
    `Declarations that a Tailwind utility writes, arbitrary values included, go into @apply; scripts/styles/utility-guards.mjs lists the categories that stay declarations:\n${declared.join('\n')}`,
  );

  process.exitCode = 1;
} else {
  console.log('kit styles: declarations a utility writes go through @apply');
}

if (offCompositor.length > 0) {
  console.error(
    `Infinite animations must animate only ${[...COMPOSITED].join(', ')} or move in steps (anything else wakes the main thread on every frame):\n${offCompositor.join('\n')}`,
  );

  process.exitCode = 1;
} else {
  console.log('kit styles: every infinite animation runs off the main thread');
}

if (themed.length > 0) {
  console.error(`Themes are BEM classes over theme keys:\n${themed.join('\n')}`);

  process.exitCode = 1;
} else {
  console.log('kit styles: themes on classes and theme keys');
}
