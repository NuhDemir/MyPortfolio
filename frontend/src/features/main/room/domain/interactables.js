/**
 * Interactable registry (Open/Closed): add an object here and it gains
 * proximity prompts, hover markers, click-to-walk, a tour stop and a room-menu
 * entry — without touching the player, camera or HUD code.
 *
 * anchor : world point the marker floats above
 * stand  : [x, z] where the avatar stops to interact
 * focus  : camera pose while the panel is open
 * panel  : id of the HUD panel to open (see ui/panels/registry.js)
 */
export const INTERACTABLES = [
  {
    id: "music",
    label: "Pikap",
    verb: "Müziği yönet",
    panel: "music",
    anchor: [0.95, 0.95, -2.55],
    stand: [0.95, -1.75],
    focus: { position: [0.95, 1.45, -1.25], target: [0.95, 0.62, -2.55] },
    tour: "Konsoldaki pikap SoundCloud listemi çalıyor. Plağa dokun, iğne parçayı takip eder.",
  },
  {
    id: "projects",
    label: "Projeler",
    verb: "Projelere bak",
    panel: "projects",
    anchor: [-2.2, 1.45, -2.55],
    stand: [-2.2, -1.08],
    focus: { position: [-2.05, 1.35, -1.15], target: [-2.2, 1.05, -2.62] },
    tour: "Masamdaki ekran: üzerinde çalıştığım projeler, canlı API'den.",
  },
  {
    id: "about",
    label: "Hakkımda",
    verb: "Panoyu oku",
    panel: "about",
    anchor: [-1.12, 2.1, -2.7],
    stand: [-1.12, -1.75],
    focus: { position: [-1.0, 1.6, -0.8], target: [-1.12, 1.55, -2.8] },
    tour: "Mantar pano: kim olduğum, ne yaptığım, nereye gittiğim.",
  },
  {
    id: "piano",
    label: "Piyano",
    verb: "Piyano çal",
    panel: "piano",
    anchor: [-3.05, 1.55, 0.42],
    stand: [-1.95, 0.42],
    focus: { position: [-1.35, 1.55, 0.42], target: [-3.1, 0.92, 0.42] },
    tour: "Müzisyen tarafım. Klavyenle ya da dokunarak çalabilirsin.",
  },
  {
    id: "blog",
    label: "Blog",
    verb: "Kitaplara göz at",
    panel: "blog",
    anchor: [3.15, 2.2, -0.9],
    stand: [2.3, -0.9],
    focus: { position: [1.45, 1.4, -0.9], target: [3.3, 1.1, -0.9] },
    tour: "Kitaplığın her sırtı bir blog yazısı.",
  },
  {
    id: "contact",
    label: "İletişim",
    verb: "Mektup bırak",
    panel: "contact",
    anchor: [3.4, 1.55, 0.55],
    stand: [2.55, 0.55],
    focus: { position: [1.75, 1.35, 0.55], target: [3.45, 1.1, 0.55] },
    tour: "Posta kutusu: bir mektup bırak, bayrak kalksın.",
  },
];

export const INTERACT_RADIUS = 0.95;

export const getInteractable = (id) => INTERACTABLES.find((i) => i.id === id) || null;
