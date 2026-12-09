import { Feather, Music2 } from "lucide-react";

/** Curated entries are shared by the scene and plaintext views. Pin raw sources
 * so a copied install command retrieves the version that was actually reviewed. */
export const skills = [
  {
    id: "write-simply",
    title: "Write Simply",
    author: "Maharshi Pandya",
    category: "Writing",
    mark: Feather,
    binding: "fern",
    object: "book",
    description: "Put the idea first. Cut the words that get in its way.",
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
  {
    id: "walzer",
    title: "Walzer",
    author: "caulk.lol",
    category: "Sound design",
    mark: Music2,
    binding: "umber",
    object: "lamp",
    description: "Write a sound in a few lines of JavaScript. Hear it when you open a book.",
    about:
      "This shelf uses Dominik Scholz’s Walzer engine to make the sound of paper, cloth, and a brass nib. This guide shows an agent how to write a score and render it as a WAV file.",
    principles: [
      ["Pick a material", "A page can brush against its cover. A nib can strike the desk."],
      [
        "Shape the sound",
        "Mix pitched notes with a little noise. Leave room for the last note to fade.",
      ],
      ["Play it in place", "Render the score and listen while you use the control."],
    ],
    source: "https://github.com/DominikScholz/walzer",
    raw: "https://raw.githubusercontent.com/cau1k/caulk.lol/04a8f2e8a49bbb5a33dbd8375c2d14f89aeb196a/.agents/skills/walzer/SKILL.md",
  },
];

export type Skill = (typeof skills)[number];

/** The universal agent-skills directory keeps installation local to a project. */
export function installCommand(skill: Skill) {
  return `curl -fL '${skill.raw}' --create-dirs -o .agents/skills/${skill.id}/SKILL.md`;
}
