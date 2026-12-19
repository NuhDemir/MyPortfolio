import EditorialNav from "@shared/editorial/EditorialNav.jsx";
import { ChevronDown } from "./icons.jsx";

/** DiscNav — the shared editorial nav plus the homepage's "Liste" (track index) toggle. */
const DiscNav = ({ night, onToggleTheme, onOpenIndex, indexOpen, reduced }) => (
  <EditorialNav night={night} onToggleTheme={onToggleTheme} reduced={reduced} variant="overlay">
    <li>
      <button type="button" className={`ed-nav__link ${indexOpen ? "is-on" : ""}`} onClick={onOpenIndex} aria-expanded={indexOpen}>
        Liste <ChevronDown size={14} />
      </button>
    </li>
  </EditorialNav>
);

export default DiscNav;
