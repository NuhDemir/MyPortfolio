import { ALL_ADMIN_LINKS } from "../../utils/adminNav.js";
import Dialog from "./Dialog.jsx";

const GENERAL = [
  ["Ctrl/⌘ + K", "Komut paleti ve içerik arama"],
  ["Ctrl/⌘ + S", "Açık formu kaydet"],
  ["?", "Bu pencereyi aç"],
  ["Esc", "Açık pencereyi veya düzenleyiciyi kapat"],
  ["J / K", "Listede sonraki / önceki kayıt"],
  ["E", "Seçili kaydı düzenle"],
  ["F", "Aramaya odaklan"],
  ["N", "Yeni kayıt"],
  ["Shift + tıklama", "Aradaki tüm satırları seç"],
  ["/", "Yazı düzenleyicide blok menüsü"],
];

const Row = ([keys, text]) => <li key={keys}><span className="ops-list__main">{text}</span><kbd className="ops-tag">{keys}</kbd></li>;

const ShortcutHelp = ({ open, onClose }) => (
  <Dialog open={open} onClose={onClose} title="Klavye kısayolları">
    <ul className="ops-list">{GENERAL.map(Row)}</ul>
    <h2>Sayfaya git</h2>
    <ul className="ops-list">{ALL_ADMIN_LINKS.map((link) => Row([`G, ${link.shortcut}`, link.label]))}</ul>
  </Dialog>
);

export default ShortcutHelp;
