type Searchable = {
  title: string;
  description?: string;
  tags: string[];
};

export function filterWriting<T extends Searchable>(posts: T[], query: string) {
  const words = query.trim().toLowerCase().split(/\s+/);
  if (!words[0]) return posts;
  return posts.filter(({ title, description, tags }) => {
    const entry = [title, description, ...tags].join(" ").toLowerCase();
    return words.every((word) => entry.includes(word));
  });
}

/** These short scenes belong to particular essays. Publishing a new post
 * never depends on writing a scene or on its position in the archive. */
export const chapters = [
  {
    id: "byline",
    slug: "a-place-to-share-my-thoughts",
    hint: "Whose name goes on it?",
    line: "I used to write for congressmen. I could tell you exactly which word my boss would cut. Tonight I’m writing for myself and I’ve just cut it anyway.",
    choices: [
      {
        label: "Leave it out",
        result:
          "There. A perfectly good sentence. Could’ve been written by anybody. I spent years getting good at that.",
        mark: "Approved",
      },
      {
        label: "Put it back",
        result:
          "I put “shit” back in. Funny how long I sat there waiting for somebody to object. It’s my fucking website.",
        mark: "Published",
      },
    ],
  },
  {
    id: "cache",
    slug: "prompt-caching-sucks",
    hint: "What gets to stay?",
    line: "The build finally passes. My agent has three different copies of the same file in its head. Only one of them exists anymore.",
    choices: [
      {
        label: "Keep the history",
        result:
          "Cache hit. Great. Now I’m explaining to my agent why it shouldn’t fix an error it already fixed.",
        mark: "Cache hit",
      },
      {
        label: "Prune the old reads",
        result:
          "There goes my cached prefix. I paid to read the file again. At least we’re arguing about the same fucking file.",
        mark: "Cache miss",
      },
    ],
  },
  {
    id: "review",
    slug: "on-neo-oss-and-nietzsche",
    hint: "Whose afternoon did I save?",
    line: "My agent fixed a file watcher before I finished my coffee. It passes locally. I run Linux. The project ships on macOS, too.",
    choices: [
      {
        label: "Open the PR",
        result:
          "The maintainer spends his afternoon reproducing a macOS bug I could’ve caught. I saved myself an afternoon. I know where it went.",
        mark: "Changes requested",
      },
      {
        label: "Run it on macOS",
        result:
          "It fails. I’d made a Linux assumption and taught my agent to make it faster. I’m glad I’m the one who gets to fix it.",
        mark: "Caught locally",
      },
    ],
  },
] as const;

export const prologue = {
  id: "reply",
  line: "“Can you take a look at this tonight?”\n\nI’ve already typed “happy to” when it occurs to me that I’m not.",
  choices: [
    {
      label: "Send it",
      result:
        "They say thanks. I spend the evening doing something I didn’t want to do, pissed at somebody who had the decency to ask.",
      mark: "Sent",
    },
    {
      label: "Delete it",
      result:
        "“I can’t tonight.”\n\n“Cool, no worries.”\n\nThat was it. I had the whole evening back. I’d been negotiating with myself.",
      mark: "Rewritten",
    },
  ],
} as const;

export type Chapter = (typeof chapters)[number];
export type Moment = Chapter | typeof prologue;
export type Decisions = Partial<Record<Moment["id"], 0 | 1>>;

export function chapter(url: string) {
  return chapters.find(({ slug }) => url === `/posts/${slug}`);
}

export function nextChapter(decisions: Decisions) {
  return chapters.find(({ id }) => decisions[id] === undefined);
}

export function echo(id: Moment["id"], choices: Decisions) {
  if (id === "byline" && choices.reply !== undefined)
    return choices.reply === 1
      ? "So I have an evening to myself."
      : "I get to my own draft a little after midnight.";
  if (id === "cache" && choices.byline !== undefined)
    return choices.byline === 1
      ? "My name’s on the site. Now I have to make the damn thing work."
      : "Editing code feels easier. At least I have a compiler.";
  if (id === "review" && choices.cache !== undefined)
    return choices.cache === 1
      ? "The context is clean. I trust the agent a little too much."
      : "This time the agent remembers exactly what to do.";
}
