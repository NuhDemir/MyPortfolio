import { ProjectsPanel, BlogPanel, AboutPanel, ContactPanel, MusicPanel } from "./ContentPanels.jsx";
import PianoPanel from "./PianoPanel.jsx";

/** panel id (from domain/interactables.js) → component. Add a row to add a panel. */
export const PANELS = {
  projects: ProjectsPanel,
  blog: BlogPanel,
  about: AboutPanel,
  contact: ContactPanel,
  music: MusicPanel,
  piano: PianoPanel,
};
