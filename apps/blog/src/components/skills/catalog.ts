/** Curated entries are shared by the scene and plaintext views. Pin raw sources
 * so a copied install command retrieves the version that was actually reviewed. */
export const skills = [
  {
    id: "write-simply",
    title: "Write Simply",
    author: "Maharshi Pandya",
    category: "Writing",
    description: "Put the idea first. Cut the words that get in its way.",
    note: "A small skill with a useful constraint: make the reader’s job easier.",
    about:
      "A writing and editing skill based on Paul Graham’s essay. It asks your agent to use familiar words, remove filler, and keep your meaning and voice intact.",
    principles: [
      ["Get it down", "Let the first draft carry the idea. Polish it later."],
      ["Make it clear", "Use concrete words. Give each sentence one job."],
      ["Leave less", "Remove what the reader doesn’t need. Keep what you mean."],
    ],
    source: "https://gist.github.com/Maharshi-Pandya/a20082812fef32fc2dc7c50990cf74fb",
    raw: "https://gist.githubusercontent.com/Maharshi-Pandya/a20082812fef32fc2dc7c50990cf74fb/raw/58981024afd777873c14361f65c631cc9b97d47c/write-simply-skill.md",
  },
] as const;

export type Skill = (typeof skills)[number];

/** The universal agent-skills directory keeps installation local to a project. */
export function installCommand(skill: Skill) {
  return `curl -fL '${skill.raw}' --create-dirs -o .agents/skills/${skill.id}/SKILL.md`;
}
