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

/** Keep a piece's woodcut stable when a newer article is published. */
export function illustration(tags: string[]) {
  switch (tags[0]?.toLowerCase()) {
    case "philosophy":
    case "oss":
      return "bust";
    case "ai":
    case "infra":
    case "performance":
      return "computer";
    default:
      return "quill";
  }
}
