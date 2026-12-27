const KEY = "admin-block-library";
export const readLibrary = () => {
  try {
    return JSON.parse(localStorage.getItem(KEY)) ?? [];
  } catch {
    return [];
  }
};
const write = (list) => {
  try {
    localStorage.setItem(KEY, JSON.stringify(list));
    return true;
  } catch {
    return false;
  }
};
export const saveToLibrary = (name, text) => write([{ id: Date.now(), name, text }, ...readLibrary()].slice(0, 60));
export const removeFromLibrary = (id) => write(readLibrary().filter((item) => item.id !== id));
