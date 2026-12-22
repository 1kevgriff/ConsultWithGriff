import type { APIContext } from 'astro';
import { getCollection } from 'astro:content';
import { EXPERIENCE_YEARS, MVP_TIME } from '../consts';

export async function GET(_context: APIContext) {
  const posts = await getCollection('blog');
  const recent = posts
    .sort((a, b) => new Date(b.data.date).getTime() - new Date(a.data.date).getTime())
    .slice(0, 10);

  const recentList = recent
    .map((post) => {
      const slug = post.data.permalink || post.id.replace(/^\d{8}-/, '');
      const date = new Date(post.data.date).toISOString().split('T')[0];
      return `- [${post.data.title}](https://consultwithgriff.com/${slug}) — ${date}`;
    })
    .join('\n');

  const body = `---
title: "Kevin Griffin | AI-first engineer"
canonical: https://consultwithgriff.com
---

# Kevin Griffin

I help teams put AI agents to work on the software they already have. I've been writing software for ${EXPERIENCE_YEARS} years, I'm a ${MVP_TIME}, and I still consult on .NET and Azure.

## Navigation

- [Consulting](https://consultwithgriff.com/consulting)
- [About](https://consultwithgriff.com/about)
- [Articles](https://consultwithgriff.com/articles)
- [Talks](https://consultwithgriff.com/timeline)
- [Contact](https://consultwithgriff.com/contact)
- [Courses](https://consultwithgriff.com/courses)

## Agent-friendly resources

- [llms.txt](https://consultwithgriff.com/llms.txt) — site summary for LLMs
- [RSS feed](https://consultwithgriff.com/rss.xml)
- [Sitemap](https://consultwithgriff.com/sitemap-index.xml)
- Request \`Accept: text/markdown\` on any article URL, or append \`.md\` to the slug, to receive the markdown version.

## Recent articles

${recentList}

See [/articles](https://consultwithgriff.com/articles) for the full archive.
`;

  return new Response(body, {
    headers: {
      'Content-Type': 'text/markdown; charset=utf-8',
    },
  });
}
